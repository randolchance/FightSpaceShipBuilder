import type BitBin from "../utils/BitBin.js";
import type ByteBin from "../utils/ByteBin.js";
import type { CellIDType } from "./CellID.js";
import type { LayerMaskType } from "./LayerMaskType.js";

export type CellRedrawType = { cellId: CellIDType, data: ByteBin | BitBin, layerMask?: LayerMaskType }