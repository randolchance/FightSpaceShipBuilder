import z from "zod";

export enum LayerMode {
    voxel,
    cell,
}

export const LayerModeSchema = z.enum(LayerMode);