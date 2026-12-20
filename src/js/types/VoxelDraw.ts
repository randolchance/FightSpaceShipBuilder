import type { Coord } from "./CoordType.js";
import type { DrawMode } from "./DrawMode.js";
import type Hex from "./HexType.js";


export type VoxelDraw = { coord: Coord, colour: Hex }

export type VoxelDraws = { draws: VoxelDraw[], mode: DrawMode }