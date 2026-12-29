import type { CellIDType } from "./CellID.js";
import type { LayerMaskType } from "./LayerMaskType.js";

export type CellRedrawType = { cellId: CellIDType, data: Uint8Array, layerMask?: LayerMaskType }