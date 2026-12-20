import z from "zod";

export enum DrawMode {
    toggle,
    override,
    erase
}

export const DrawModeSchema = z.enum(DrawMode);