import { CellVectorSchema, type CellVectorType } from "../types/CellVectorType.js";
import { makeCoord } from "../types/CoordType.js";

export function vectorsAreEqual(a: CellVectorType, b: CellVectorType) {
    a = CellVectorSchema.parse(a);
    b = CellVectorSchema.parse(b);
    
    return makeCoord(a) == makeCoord(b);
}