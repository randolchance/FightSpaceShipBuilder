import { CoordSchema, makeCoord, parseCoord, type Coord } from "../types/CoordType.js";
import { BufferAttribute, BufferGeometry } from "three";
import { CellVectorSchema, type CellVectorType } from "../types/CellVectorType.js";
import GeometryWorkerPool, { type Job } from "./GeometryWorkerPool.js";
import { PositiveSchema, type PositiveType } from "../types/PositiveType.js";
import { makeCellID, type CellIDType } from "../types/CellID.js";
import { LayerMaskSchema, type LayerMaskType } from "../types/LayerMaskType.js";
import type { CellRedrawType } from "../types/CellRedraw.js";
import { Components } from "../types/Components.js";
import type { VoxelObject } from "../types/VoxelObject.js";


class GeometryManager {

    private static workerPool: GeometryWorkerPool | null = null;
    private static _voxelCellSize: CellVectorType;
    private static _groupSize: PositiveType;
    private static maxFacesPerCell: PositiveType;
    private static _maxVerticesPerCell: PositiveType;
    private static sharedIndicesAttr: BufferAttribute;

    private static _initialised = false;

    static get maxVerticesPerCell() {
        return this._maxVerticesPerCell;
    }

    static get initialised() {
        return this._initialised;
    }

    static initialise(maxFacesPerCell: PositiveType) {
        this.maxFacesPerCell = maxFacesPerCell;
        this._maxVerticesPerCell = 4 * maxFacesPerCell;

        const sharedIndices = new Uint16Array(this.maxFacesPerCell * 6);
        for (let i = 0; i < this.maxFacesPerCell; i++) {
            const v = i * 4;
            const idx = i * 6;
            
            sharedIndices[idx + 0] = v + 0;
            sharedIndices[idx + 1] = v + 1;
            sharedIndices[idx + 2] = v + 2;
            sharedIndices[idx + 3] = v + 2;
            sharedIndices[idx + 4] = v + 1;
            sharedIndices[idx + 5] = v + 3;
        }

        this.sharedIndicesAttr = new BufferAttribute(sharedIndices, 1);

        this.workerPool = new GeometryWorkerPool(this._maxVerticesPerCell);

        this._initialised = true;
    }

    static update() {
        if (!this.workerPool) throw new Error("WorkerPool has not been initialised.");

        this.workerPool.processUploads();
    }

    static enqueueJob(job: Job) {
        if (!this.workerPool) throw new Error("WorkerPool has not been initialised.");

        this.workerPool.enqueueJob(job);
    }

    private static makeGeometry() {
        const geometry = new BufferGeometry();
        geometry.setIndex(GeometryManager.sharedIndicesAttr);

        const positionBuffer = new BufferAttribute(new Float32Array(this._maxVerticesPerCell * 3), 3);
        geometry.setAttribute('position', positionBuffer);

        const normalBuffer = new BufferAttribute(new Float32Array(this._maxVerticesPerCell * 3), 3);
        geometry.setAttribute('normal', normalBuffer);

        const colorBuffer = new BufferAttribute(new Float32Array(this._maxVerticesPerCell * 3), 3);
        geometry.setAttribute('color', colorBuffer);

        return geometry;
    }

    public readonly geometries: Map<CellIDType, BufferGeometry> = new Map();

    constructor(private voxelObject: VoxelObject) {

        this.geometries = new Map(voxelObject.getIds().map( (cellId: CellIDType) => {
            return [ cellId, GeometryManager.makeGeometry() ] as const;
        } ));

    }

    queueCellRedraw(cellCoord: Coord, layerMask?: LayerMaskType) {
        cellCoord = CoordSchema.parse(cellCoord);
        if (layerMask !== undefined) layerMask = LayerMaskSchema.parse(layerMask);

        const { uuid, voxelCells } = this.voxelObject;
        
        const cellId = makeCellID(uuid, cellCoord);
        const geometry = this.geometries.get(cellId);
        const data = voxelCells.getCellData(cellCoord);
        if (!geometry || !data) return;

        const { groupSize, sizeX, sizeY, sizeZ } = voxelCells;
        const params = { groupSize, sizeX, sizeY, sizeZ };

        const cellDraw = { cellId, data, layerMask } as CellRedrawType;
        GeometryManager.enqueueJob({ cellDraw, geometry, params } as Job);
    }

    queueHitboxRedraw(layerMask?: LayerMaskType) {
        const cellId = this.voxelObject.uuid;
        const geometry = this.geometries.get(cellId);
        if (!geometry) return;

        const { groupSize, sizeX, sizeY, sizeZ } = this.voxelObject.voxelCells;
        const params = { groupSize, sizeX, sizeY, sizeZ };

        const cellDraw = { cellId, data: this.voxelObject.cellHitboxes, layerMask } as CellRedrawType;
        GeometryManager.enqueueJob({ cellDraw, geometry, params } as Job);
    }
}


export default GeometryManager;