import type { Group } from "three";
import type BitBin from "../utils/BitBin.js";
import type VoxelCells from "../VoxelShip/VoxelCells.js";
import type { CellIDType } from "./CellID.js";
import type { CellVectorType } from "./CellVectorType.js";
import type { UUID } from "./UUID.js";
import type { PositiveType } from "./PositiveType.js";


export interface VoxelObject {
    uuid: UUID,
    cellHitboxes: BitBin,
    voxelCells: VoxelCells,
    size: CellVectorType,
    sizeX: PositiveType,
    sizeY: PositiveType,
    sizeZ: PositiveType,
    object: Group,
    getIds: () => Generator<CellIDType, void, any>,
}