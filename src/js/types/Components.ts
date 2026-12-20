import z from "zod";

export enum Components {
    x,
    y,
    z
}

export const ComponentsSchema = z.enum(Components);


export function* axes() {
    yield Components.x;
    yield Components.y;
    yield Components.z;
}