import type { BufferAttribute, BufferGeometry } from "three";
import type { PositiveType } from "../types/PositiveType.js";
import type { UUID } from "../types/UUID.js";
import type { CellRedrawType } from "../types/CellRedraw.js";
import { type CellIDType } from "../types/CellID.js";

type BufferPoolItem = {
    positions: Float32Array,
    normals: Float32Array,
    colours: Float32Array,
}

export type CellParams = {
    groupSize: PositiveType | null,
    sizeX: PositiveType,
    sizeY: PositiveType,
    sizeZ: PositiveType,
}

export type Job = {
    cellDraw: CellRedrawType,
    geometry: BufferGeometry,
    params: CellParams,
}

export type GeometryWorkerData = {
    cellDraw: CellRedrawType
    positions: Float32Array,
    normals: Float32Array,
    colours: Float32Array,
    params: CellParams,
}

export type GeometryWorkerResultData = {
    uuid: UUID,
    positions: Float32Array,
    normals: Float32Array,
    colours: Float32Array,
    opaqueIndexCount: PositiveType,
    ghostedIndexCount: PositiveType,
}

export type GeometryWorkerResult = {
    geometry: BufferGeometry,
    data: GeometryWorkerResultData
}

function swapAttributeArray(
    attr: BufferAttribute,
    nextArray: Float32Array
): Float32Array {
    const prevArray = attr.array as Float32Array;
    (attr as unknown as { array: Float32Array }).array = nextArray;
    attr.needsUpdate = true;
    return prevArray;
}

type CellState = {
    version: number;
    inFlight: boolean;
    pendingJob: Job | null;
    params: CellParams
};

type ActiveWorkerJob = {
    cellDraw: CellRedrawType,
    version: number;
    geometry: BufferGeometry;
};

class GeometryWorkerInterface extends Worker {
    public activeJob: ActiveWorkerJob | null = null;
}

export class GeometryWorkerPool {

    private idleWorkers: GeometryWorkerInterface[];
    private bufferPool: BufferPoolItem[];
    private readyQueue: CellIDType[];
    private uploadQueue: GeometryWorkerResult[];
    private cells: Map<CellIDType, CellState>;

    constructor(maxVertices: PositiveType, workerCount = navigator.hardwareConcurrency || 4) {
        this.idleWorkers = [];
        this.bufferPool = [];
        this.readyQueue = [];
        this.cells = new Map();
        this.uploadQueue = [];

        for (let i = 0; i < workerCount * 2; i++) {
            this.bufferPool.push({
                positions: new Float32Array(maxVertices * 3),
                normals: new Float32Array(maxVertices * 3),
                colours: new Float32Array(maxVertices * 3),
            });
        }

        for (let i = 0; i < workerCount; i++) {
            console.log(`Creating worker ${i+1} of ${workerCount}`);
            const worker = new GeometryWorkerInterface(new URL('./GeometryWorker.js', import.meta.url), {type:'module'});

            worker.onmessage = (e) => {
                if (e.data.error) throw new Error(e.data.error);

                console.log("Job done!");

                this.handleWorkerDone(worker, e.data);
            };

            worker.addEventListener('error', (event) => {
                console.error('Worker failed to start: ', event.message, event);
            });

            worker.addEventListener('unhandledrejection', (event) => {
                console.error('Worker async error:', event);
            });
            
            worker.addEventListener('message', (e) => {
                console.log('FROM WORKER:', e.data.msg);
            });


            this.idleWorkers.push(worker);
        }
    }

    enqueueJob(job: Job) {
        const cellId = job.cellDraw.cellId;

        let state = this.cells.get(cellId);
        if (!state) {
            state = { version: 0, inFlight: false, pendingJob: null, params: job.params };
            this.cells.set(cellId, state);
        }

        state.version++;

        const hadPending = state.pendingJob !== null;
        state.pendingJob = job;

        if (!state.inFlight && !hadPending) this.readyQueue.push(cellId);

        this.dispatch();
    }

    dispatch() {
        while (this.idleWorkers.length > 0 && this.readyQueue.length > 0 && this.bufferPool.length > 0) {
            const cellId = this.readyQueue.shift()!;
            const state = this.cells.get(cellId);

            if (!state || !state.pendingJob) continue;

            const worker = this.idleWorkers.pop()!;
            const buffers = this.bufferPool.pop()!;
            const job = state.pendingJob;

            state.pendingJob = null;
            state.inFlight = true;

            worker.activeJob = {
                cellDraw: job.cellDraw,
                version: state.version,
                geometry: job.geometry,
            };

            worker.postMessage(
                {
                    cellDraw: job.cellDraw, 
                    positions: buffers.positions,
                    normals: buffers.normals,
                    colours: buffers.colours,
                    params: state.params,
                } as GeometryWorkerData,
                [ buffers.positions.buffer, buffers.normals.buffer, buffers.colours.buffer ]
            );
        }
    }

    handleWorkerDone(worker: GeometryWorkerInterface, data: GeometryWorkerResultData) {
        const activeJob = worker.activeJob;
        if (!activeJob) throw new Error("Worker finished without an active job.");

        worker.activeJob = null;
        this.idleWorkers.push(worker);

        const { cellDraw, version, geometry } = activeJob;
        const { cellId } = cellDraw;
        const state = this.cells.get(cellId);
        if (state) {
            state.inFlight = false;

            if (state.pendingJob) this.readyQueue.push(cellId);

            if (version === state.version) {
                if (!state.pendingJob) this.cells.delete(cellId);

                this.uploadQueue.push({ geometry, data });
            } else {
                this.bufferPool.push({
                    positions: data.positions,
                    normals: data.normals,
                    colours: data.colours,
                });
            }
        }
    }

    processUploads(maxPerFrame = 6) {
        let uploaded = 0;

        while (this.uploadQueue.length > 0 && uploaded < maxPerFrame) {
            const { geometry, data } = this.uploadQueue.shift()!;
            const { opaqueIndexCount, ghostedIndexCount, positions, normals, colours } = data;

            const posAttr = geometry.getAttribute('position') as BufferAttribute;
            const normAttr = geometry.getAttribute('normal') as BufferAttribute;
            const colAttr = geometry.getAttribute('color') as BufferAttribute;

            const oldPos = swapAttributeArray(posAttr, positions);
            const oldNorm = swapAttributeArray(normAttr, normals);
            const oldCol = swapAttributeArray(colAttr, colours);

            geometry.setDrawRange(0, opaqueIndexCount + ghostedIndexCount);

            geometry.clearGroups();
            geometry.addGroup(0, opaqueIndexCount, 0);
            geometry.addGroup(opaqueIndexCount, ghostedIndexCount, 1);

            this.bufferPool.push({
                positions: oldPos,
                normals: oldNorm,
                colours: oldCol,
            });

            geometry.computeBoundingSphere();

            uploaded++;
        }
    }
}


export default GeometryWorkerPool;