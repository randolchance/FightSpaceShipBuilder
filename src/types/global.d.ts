import type ShipBuilder from "../js/ShipBuilder.ts";

declare global {
    interface Window {
        ShipBuilder: ShipBuilder;
    }
}