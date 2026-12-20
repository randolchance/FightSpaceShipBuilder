import z from "zod";

export const LayerMaskSchema = z.instanceof(Uint32Array)
    .refine((arr) => arr.length === 3, {
        message: "LayerMaskType must have exactly 3 entries",
    });
export type LayerMaskType = z.infer<typeof LayerMaskSchema>;