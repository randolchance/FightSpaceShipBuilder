import z from "zod";

const BitSchema = z.number().int().min(0).max(1);
type Bit = z.infer<typeof BitSchema>;

const BinSizeSchema = z.number().int().positive();
type BinSize = z.infer<typeof BinSizeSchema>;


class BitBin {

    static makeFromData(data: Uint8Array) {
        return new BitBin(data.byteLength).setData(data);
    }

    private _data: Uint8Array;

    public readonly kind = "bit";

    constructor(public readonly bytes: BinSize) {

        this._data = new Uint8Array(bytes);

    }

    private outOfRange(byteIndex: BinSize) {
        return new RangeError(`Byte index of ${byteIndex} is out of range of BitBin ${this.size}`);
    }

    get data() {
        return this._data;
    }

    get size() {
        return this.bytes;
    }

    getData() {
        return new Uint8Array(this._data);
    }

    setData(data: Uint8Array) {
        this._data.set(data, 0);

        return this;
    }

    get(binIndex: BinSize) {
        const byteIndex = Math.floor(binIndex / 8);
        const bitPosition = binIndex % 8;
        const byte = this._data[byteIndex];
        if (byte === undefined) throw this.outOfRange(byteIndex);

        return (byte >> bitPosition) & 1;
    }

    set(bitIndex: BinSize) {
        const byteIndex = Math.floor(bitIndex / 8);
        const bitPosition = bitIndex % 8;
        if (this._data[byteIndex] === undefined) throw this.outOfRange(byteIndex);

        this._data[byteIndex] |= (1 << bitPosition);
    }

    clear(bitIndex: BinSize) {
        const byteIndex = Math.floor(bitIndex / 8);
        const bitPosition = bitIndex % 8;
        if (this._data[byteIndex] === undefined) throw this.outOfRange(byteIndex);

        this._data[byteIndex] &= ~(1 << bitPosition);
    }

    toggle(bitIndex: BinSize) {
        const byteIndex = Math.floor(bitIndex / 8);
        const bitPosition = bitIndex % 8;
        if (this._data[byteIndex] === undefined) throw this.outOfRange(byteIndex);

        this._data[byteIndex] ^= (1 << bitPosition);
    }

    write(bitIndex: BinSize, value: Bit) {
        return value ? this.set(bitIndex) : this.clear(bitIndex);
    }

}


export default BitBin;