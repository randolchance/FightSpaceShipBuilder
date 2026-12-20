import z from "zod";
import { type UUID, UUIDschema } from "./UUID.js";
import { CoordSchema, type Coord } from "./CoordType.js";


export type CellIDType = UUID | `${UUID}|${Coord}`;

export const CellIDSchema = z.string().superRefine( (id: string, ctx) => {
    const [ uuid, coord, ...rest ] = id.split('|');
    if (rest.length > 0) {
        ctx.addIssue({
            code: "custom",
            message: "Invalid CellID format. Expected: <UUID>|<Coord>",
            input: id
        });
    }

    if (!UUIDschema.safeParse(uuid).success) {
        ctx.addIssue({
            code: "custom",
            message: "Invalid CellID format. The UUID component is not valid.",
            input: id
        });
    }

    if (coord !== undefined && !CoordSchema.safeParse(coord).success) {
        ctx.addIssue({
            code: "custom",
            message: "Invalid CellID format. The Coord component is not valid.",
            input: id
        });
    }
} ).transform( id => id as CellIDType);


export function getUUID(cellId: CellIDType) {
    cellId = CellIDSchema.parse(cellId);

    return cellId.split('|').at(0);
}

export function getCoord(cellId: CellIDType) {
    cellId = CellIDSchema.parse(cellId);

    return cellId.split('|').at(1) || null;
}

export function getComponents(cellId: CellIDType) {
    cellId = CellIDSchema.parse(cellId);

    const components = cellId.split('|');
    if (components.length == 1) return components as [UUID];

    return cellId.split('|') as [UUID, Coord];
}

export function makeCellID(uuid: UUID, coord?: Coord) {
    uuid = UUIDschema.parse(uuid);
    if (coord === undefined) return uuid as CellIDType;
    
    coord = CoordSchema.parse(coord);

    return `${uuid}|${coord}` as CellIDType;
}