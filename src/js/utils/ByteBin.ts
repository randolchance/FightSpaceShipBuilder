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

    private bin: ArrayBuffer;
    private view: DataView;

    public readonly kind = "byte";

    public readonly size: BinSize;

    constructor(public readonly groups: BinSize, public readonly groupSize: BinSize) {

        this.size = groups * groupSize;

        this.bin = new ArrayBuffer(this.size);

        this.view = new DataView(this.bin);

    }

    private getByte(index: BinSize) {
        return this.view.getInt8(index) as ByteType;
    }

    private setByte(index: BinSize, byte: ByteType) {
        this.view.setInt8(index, byte);
    }

    private setByDataView(groupIndex: BinSize, data: DataView) {
        const srcBytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

        const destBytes = new Uint8Array(this.view.buffer, groupIndex * this.groupSize, this.groupSize);
        destBytes.set(srcBytes, groupIndex);
    }

    private setByArray(groupIndex: BinSize, data: GroupType) {
        data.forEach( (byte: ByteType) => {
            this.view.setInt8(groupIndex, byte);
        } );
    }

    private setByHexString(groupIndex: BinSize, hexString: string) {
        const srcBytes = Uint8Array.fromHex(hexString);

        const destBytes = new Uint8Array(this.view.buffer, groupIndex * this.groupSize, this.groupSize);
        destBytes.set(srcBytes, groupIndex);
    }

    toJSON() {
        return this.getData().toBase64();
    }

    isEmpty(): boolean {
        return !(this.getData().some(Boolean));
    }

    getData() {
        return new Uint8Array(this.view.buffer);
    }

    get(groupIndex: BinSize): Array<ByteType> {
        const srcBytes = new Uint8Array(this.view.buffer, groupIndex * this.groupSize, this.groupSize);
        return Array.from(srcBytes);
    }

    set(groupIndex: BinSize, data: DataView | GroupType | Hex) {
        switch (true) {
            case data instanceof DataView:
                if (data.byteLength !== this.groupSize)
                    throw new RangeError(`The passed DataView should be the size of this ByteBin's group (${this.groupSize})`);

                return this.setByDataView(groupIndex, data);

            case data instanceof Array:
                if (data.length !== this.groupSize)
                    throw new RangeError(`The passed GroupType should be the size of this ByteBin's group (${this.groupSize})`);

                return this.setByArray(groupIndex, data);

            case data instanceof Hex:
                const string = data.string.slice(1);
                if (data.string.slice(1).length !== 2*this.groupSize)
                    throw new RangeError(`The passed Hex should be the 2 times the size of this ByteBin's group (${this.groupSize})`);

                return this.setByHexString(groupIndex, string);
        }

        throw new TypeError("Unknown data object passed to ByteBin.set().")
    }
}

export default ByteBin;