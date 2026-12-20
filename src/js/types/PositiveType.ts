import z from "zod";

export const PositiveSchema = z.number().int().min(0);
export type PositiveType = z.infer<typeof PositiveSchema>;