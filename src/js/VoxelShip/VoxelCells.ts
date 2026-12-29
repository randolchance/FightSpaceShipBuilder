import type { PositiveType } from "../types/PositiveType.js";
import { CellVectorSchema, type CellVectorType } from "../types/CellVectorType.js";
import { CoordSchema, makeCoord, parseCoord, type Coord } from "../types/CoordType.js";
import VoxelCell from "./VoxelCell.js";
import Hex, { type RgbType } from "../types/HexType.js";
import Zip from "../utils/Zip.js";
import nestedRange from "../utils/NestedRange.js";
import { type VoxelDraw, type VoxelDraws } from "../types/VoxelDraw.js";
import { DrawMode } from "../types/DrawMode.js";
import type ByteBin from "../utils/ByteBin.js";
import { Components } from "../types/Components.js";


const DEFAULT_GROUP_SIZE = 3;


class VoxelCells {

    static _cellSize: CellVectorType;

    static _initialised: boolean;

    static get cellSize() {
        return this._cellSize;
    }

    static get cellSizeX() {
        return this.cellSize.at(Components.x)!;
    }

    static get cellSizeY() {
        return this.cellSize.at(Components.y)!;
    }

    static get cellSizeZ() {
        return this.cellSize.at(Components.z)!;
    }

    static get initialised() {
        return this._initialised;
    }

    static initialise(cellSize: CellVectorType) {
        this._cellSize = CellVectorSchema.parse(cellSize);

        this._initialised = true;
    }

    static cellVector(vector: CellVectorType) {
        return [...Zip.number(Zip.ops.floorDiv, vector, VoxelCells.cellSize)] as CellVectorType;
    }

    static voxelVector(vector: CellVectorType) {
        return [...Zip.number(Zip.ops.mod, vector, VoxelCells.cellSize)] as CellVectorType;
    }

    static cellCoord(vector: CellVectorType) {
        return makeCoord(this.cellVector(vector));
    }

    static voxelCoord(vector: CellVectorType) {
        return makeCoord(this.voxelVector(vector));
    }

    public readonly data: Map<Coord, VoxelCell> = new Map();

    constructor(public readonly size: CellVectorType, public readonly groupSize: PositiveType = DEFAULT_GROUP_SIZE) {
        this.cellVectors()
            .map(makeCoord)
            .forEach( cellCoord => this.data.set(cellCoord, new VoxelCell(VoxelCells.cellSize, groupSize)) );
    }

    get cellSize() {
        return VoxelCells.cellSize;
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

    private getVoxel(cellCoord: Coord, voxelCoord: Coord, ignoreOutOfBounds=true) {
        const cell = this.data.get(cellCoord);
        if (!cell) {
            if (!ignoreOutOfBounds) throw RangeError("Coord passed is out of range!");

            return Hex.empty;
        }

        return Hex.rgbToHex([...cell.get(voxelCoord)] as RgbType);
    }

    private setVoxel(cellCoord: Coord, voxelCoord: Coord, group: Hex, ignoreOutOfBounds: boolean) {
        const cell = this.data.get(cellCoord);
        if (!cell) {
            if (!ignoreOutOfBounds) throw RangeError("Coord passed is out of range!");

            return false;
        }

        return cell.set(voxelCoord, group);
    }
    
    validateCellVector(vector: CellVectorType) {
        const [x,y,z] = CellVectorSchema.parse(vector);
        return (x < this.sizeX || x >= 0 || y < this.sizeY || y >= 0 || z < this.sizeZ || z >= 0);
    }

    validateCellCoord(coord: Coord) {
        return this.validateCellVector(parseCoord(coord) as CellVectorType);
    }

    toJSON() {
        const { size, cellSize } = this;
        const cellDataSize = this.groupSize * cellSize.reduce( (acc,cur) => acc*cur );
        const dataSize = cellDataSize * size.reduce( (acc,cur) => acc*cur );
        const data = new Uint8Array(dataSize);

        let index = 0;
        for (const coord of nestedRange(...size).map( vector => makeCoord(vector as CellVectorType))) {
            const cellData = this.data.get(coord)!.getData();

            data.set(cellData.getData(), index);

            index += cellDataSize;
        }

        return {
            size,
            cellSize,
            data: data.toBase64()
        }
    }

    isVoxelSet(cellCoord: Coord, voxelCoord: Coord, ) {
        return this.getVoxel(cellCoord, voxelCoord) !== Hex.empty;
    }

    cellCoord(vector: CellVectorType) {
        return VoxelCells.cellCoord(vector);
    }

    voxelCoord(vector: CellVectorType) {
        return VoxelCells.voxelCoord(vector);
    }

    isEmpty(coord: Coord): boolean {
        const cell = this.data.get(coord);
        if (!cell) throw RangeError("coord passed is out of range!");

        return cell.isCellEmpty();
    }

    getCellData(coord: Coord): ByteBin | null {
        return this.data.get(coord)?.getData() || null;
    }

    draw(voxelDraws: VoxelDraws, ignoreOutOfBounds=true) {
        const { draws, mode } = voxelDraws;
        let coord: Coord, colour: Hex;
        for ({ coord, colour } of draws) {
            const vector = parseCoord(coord) as CellVectorType;

            const cellCoord = VoxelCells.cellCoord(vector);
            const voxelCoord = VoxelCells.voxelCoord(vector);
            const voxelColour: Hex = this.getVoxel(cellCoord, voxelCoord, ignoreOutOfBounds);
            if (mode == DrawMode.erase || mode == DrawMode.toggle && Hex.compare(colour, voxelColour))
                colour = Hex.empty;

            this.setVoxel(cellCoord, voxelCoord, colour, ignoreOutOfBounds);
        };
    }

    *cellVectors(): Generator<CellVectorType> {
        for (const vector of nestedRange(...this.size)) {
            yield vector as CellVectorType;
        }
    }

    *iterateCells() {
        for (const [coord, cell] of this.data.entries()) {
            yield [parseCoord(coord), cell];
        }
    }

}


export default VoxelCells;