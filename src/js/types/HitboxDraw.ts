import z from "zod";
import type { Coord } from "./CoordType.js";
import { DrawMode } from "./DrawMode.js";


export const HitboxDrawModeSchema = z.enum(DrawMode);

export type HitboxDraw = { coord: Coord }

export type HitboxDraws = { draws: HitboxDraw[], mode: DrawMode }