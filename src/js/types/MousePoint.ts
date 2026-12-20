import z from "zod"

export const NormalisedCoordSchema = z.number().min(-1).max(1);
export type NormalisedCoord = z.infer<typeof NormalisedCoordSchema>;

export const TimestampSchema = z.number().int().min(0);
export type TimestampType = z.infer<typeof TimestampSchema>;

export const MousePointSchema = z.object({
    x: NormalisedCoordSchema,
    y: NormalisedCoordSchema,
    time: TimestampSchema
});

export type MousePointType = z.infer<typeof MousePointSchema>;