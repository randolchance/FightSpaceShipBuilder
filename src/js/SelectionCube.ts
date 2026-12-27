import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial, Vector3 } from "three";
import Faces from "./utils/Faces.js";
import { CellVectorSchema, type CellVectorType } from "./types/CellVectorType.js";
import { LayerModeSchema, LayerMode } from "./types/LayerMode.js";
import z from "zod";
import { coordRegex, makeCoord } from "./types/CoordType.js";
import { axes } from "./types/Components.js";


const currentDrawRegex = RegExp(`^${coordRegex.source}(\\|${coordRegex.source})*$`);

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

const selectionCubeMaterial = new MeshStandardMaterial({transparent: true, opacity: 0.5, color: new Color(0xffffff), polygonOffset: true})

class SelectionCube extends Mesh {

    private _layerMode = LayerMode.voxel;

    private _currentDraw: CurrentDrawType | null;

    constructor(private _cellSize: CellVectorType) {
        super(makeCubeGeometry(), selectionCubeMaterial);

        this._currentDraw = null;

        this.raycast = () => {}
    }
    
    get layerMode() {
        return this._layerMode;
    }

    set layerMode(mode: LayerMode) {
        if (mode == this._layerMode) return;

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

    private setDraw(startVector: CellVectorType, endVector?: CellVectorType) {
        if (endVector === undefined) {
            this.setPosition(startVector);
            this.setScale(startVector);

            return;
        }
        
        // Compute the bottom-left corner of the selection
        const cornerVectorMin = [...startVector] as CellVectorType;
        const cornerVectorMax = [...endVector] as CellVectorType;

        let start: number;
        let end: number;
        for (const component of axes()) {
            start = startVector.at(component)!;
            end = endVector.at(component)!;
            cornerVectorMin[component] = Math.min(start, end);
            cornerVectorMax[component] = Math.max(start, end);
        }
        
        this.setPosition(cornerVectorMin);
        this.setScale(cornerVectorMin, cornerVectorMax);
    }

    private setPosition(vector: CellVectorType) {
        const position = new Vector3(...vector);

        if (this._layerMode == LayerMode.cell) {
            position.multiply(new Vector3(...this._cellSize));
        }
        
        this.position.copy(position);
    }

    private setScale(startVector: CellVectorType, endVector?: CellVectorType) {
        this.scale.set(1,1,1);

        if (endVector === undefined) return;

        this.scale.subVectors(new Vector3(...endVector), new Vector3(...startVector)).addScalar(1);
    }

    reset() {
        this._currentDraw = null;
    }

    draw(startVector: CellVectorType, endVector?: CellVectorType) {
        const currentDraw = makeCurrentDraw(startVector, endVector);
        if (currentDraw == this._currentDraw) return;

        this._currentDraw = currentDraw;

        this.setDraw(startVector, endVector);
    }
}


export default SelectionCube;