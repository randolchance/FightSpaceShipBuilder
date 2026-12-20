import z from "zod";

export enum HideLayerMode {
    none = 0,
    above = 1,
    below = 2,
    both = 3,
}

export const HideLayerModeSchema = z.enum(HideLayerMode);