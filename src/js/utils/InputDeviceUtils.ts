import z from "zod";
import { type MousePointType } from "../types/MousePoint.js";

export const MouseButtonsSchema = z.number().int().min(0).max(31);
export type MouseButtonsType = z.infer<typeof MouseButtonsSchema>;
export enum MouseButtons {
    none = 0,
    left = 1,
    right = 2,
    aux = 4,
    back = 8,
    forward = 16,
}

export const KeyTypeSchema = z.string().toLowerCase();
export type KeyType = z.infer<typeof KeyTypeSchema>;

export const KEY_MODIFIERS = ['shift', 'ctrl', 'alt'] as const;
export const KeyModifiersSchema = z.enum(KEY_MODIFIERS, { message: "Not a Key Modifier." });
export type KeyModifiersType = (typeof KEY_MODIFIERS)[number];

export interface InputDeviceState {
    mousedown?: MousePointType,
    mousecurrent?: MousePointType,
    mousebuttons: MouseButtonsType,
    keyModifiers: Set<KeyModifiersType>,
    keys: Set<KeyType>,
    isDragging: boolean,
}