import { Color, Float32BufferAttribute, Group } from "three";
import { PositiveSchema } from "./types/PositiveType.js";
import z from "zod";
import { Line2, LineGeometry, LineMaterial, LineSegments2 } from "three/examples/jsm/Addons.js";
import range from "./utils/Range.js";
import Hex, { HexSchema, HexStringSchema } from "./types/HexType.js";
import { axes, Components, ComponentsSchema } from "./types/Components.js";

export const PlaneDimensionsSchema = z.union([
    z.tuple([
        z.literal(0),
        PositiveSchema,
        PositiveSchema,
    ]),
    z.tuple([
        PositiveSchema,
        z.literal(0),
        PositiveSchema,
    ]),
    z.tuple([
        PositiveSchema,
        PositiveSchema,
        z.literal(0),
    ]),
]);

export type PlaneDimensionsType = z.infer<typeof PlaneDimensionsSchema>;

class Grid extends LineSegments2 {

    private _dimensions: PlaneDimensionsType;
    private _majorDimensions: PlaneDimensionsType;
    private _axis: Components = Components.z;

    private _width: number;
    private _majorColour: Hex;
    private _minorColour: Hex;
    
    private _hideMinor = false;

    constructor(dimensions: PlaneDimensionsType, majorDimensions: PlaneDimensionsType, majorColour: Hex, minorColour: Hex, width: number=2) {
        super();

        this._dimensions = PlaneDimensionsSchema.parse(dimensions);
        this._majorDimensions = PlaneDimensionsSchema.parse(majorDimensions);
        
        this._width = width;

        this._majorColour = HexSchema.parse(majorColour);
        this._minorColour = HexSchema.parse(minorColour);
        
        this.material = new LineMaterial( { linewidth: width, vertexColors: true } );

        this.setAxis().update();
    }

    get width() {
        return this._width;
    }

    set width(width: number) {
        if (width <= 0) throw new Error("Width should be greater than 0.");

        this._width = width;

        this.material.linewidth = width;

        this.material.needsUpdate = true;
    }

    get majorColour() {
        return this._majorColour
    }

    set majorColour(colour: Hex) {
        this._majorColour = HexSchema.parse(colour)

        this.updateColours();
    }

    get minorColour() {
        return this._minorColour
    }

    set minorColour(colour: Hex) {
        this._minorColour = HexSchema.parse(colour)

        this.updateColours();
    }

    get dimensions() {
        return [...this._dimensions];
    }

    set dimensions(dimensions: PlaneDimensionsType) {
        this._dimensions = PlaneDimensionsSchema.parse(dimensions);

        this.setAxis().update();
    }

    get majorDimensions() {
        return [...this._majorDimensions];
    }

    set majorDimensions(dimensions: PlaneDimensionsType) {
        this._majorDimensions = PlaneDimensionsSchema.parse(dimensions);

        this.setAxis().update();
    }

    get axis() {
        return this._axis;
    }
    
    get hideMinor() {
        return this._hideMinor;
    }

    set hideMinor(hide: boolean) {
        hide = Boolean(hide);

        this._hideMinor = hide;

        this.update();
    }

    private setAxis() {
        for (const axis of axes()) {
            if (this._dimensions.at(axis) !== 0) continue;

            this._axis = axis;
            break;
        }

        return this;
    }

    private updateColours() {
        const colours = [];
        for (const axis of axes()) {
            if (this._axis === axis) continue;

            const dimension = this._dimensions.at(axis)!;
            for (const i of range(dimension + 1)) {
                const isMajor = i % this.majorDimensions.at(axis)! === 0;
                if (this.hideMinor && !isMajor) continue;

                const colour = (isMajor? this._majorColour : this._minorColour).scaledRgb;
			    colours.push( ...colour, ...colour );
            }
        }
        
		this.geometry.setColors( colours );
    }

    private updatePositions() {
        const vertices = [];
        for (const axis of axes()) {
            if (this._axis === axis) continue;

            const dimension = this._dimensions.at(axis)!;
            const vertexStart = [0,0,0];
            const vertexEnd = [...this._dimensions];
            for (const i of range(dimension + 1)) {
                const isMajor = i % this.majorDimensions.at(axis)! === 0;
                if (this.hideMinor && !isMajor) continue;

                vertexStart[axis] = vertexEnd[axis] = i;
			    vertices.push( ...vertexStart, ...vertexEnd );
            }
        }
        
		this.geometry.setPositions( vertices );

        this.geometry.computeBoundingSphere(); 
    }

    private update() {
        this.updatePositions();
        this.updateColours();

        return this;
    }
}


export default Grid;