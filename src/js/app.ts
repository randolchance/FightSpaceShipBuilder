import ShipBuilder from "./ShipBuilder.js";

const canvas = document.getElementById("ShipBuilderScene") as HTMLCanvasElement;
if (!canvas) throw new Error("Canvas not found.");

window.ShipBuilder = new ShipBuilder(canvas);