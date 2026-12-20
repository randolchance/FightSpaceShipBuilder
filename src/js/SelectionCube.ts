import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedMesh, MeshStandardMaterial, Object3D, Vector3 } from "three";
import Faces from "./utils/Faces.js";
import { CellVectorSchema, type CellVectorType } from "./types/CellVectorType.js";
import { LayerModeSchema, LayerMode } from "./types/LayerMode.js";
import nestedRange, { type NestedRangeArg } from "./utils/NestedRange.js";
import Zip from "./utils/Zip.js";
import z from "zod";
import { coordRegex, makeCoord, type Coord } from "./types/CoordType.js";
import type { PositiveType } from "./types/PositiveType.js";


const currentDrawRegex = RegExp(`^${coordRegex.source}(\|${coordRegex.source})*$`);

const CurrentDrawSchema = z.string().regex(currentDrawRegex);

type CurrentDrawType = z.infer<typeof CurrentDrawSchema>;

function makeCurrentDraw(a: CellVectorType, b?: CellVectorType) {
    const currentDrawString = b === undefined ? makeCoord(a) : `${makeCoord(a)}|${makeCoord(b)}`;
    return CurrentDrawSchema.parse(currentDrawString) as CurrentDrawType;
}


function makeCubeGeometry() {
    const geometry = new BufferGeometry();
    const positions = new Float32Array(72);
    const normals = new Float32Array(72);
    let offset = 0;
    for (const { normal, corners } of Faces) {

        for (const position of corners) {

            positions.set(position, offset);
            normals.set(normal, offset);
            offset += 3;
        }
    }

    const sharedIndices = new Uint16Array(6 * 6);
    for (let i = 0; i < 6; i++) {
        const v = i * 4;
        const idx = i * 6;
        
        sharedIndices[idx + 0] = v + 0;
        sharedIndices[idx + 1] = v + 1;
        sharedIndices[idx + 2] = v + 2;
        sharedIndices[idx + 3] = v + 2;
        sharedIndices[idx + 4] = v + 1;
        sharedIndices[idx + 5] = v + 3;
    }

    geometry.setIndex(new BufferAttribute(sharedIndices, 1));
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(normals, 3));
    
    return geometry;
}

const selectionCubeMaterial = new MeshStandardMaterial({transparent: true, opacity: 0.1, color: new Color(0xffffff), polygonOffset: true})

const dummy = new Object3D();

class SelectionCube extends InstancedMesh {

    private _layerMode = LayerMode.voxel;

    private _currentDraw: CurrentDrawType | null;

    constructor(private _cellSize: CellVectorType, maxCount: PositiveType=2*16) {
        super(makeCubeGeometry(), selectionCubeMaterial, maxCount);

        this.instanceMatrix.setUsage( DynamicDrawUsage );

        this._currentDraw = null;

        this.raycast = () => {}
    }
    
    get layerMode() {
        return this._layerMode;
    }

    set layerMode(mode: LayerMode) {
        if (mode == this._layerMode) return;
        
        const scale = mode == LayerMode.voxel ? new Vector3(1,1,1) : new Vector3(...this._cellSize);
        dummy.scale.copy(scale);

        this.reset();

        this._layerMode = LayerModeSchema.parse(mode);
    }

    get cellSize() {
        return this._cellSize;
    }

    set cellSize(cellSize: CellVectorType) {
        cellSize = CellVectorSchema.parse(cellSize);

        this.reset();

        this._cellSize = cellSize;
    }

    private _addInstance(vector: CellVectorType) {
        this.count++;

        const position = new Vector3(...vector);
        if (this._layerMode == LayerMode.cell) {
            position.multiply(new Vector3(...this._cellSize));
        }

        dummy.position.copy(position);
        dummy.updateMatrix();

        this.setMatrixAt(this.count, dummy.matrix);
    }

    private _addInstances(startVector: CellVectorType, endVector: CellVectorType) {
        const ranges = [...Zip.zip(startVector, endVector)] as NestedRangeArg[];
        nestedRange(...ranges).forEach( vector => this._addInstance(vector as CellVectorType));
    }

    reset() {
        this.count = 0;

        this._currentDraw = null;
    }

    draw(startVector: CellVectorType, endVector?: CellVectorType) {
        const currentDraw = makeCurrentDraw(startVector, endVector);
        if (currentDraw == this._currentDraw) return;

        this._currentDraw = currentDraw;

        this.reset();

        endVector === undefined ? this._addInstance(startVector) : this._addInstances(startVector, endVector);

        this.instanceMatrix.needsUpdate = true;

        this.computeBoundingSphere();
    }
}


export default SelectionCube;