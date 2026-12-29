import { type CellVectorType } from "../types/CellVectorType.js";
import { CoordSchema, makeCoord, parseCoord, type Coord } from "../types/CoordType.js";
import BitBin from "../utils/BitBin.js";
import GeometryManager from "./GeometryManager.js";
import type { VoxelDraw, VoxelDraws } from "../types/VoxelDraw.js";
import type { LayerMaskType } from "../types/LayerMaskType.js";
import { Components } from "../types/Components.js";
import VoxelCells from "./VoxelCells.js";
import type { HitboxDraw, HitboxDraws } from "../types/HitboxDraw.js";
import { DrawMode } from "../types/DrawMode.js";
import Zip from "../utils/Zip.js";
import { directionsList } from "../utils/Directions.js";
import type { VoxelObject } from "../types/VoxelObject.js";
import { makeCellID, type CellIDType } from "../types/CellID.js";
import { DataTexture, Group, Mesh, MeshToonMaterial, NearestFilter } from "three";
import type { UUID } from "../types/UUID.js";

const DEFAULT_TEXTURE_STEPS = 5;

function createTexture(steps=DEFAULT_TEXTURE_STEPS) {
    const data = new Uint8Array(steps * 3);     // Steps * RGB values

    for (let i = 0; i < steps; i++) {
        const value = Math.round(i / (steps - 1) * 255);

        for (let j = i * 3; j < 3; j++) data[j] = value;
    }

    const texture = new DataTexture(data);
    texture.minFilter = texture.magFilter = NearestFilter;
    texture.needsUpdate = true;
    
    return texture;
}

const texture = createTexture();

const material = new MeshToonMaterial({
    depthTest: true,
    depthWrite: true,
    gradientMap: texture,
    vertexColors: true,
});

const ghostedMaterial = new MeshToonMaterial({
    depthTest: true,
    depthWrite: true,
    gradientMap: texture,
    vertexColors: true,
    opacity: 0.4,
    transparent: true,
});


class Ship implements VoxelObject {

    private geometryManager: GeometryManager;
    public voxelCells: VoxelCells;
    public cellHitboxes: BitBin;

    private _object: Group;
    
    constructor(size: CellVectorType) {
        this._object = new Group();

        this.voxelCells = new VoxelCells(size);

        this.cellHitboxes = new BitBin(this.indexSize);

        this.geometryManager = new GeometryManager(this);

        this.generateObject();
    }

    private get indexSize() {
        return this.sizeX * this.sizeY * this.sizeZ;
    }

    private validateCellVector(vector: CellVectorType) {
        return this.voxelCells.validateCellVector(vector);
    }

    private validateCellCoord(coord: Coord) {
        return this.voxelCells.validateCellCoord(coord);
    }

    private coordToIndex(coord: Coord) {
        if (!this.validateCellCoord(coord))
            throw RangeError("This coordinate is outside the Ship.");

        const [x,y,z] = parseCoord(coord) as CellVectorType;
        return this.sizeX * (this.sizeY * z + y) + x;
    }

    get uuid() {
        return this._object.uuid as UUID;
    }

    get size() {
        return this.voxelCells.size;
    }

    get sizeX() {
        return this.size.at(Components.x)!;
    }

    get sizeY() {
        return this.size.at(Components.y)!;
    }

    get sizeZ() {
        return this.size.at(Components.z)!;
    }

    get object() {
        return this._object;
    }

    isCellInBounds(vector: CellVectorType) {
        const { lt, gteq } = Zip.ops;
        const upperBoundCompare = Zip.compare(lt, vector, this.size);
        const lowerBoundCompare = Zip.compare(gteq, vector, [0,0,0]);
        return [...upperBoundCompare, ...lowerBoundCompare].every(Boolean);
    }

    *getIds(): Generator<CellIDType, void, any> {
        const uuid = this.uuid;
        yield uuid as CellIDType;
        yield* this.voxelCells.data.keys().map( coord => makeCellID(uuid, coord)) as Generator<CellIDType, void, any>;
    }

    generateObject() {
        this.geometryManager.geometries.values()
            .forEach( geometry => this.object.add(new Mesh(geometry, [material, ghostedMaterial])) );
    }

    drawVoxel(voxelDraws: VoxelDraws, layerMask?: LayerMaskType) {
        this.voxelCells.draw(voxelDraws);

        const { add } = Zip.ops;

        const cellRedraws: Set<Coord> = new Set();
        for (const vector of voxelDraws.draws.map( draw => parseCoord(draw.coord) as CellVectorType ) ) {
            for (const direction of directionsList) {
                const neighbourVector = [...Zip.number(add, vector, direction as CellVectorType)] as CellVectorType;
                const neighbourCellVector = VoxelCells.cellVector(neighbourVector);
                if (!this.isCellInBounds(neighbourCellVector)) continue;

                cellRedraws.add(makeCoord(neighbourCellVector));
            }

            cellRedraws.add(VoxelCells.cellCoord(vector));
        }

        cellRedraws.values().forEach( coord => this.redrawCell(coord, layerMask) );
    }

    drawHitbox(hitboxDraws: HitboxDraws, layerMask?: LayerMaskType) {
        const { draws, mode } = hitboxDraws;
        for (const { coord } of draws) {
            if (!this.validateCellCoord(coord)) continue;

            const index = this.coordToIndex(coord);
            switch(mode) {
                case DrawMode.override:
                    this.cellHitboxes.set(index);
                    break;
                case DrawMode.erase:
                    this.cellHitboxes.clear(index);
                    break;
                case DrawMode.toggle:
                    this.cellHitboxes.toggle(index);
                    break;
            }
        
        }

        this.geometryManager.queueHitboxRedraw(layerMask);
    }

    redrawCell(cellCoord: Coord, layerMask?: LayerMaskType) {
        this.geometryManager.queueCellRedraw(cellCoord, layerMask);
    }
    
    redrawCells(cellCoords: Coord[] | Generator<Coord>, layerMask?: LayerMaskType) {
        cellCoords.forEach( coord => this.redrawCell(coord, layerMask) );
    }

    getHitbox(coord: Coord) {
        coord = CoordSchema.parse(coord);
        return Boolean(this.cellHitboxes.get(this.coordToIndex(coord)));
    }

    setHitbox(coord: Coord) {
        coord = CoordSchema.parse(coord);
        return this.cellHitboxes.set(this.coordToIndex(coord));
    }

    toggleHitbox(coord: Coord) {
        coord = CoordSchema.parse(coord);
        return this.cellHitboxes.toggle(this.coordToIndex(coord));
    }

}


export default Ship;