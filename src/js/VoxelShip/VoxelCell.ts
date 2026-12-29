import z from "zod";

import type { PositiveType } from "../types/PositiveType.js";
import type { CellVectorType } from "../types/CellVectorType.js";
import { parseCoord, type Coord } from "../types/CoordType.js";
import ByteBin from "../utils/ByteBin.js";
import Hex, { RgbSchema, type RgbType } from "../types/HexType.js";

type ByteBinGroupType = z.infer<typeof ByteBin.groupSchema>



class VoxelCell {

    static createFromDataView(data: DataView, size: CellVectorType, groupSize: PositiveType) {
        if (data.byteLength !== groupSize * size.reduce( (acc,cur) => acc*cur, 1))
            throw new Error("Data size does not match cell size.");

        const voxelCell = new VoxelCell(size, groupSize);
        voxelCell.data.set(0, data);

        return voxelCell;
    }

    private data: ByteBin;

    // Size of the cell inv voxels
    public readonly sizeX: number;
    public readonly sizeY: number;
    public readonly sizeZ: number;

    constructor(public readonly size: CellVectorType, groupSize: PositiveType) {
        [ this.sizeX, this.sizeY, this.sizeZ ] = size;

        this.data = new ByteBin( this.sizeX * this.sizeY * this.sizeZ, groupSize );
    }

    private coordToIndex(coord: Coord) {
        const [x,y,z] = parseCoord(coord) as CellVectorType;
        const { sizeX, sizeY, sizeZ } = this;
        if (x >= sizeX || x < 0 || y >= sizeY || y < 0 || z >= sizeZ || z < 0)
            throw RangeError("This coordinate is outside the cell.");

        return sizeX * (sizeY * z + y) + x;
    }

    toJSON() {
        return {
            size: `${this.sizeX}x${this.sizeY}x${this.sizeZ}`,
            groupSize: this.data.groupSize,
            data: this.data.toJSON()
        }
    }

    isCellEmpty(): boolean {
        return this.data.isEmpty();
    }

    isEmpty(coord: Coord) {
        return this.data.get(this.coordToIndex(coord)).every( byte => byte === 0);
    }

    getData() {
        return this.data;
    }

    get(coord: Coord) {
        return this.data.get(this.coordToIndex(coord));
    }

    set(coord: Coord, colour: Hex) {
        const parsedCoord = this.coordToIndex(coord);

        const currentHex = Hex.rgbToHex(RgbSchema.parse([...this.data.get(parsedCoord)]));
        if (currentHex.string === colour.string) return false;
        
        this.data.set(this.coordToIndex(coord), colour);

        return true;
    }
}

export default VoxelCell;