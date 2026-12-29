import z from "zod";
import { ByteSchema } from "./ByteType.js";

export const HexStringSchema = z
    .string()
    .regex(/^#?[0-9a-fA-F]{6}$/, "Invalid 6-character hex string");

export type HexStringType = z.infer<typeof HexStringSchema>;

export const RgbSchema = z.tuple([
    ByteSchema,
    ByteSchema,
    ByteSchema
]);

export type RgbType = z.infer<typeof RgbSchema>;

const ScaledRgbColourSchema = z.number().min(0).max(1);

export const ScaledRgbSchema = z.tuple([
    ScaledRgbColourSchema,
    ScaledRgbColourSchema,
    ScaledRgbColourSchema
]);


class Hex {

    static schema = RgbSchema;

    static rgbToHex(array: RgbType): Hex {
        array = RgbSchema.parse(array);

        const colorStrings = RgbSchema.parse(array).map( color => {
            const colorString = color.toString(16);
            return colorString.length === 2 ? colorString : '0' + colorString;
        }).join('');

        return new Hex('#' + colorStrings);
    }

    static fromNumber(value: number) {
        value = z.number().int().min(0).max(256**3).parse(value);
        return new Hex('#' + value.toString(16).padStart(6));
    }

    static compare(a: Hex, b: Hex) {
        return a.string === b.string;
    }

    static empty = new Hex("#000000");

    private _string: HexStringType;

    constructor(string: HexStringType) {
        this._string = HexStringSchema.parse(string);
    }

    get string() {
        return this._string;
    }

    set string(newString: HexStringType) {
        this._string = HexStringSchema.parse(newString);
    }

    toString() {
        return this._string;
    }

    valueOf() {
        return parseInt(this.string.replace(/^#/, ''), 16);
    }

    get rgb() {
        return RgbSchema.parse([
            parseInt(this.string.slice(1,3), 16),
            parseInt(this.string.slice(3,5), 16),
            parseInt(this.string.slice(5,7), 16)
        ]);
    }

    get scaledRgb() {
        return ScaledRgbSchema.parse([
            parseInt(this.string.slice(1,3), 16) / 255,
            parseInt(this.string.slice(3,5), 16) / 255,
            parseInt(this.string.slice(5,7), 16) / 255
        ]);
    }
}

export const HexSchema = z.instanceof(Hex);

export default Hex;