import nestedRange from "../utils/NestedRange.js";
import Faces from "../utils/Faces.js";
import Zip from "../utils/Zip.js";
import type { CellVectorType } from "../types/CellVectorType.js";
import type { GeometryWorkerData } from "./GeometryWorkerPool.js";
import { getCoord, getUUID } from "../types/CellID.js";
import BitBin from "../utils/BitBin.js";
import ByteBin from "../utils/ByteBin.js";
import { parseCoord, type Coord } from "../types/CoordType.js";


class GeometryWorker {

    constructor() {}

    redraw(workerData: GeometryWorkerData) {
        const { cellDraw, positions, normals, colours, params } = workerData;
        const { cellId, data, layerMask } = cellDraw;
        const uuid = getUUID(cellId);
        const { sizeX, sizeY, sizeZ, groupSize } = params;
        
        let opaqueOffset = 0;
        let opaqueIndexCount = 0;
        let ghostedOffset = 0;
        let ghostedIndexCount = 0;

        const isZero = (value: number) => value === 0;

        const vectorToIndex = ([x, y, z]: CellVectorType) => sizeX * (sizeY * z + y) + x;

        const bin = groupSize === null ? BitBin.makeFromData(data) :  ByteBin.makeFromData(data, groupSize);

        const voxelExists = (() => {
            switch (true) {
                case bin instanceof BitBin || groupSize === null:
                    return (vector: CellVectorType) => bin.get(vectorToIndex(vector));
                case bin instanceof ByteBin:
                    return (vector: CellVectorType) => !bin.get(vectorToIndex(vector) * groupSize).every(isZero);
            }
            throw new Error("Data is not a BitBin or a ByteBin.");
        })();

        let mask = [0,0,0];
        if (layerMask !== undefined) mask = [...layerMask];

        const { bitwiseAnd, add } = Zip.ops;
        const isGhosted = (vector: CellVectorType) => {
            const bitArray = vector.map( component => 2**component );
            return Zip.number(bitwiseAnd, mask, bitArray).some(Boolean);
        }

        const ghostedPositions = new Float32Array(positions.byteLength);
        const ghostedNormals = new Float32Array(normals.byteLength);
        const ghostedColours = new Float32Array(colours.byteLength);

        const buildFace = (ghosted: boolean) => {
            return !ghosted
                ? (position: number[], normal: number[], colour?: number[]) => {
                    positions.set(position, opaqueOffset);
                    normals.set(normal, opaqueOffset);
                    if (colour !== undefined) colours.set(colour, opaqueOffset);
                    opaqueOffset += 3;
                }
                : (position: number[], normal: number[], colour?: number[]) => {
                    ghostedPositions.set(position, ghostedOffset);
                    ghostedNormals.set(normal, ghostedOffset);
                    if (colour !== undefined) ghostedColours.set(colour, ghostedOffset);
                    ghostedOffset += 3;
                }
        }
        
        const cellVector = [...Zip.number(Zip.ops.multiply, parseCoord(getCoord(cellId) as Coord), [sizeX,sizeY,sizeZ])]; 

        const buildFaces = (() => {
            switch (true) {
                case bin instanceof BitBin || groupSize === null:
                    return (vector: CellVectorType) => {
                        if (!voxelExists(vector as CellVectorType)) return;

                        for (const { normal, corners } of Faces) {
                            const neighbourVector = [...Zip.number(add, vector, normal)] as CellVectorType;
                            if (!voxelExists(neighbourVector)) continue;

                            const ghosted = isGhosted(vector as CellVectorType);
                            for (const corner of corners) {
                                const position = [...Zip.number(add, vector, corner, cellVector)];
                                buildFace(ghosted)(position, normal);
                            }

                            if (!ghosted) {
                                opaqueIndexCount += 6;
                            } else {
                                ghostedIndexCount += 6;
                            }
                        }
                    }
                case bin instanceof ByteBin:
                    return (vector: CellVectorType) => {
                        const voxel = bin.get(vectorToIndex(vector));
                        if (voxel.every(isZero)) return;

                        for (const { normal, corners } of Faces) {
                            const neighbourVector = [...Zip.number(add, vector, normal)] as CellVectorType;
                            const neighbourVoxel = bin.get(vectorToIndex(neighbourVector));
                            if (!neighbourVoxel.every(isZero)) continue;

                            const ghosted = isGhosted(vector as CellVectorType);
                            for (const corner of corners) {
                                const position = [...Zip.number(add, vector, corner, cellVector)];
                                const colour = [...voxel].map( value => value/255 );
                                buildFace(ghosted)(position, normal, colour);
                            }

                            if (!ghosted) {
                                opaqueIndexCount += 6;
                            } else {
                                ghostedIndexCount += 6;
                            }
                        }
                    }
            }
            throw new Error("Data is not a BitBin or a ByteBin.");
        })();
        
        for (const vector of nestedRange(sizeX, sizeY, sizeZ)) buildFaces(vector as CellVectorType);

        positions.set(ghostedPositions.subarray(0, ghostedIndexCount), opaqueIndexCount);
        normals.set(ghostedNormals.subarray(0, ghostedIndexCount), opaqueIndexCount);
        colours.set(ghostedColours.subarray(0, ghostedIndexCount), opaqueIndexCount);

        self.postMessage(
            { uuid, positions, normals, colours, opaqueIndexCount, ghostedIndexCount },
            { transfer: [positions.buffer, normals.buffer, colours.buffer] }
        );
    }
}


const geometryWorker = new GeometryWorker();

self.onmessage = (e: MessageEvent<GeometryWorkerData>) => {
    geometryWorker.redraw(e.data);
}