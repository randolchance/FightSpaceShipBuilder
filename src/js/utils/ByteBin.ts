import z from "zod";
import { PositiveSchema } from "../types/PositiveType.js";
import { ByteSchema, type ByteType } from "../types/ByteType.js";
import Hex from "../types/HexType.js";

const BinSizeSchema = PositiveSchema;
type BinSize = z.infer<typeof BinSizeSchema>;

const GroupSchema = z.array(ByteSchema);
type GroupType = z.infer<typeof GroupSchema>;

class ByteBin {
    public static readonly groupSchema = GroupSchema;

    static makeFromData(data: Uint8Array, groupSize: BinSize) {
        return new ByteBin(data.byteLength, groupSize).setData(data);
    }

    private _data: Uint8Array;

    public readonly kind = "byte";

    public readonly size: BinSize;

    constructor(public readonly groups: BinSize, public readonly groupSize: BinSize) {

        this.size = groups * groupSize;

        this._data = new Uint8Array(this.size);

    }

    private getByte(index: BinSize) {
        return this._data.at(index) as ByteType;
    }

    private setByte(index: BinSize, byte: ByteType) {
        this._data.set([byte], index);
    }

    private setByDataView(groupIndex: BinSize, data: DataView) {
        this.setData(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), groupIndex * this.groupSize);
    }

    private setByHexString(groupIndex: BinSize, hexString: string) {
        this.setData(Uint8Array.fromHex(hexString), groupIndex * this.groupSize);
    }

    get data() {
        return this._data;
    }

    toJSON() {
        return this.getData().toBase64();
    }

    isEmpty(): boolean {
        return !(this.getData().some(Boolean));
    }

    getData() {
        return new Uint8Array(this._data);
    }

    setData(data: Uint8Array, groupIndex: BinSize=0) {
        this._data.set(data, groupIndex);

        return this;
    }

    get(groupIndex: BinSize): Uint8Array {
        const start = groupIndex * this.groupSize;
        const end = start + this.groupSize;
        return new Uint8Array(this._data.slice(start, end));
    }

    set(groupIndex: BinSize, data: DataView | Hex) {
        switch (true) {
            case data instanceof DataView:
                if (data.byteLength !== this.groupSize)
                    throw new RangeError(`The passed DataView should be the size of this ByteBin's group (${this.groupSize})`);

                return this.setByDataView(groupIndex, data);

            case data instanceof Hex:
                const string = data.string.slice(1);
                if (data.string.slice(1).length !== 2*this.groupSize)
                    throw new RangeError(`The passed Hex should be 2 times the size of this ByteBin's group (${this.groupSize})`);

                return this.setByHexString(groupIndex, string);
        }

        throw new TypeError("Unknown data object passed to ByteBin.set().")
    }
}

export default ByteBin;