import z from "zod";

export const coordRegex = /-*\d+\.-*\d+\.-*\d+/;

export const CoordSchema = z.stringFormat("cell-coord", val => {
    return new RegExp(`^${coordRegex.source}$`).test(val);
});

export type Coord = z.infer<typeof CoordSchema>;

export function makeCoord([x,y,z]: [number, number, number]): Coord {
    return `${x}.${y}.${z}` as Coord;
}

export function parseCoord(coord: Coord) {
    coord = CoordSchema.parse(coord);
    return coord.split('.').map( component => parseInt(component) );
}