import z from "zod";
import { PositiveSchema } from "./PositiveType.js";

export const CellVectorSchema = z.tuple([
    PositiveSchema,
    PositiveSchema,
    PositiveSchema,
])
export type CellVectorType = z.infer<typeof CellVectorSchema>;   // [ x, y, z ]