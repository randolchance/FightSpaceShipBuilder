import type { Group } from "three";
import type BitBin from "../utils/BitBin.js";
import type VoxelCells from "../VoxelShip/VoxelCells.js";
import type { CellIDType } from "./CellID.js";
import type { CellVectorType } from "./CellVectorType.js";
import type { UUID } from "./UUID.js";


export interface VoxelObject {
    uuid: UUID,
    cellHitboxes: BitBin,
    voxelCells: VoxelCells,
    size: CellVectorType,
    object: Group,
    getIds: () => Generator<CellIDType, void, any>,
}