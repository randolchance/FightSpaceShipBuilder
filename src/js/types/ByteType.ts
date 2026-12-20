import z from "zod";

export const ByteSchema = z.number().int().min(0).max(255);
export type ByteType = z.infer<typeof ByteSchema>;

