import nestedRange from "../utils/NestedRange.js";
import Faces from "../utils/Faces.js";
import Zip from "../utils/Zip.js";
import type { CellVectorType } from "../types/CellVectorType.js";
import type { GeometryWorkerData } from "./GeometryWorkerPool.js";
import { getCoord, getUUID } from "../types/CellID.js";
import BitBin from "../utils/BitBin.js";
import ByteBin from "../utils/ByteBin.js";
import { parseCoord, type Coord } from "../types/CoordType.js";
import type { PositiveType } from "../types/PositiveType.js";


interface GeometryData {
    offset: 0,
    indexCount: 0,
    positions: Float32Array,
    normals: Float32Array,
    colours: Float32Array,
}

class GeometryWorker {

    constructor() {
        console.log("Alive!");
    }

    redraw(workerData: GeometryWorkerData) {
        const { cellDraw, positions, normals, colours, params } = workerData;
        const { cellId, data, layerMask } = cellDraw;
        const uuid = getUUID(cellId);
        const { sizeX, sizeY, sizeZ, groupSize } = params;

        const ghostedPositions = new Float32Array(positions.byteLength);
        const ghostedNormals = new Float32Array(normals.byteLength);
        const ghostedColours = new Float32Array(colours.byteLength);

        const opaqueCounts = {
            offset: 0,
            indexCount: 0,
            positions,
            normals,
            colours,
        } as GeometryData;

        const ghostedCounts = {
            offset: 0,
            indexCount: 0,
            positions: ghostedPositions,
            normals: ghostedNormals,
            colours: ghostedColours,
        } as GeometryData;

        const isZero = (value: number) => value === 0;

        const vectorToIndex = ([x, y, z]: CellVectorType) => sizeX * (sizeY * z + y) + x;

        const bin = groupSize === null ? BitBin.makeFromData(data) : ByteBin.makeFromData(data, groupSize);
        
        const voxelExists = groupSize === null
            ? (vector: CellVectorType) => !(bin as BitBin).get(vectorToIndex(vector))
            : (vector: CellVectorType) => !(bin as ByteBin).get(vectorToIndex(vector) * groupSize).every(isZero);

        let mask = [0,0,0];
        if (layerMask !== undefined) mask = [...layerMask];

        const { bitwiseAnd, add } = Zip.ops;
        const isGhosted = (vector: CellVectorType) => {
            const bitArray = vector.map( component => 2**component );
            return Zip.number(bitwiseAnd, mask, bitArray).some(Boolean);
        }

        const buildFace = (target: GeometryData, position: number[], normal: number[], colour?: number[]) => {
            const { offset, positions, normals, colours } = target;
            positions.set(position, offset);
            normals.set(normal, offset);
            if (colour !== undefined) colours.set(colour, offset);
            target.offset += 3;
        }
        
        const cellVector = [...Zip.number(Zip.ops.multiply, parseCoord(getCoord(cellId) as Coord), [sizeX,sizeY,sizeZ])]; 

        const buildFaces = (vector: CellVectorType) => {
            const voxel = bin.get(vectorToIndex(vector));
            if (voxel instanceof Uint8Array ? voxel.every(isZero) : voxel) return;

            for (const { normal, corners } of Faces) {
                const neighbourVector = [...Zip.number(add, vector, normal)] as CellVectorType;
                if (voxelExists(neighbourVector)) continue;

                const target = !isGhosted(vector as CellVectorType) ? opaqueCounts : ghostedCounts;
                for (const corner of corners) {
                    const position = [...Zip.number(add, vector, corner, cellVector)];
                    
                    const colour = voxel instanceof Uint8Array ? [...voxel].map( value => value/255 ) : undefined;
                    buildFace(target, position, normal, colour);
                }
                
                target.indexCount += 6;
            }
        }

        for (const vector of nestedRange(sizeX, sizeY, sizeZ)) buildFaces(vector as CellVectorType);

        const opaqueIndexCount = opaqueCounts.indexCount;
        const ghostedIndexCount = ghostedCounts.indexCount;
        positions.set(ghostedPositions.subarray(0, ghostedIndexCount), opaqueIndexCount);
        normals.set(ghostedNormals.subarray(0, ghostedIndexCount), opaqueIndexCount);
        colours.set(ghostedColours.subarray(0, ghostedIndexCount), opaqueIndexCount);

        console.log("Posting results...");

        self.postMessage(
            { uuid, positions, normals, colours, opaqueIndexCount, ghostedIndexCount },
            { transfer: [positions.buffer, normals.buffer, colours.buffer] }
        );
    }
}


const geometryWorker = new GeometryWorker();

self.onmessage = (e: MessageEvent<GeometryWorkerData>) => {
    console.log(e);
    geometryWorker.redraw(e.data);
}