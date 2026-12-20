import { z } from "zod";

export const UUIDschema = z.uuid()
    .default(() => crypto.randomUUID())
    .brand<"UUID">();

export type UUID = z.infer<typeof UUIDschema>;