import { MOUSE, type Scene } from "three";
import SceneController from "./SceneController.js";
import type { OrbitControls } from "three/examples/jsm/Addons.js";
import { KeyModifiersSchema, KeyTypeSchema, MouseButtons, MouseButtonsSchema, type InputDeviceState } from "./utils/InputDeviceUtils.js";
import z from "zod";
import { CellVectorSchema, type CellVectorType } from "./types/CellVectorType.js";
import Ship from "./VoxelShip/Ship.js";
import GeometryManager from "./VoxelShip/GeometryManager.js";
import { type PositiveType } from "./types/PositiveType.js";
import { NormalisedCoordSchema } from "./types/MousePoint.js";
import nestedRange, { type NestedRangeArg } from "./utils/NestedRange.js";
import { makeCoord } from "./types/CoordType.js";
import { Components } from "./types/Components.js";
import { LayerMode, LayerModeSchema } from "./types/LayerMode.js";
import Hex from "./types/HexType.js";
import { type VoxelDraws } from "./types/VoxelDraw.js";
import { DrawMode, DrawModeSchema } from "./types/DrawMode.js";
import { HideLayerModeSchema, type HideLayerMode } from "./types/HideLayerMode.js";
import type { HitboxDraws } from "./types/HitboxDraw.js";
import VoxelCells from "./VoxelShip/VoxelCells.js";

const DEFAULT_DIMENSION = 8;
const DEFAULT_SIZE = new Array(3).fill(DEFAULT_DIMENSION) as CellVectorType;

const DEFAULT_CELL_DIMENSION = 8;
const DEFAULT_CELL_SIZE = new Array(3).fill(DEFAULT_CELL_DIMENSION) as CellVectorType;

const DEFAULT_CLICK_TIMEOUT = 250;  //ms

const ClickTimeoutSchema = z.number().min(0);
type ClickTimeout = z.infer<typeof ClickTimeoutSchema>;

interface ShipBuilderParams {
    clickTimeout?: ClickTimeout,
    maxShipSize?: CellVectorType,
    cellSize?: CellVectorType,
    groupSize?: PositiveType,
}


class ShipBuilder {

    private clickTimeout: ClickTimeout;

    private sceneController: SceneController;
    private controls: OrbitControls;

    private _ship: Ship;

    private _currentColour = new Hex("#ffffff");

    private _inputDeviceState: InputDeviceState = {
        mousebuttons: MouseButtons.none,
        keyModifiers: new Set(),
        keys: new Set(),
        isDragging: false,
    };

    private _paused = true;

    private _drawMode: DrawMode = DrawMode.override;

    private lastMousemoveEvent: MouseEvent | null = null;
    private isRaytracing = false;

    private dragStartVector: CellVectorType | null = null;

    constructor(private canvas: HTMLCanvasElement, params: ShipBuilderParams={}) {
        params.clickTimeout = params.clickTimeout
            ? ClickTimeoutSchema.parse(params.clickTimeout)
            : DEFAULT_CLICK_TIMEOUT;

        params.maxShipSize = params.maxShipSize ? CellVectorSchema.parse(params.maxShipSize) : [...DEFAULT_SIZE];
        params.cellSize = params.cellSize ? CellVectorSchema.parse(params.cellSize) : [...DEFAULT_CELL_SIZE];

        VoxelCells.initialise(params.cellSize);
        
        const maxFaces = 12 * Math.max(...[params.maxShipSize, params.cellSize]
            .map( size => size.reduce( (acc, cur) => acc*cur ) ));

        GeometryManager.initialise(maxFaces);

        this.clickTimeout = params.clickTimeout as ClickTimeout;

        const size = CellVectorSchema.parse(params.maxShipSize);
        const cellSize = CellVectorSchema.parse(params.cellSize);
        const sceneController = new SceneController(canvas, [...size], cellSize);
        this.sceneController = sceneController;

        this.controls = sceneController.controls;
        this.controls.mouseButtons = { RIGHT: MOUSE.ROTATE }
        this.controls.addEventListener('change', this.onControlsChange);

        this.initHandlers();

        this._ship = new Ship([...size]);

        this.sceneController.setSceneTarget(this._ship);

        this.paused = false;

        console.log("Initialised");

    }

    get paused() {
        return this._paused;
    }

    set paused(pause: boolean) {
        this._paused = Boolean(pause);
        const animationFn = !pause ? this.update : null;
        this.sceneController.renderer.setAnimationLoop( animationFn );
    }

    get inputDeviceState() {
        return structuredClone(this._inputDeviceState);
    }

    get canvasSize() {
        const { width, height } = this.canvas.getBoundingClientRect();
        return { width, height };
    }

    get isDragging() {
        const { mousecurrent, mousedown } = this._inputDeviceState;
        return mousedown && mousecurrent && mousecurrent.time - mousedown.time >= this.clickTimeout;
    }

    get selectedPlaneAxis() {
        return this.sceneController.selectedPlaneAxis;
    }

    get selectedLayer() {
        return this.sceneController.selectedLayer;
    }

    get selectedCellLayer() {
        return this.sceneController.selectedCellLayer;
    }

    get drawMode() {
        return this._drawMode;
    }

    set drawMode(mode: DrawMode) {
        this._drawMode = DrawModeSchema.parse(mode);
    }

    get hideLayerMode() {
        return this.sceneController.hideLayerMode;
    }

    set hideLayerMode(mode: HideLayerMode) {
        mode = HideLayerModeSchema.parse(mode);
        if (this.sceneController.hideLayerMode == mode) return;

        this.sceneController.hideLayerMode = mode;

        this.ship.redrawCells(this.getCellPlaneCoords(), this.sceneController.layerMask);
    }

    get layerMask() {
        return this.sceneController.layerMask;
    }

    get ship() {
        return this._ship;
    }

    set ship(ship: Ship) {
        this._ship = ship;

        this.sceneController.setSceneTarget(ship);
    }

    private *getCellPlaneCoords() {
        const axis = this.selectedPlaneAxis;
        const layer = this.selectedCellLayer;
        const size = this.sceneController.size;

        const rangeArgs = [
            [0, size[Components.x]],
            [0, size[Components.y]],
            [0, size[Components.z]]
        ];

        rangeArgs[axis] = [layer, layer + 1];

        yield* nestedRange(...(rangeArgs as NestedRangeArg[])).map( (vector: number[]) => makeCoord(vector as CellVectorType) );
    }

    private getMouseCurrent(event: MouseEvent) {
        const time = Date.now();
        const { width, height } = this.canvasSize;
        const x = NormalisedCoordSchema.parse(2 * event.offsetX / width - 1);
        const y = NormalisedCoordSchema.parse(-2 * event.offsetY / height + 1);
        return { x, y, time };
    }

    private initHandlers() {

        this.canvas.addEventListener("mousedown", this.onMouseDown);
        this.canvas.addEventListener("mousemove", this.onMouseMove);
        this.canvas.addEventListener("mouseup", this.onMouseUp);
        this.canvas.addEventListener("keydown", this.onKeyDown);
        this.canvas.addEventListener("keyup", this.onKeyUp);

        document.addEventListener("visibilitychange", this.clearEvents);
    }

    private clearEvents = () => {
        if (document.hidden) {
            const inputDeviceState = this._inputDeviceState;
            inputDeviceState.keyModifiers.clear();
            inputDeviceState.keys.clear();

            delete inputDeviceState.mousecurrent;
            delete inputDeviceState.mousedown;
        }
    }

    private onControlsChange = () => {
        this.onHover();
    }

    private onMouseDown = (event: MouseEvent) => {
        const mousecurrent = this.getMouseCurrent(event);
        this._inputDeviceState.mousedown = mousecurrent;
        this._inputDeviceState.mousecurrent = { ...mousecurrent };
        this._inputDeviceState.mousebuttons = MouseButtonsSchema.parse(event.buttons);

        if (event.buttons & MouseButtons.right) return;
    }

    private onMouseMove = (event: MouseEvent) => {
        this.lastMousemoveEvent = event;

        const mousecurrent = this.getMouseCurrent(event);
        this._inputDeviceState.mousecurrent = mousecurrent;

        if (this.isDragging) {
            if (!this._inputDeviceState.isDragging) this.onDragStart();
            else this.onDrag();
        } else {
            this.onHover();
        }
    }

    private onMouseUp = (event: MouseEvent) => {
        if (!this.isDragging) this.onClick();
        else this.onDragEnd();

        const inputDeviceState = this._inputDeviceState;
        inputDeviceState.mousebuttons = (this._inputDeviceState.mousebuttons || 0) & ~MouseButtonsSchema.parse(event.button);

        delete inputDeviceState.mousecurrent;
        delete inputDeviceState.mousedown;
    }

    private onClick = () => {
        const { mousedown } = this._inputDeviceState;
        if (!mousedown) return;

        const vector = this.sceneController.raytracePoint(mousedown);
        if (!vector) return;

        switch (this.sceneController.layerMode) {
            case LayerMode.voxel:
                const voxelDraws = { draws: [{ coord: makeCoord(vector), colour: this._currentColour }], mode: this.drawMode } as VoxelDraws;
                this.ship.drawVoxel(voxelDraws, this.layerMask);
                break;

            case LayerMode.cell:
                const hitboxDraws = { draws: [{ coord: makeCoord(vector) }], mode: this.drawMode } as HitboxDraws;
                this.ship.drawHitbox(hitboxDraws, this.layerMask);
                break;
        }
    }

    private onHover() {
        const { mousecurrent } = this._inputDeviceState;
        if (!mousecurrent) return;

        const vector = this.sceneController.raytracePoint(mousecurrent);
        if (!vector) return;

        this.sceneController.highlight(vector);
    }

    private onDragStart = () => {
        const { mousecurrent } = this._inputDeviceState;
        if (!mousecurrent) return;

        const voxelVector = this.sceneController.raytracePoint(mousecurrent);
        if (!voxelVector) return;

        this._inputDeviceState.isDragging = true;

        this.dragStartVector = voxelVector;

        // Do something with this
    }

    private onDrag = async () => {
        if (this.isRaytracing) return;

        this.isRaytracing = true;

        const { promise, resolve } = Promise.withResolvers();
        requestAnimationFrame(resolve);

        await promise;

        this.isRaytracing = false;

        const { mousecurrent } = this._inputDeviceState;
        if (!mousecurrent) return;

        const voxelVector = this.sceneController.raytracePoint(mousecurrent);
        if (!voxelVector) return;

        if (!this.dragStartVector) throw new Error("No dragStartVector set.");

        this.sceneController.highlight(this.dragStartVector, voxelVector);
    }

    private onDragEnd = () => {
        this._inputDeviceState.isDragging = false;

        const { mousecurrent } = this._inputDeviceState;
        if (!mousecurrent) return;

        const voxelVector = this.sceneController.raytracePoint(mousecurrent);
        
        
        
        this.dragStartVector = null;
    }

    private onKeyDown = (event: KeyboardEvent) => {
        const key = KeyTypeSchema.parse(event.key);
        const isKeyModifier = KeyModifiersSchema.safeParse(key).success;
        (isKeyModifier ? this._inputDeviceState.keyModifiers : this._inputDeviceState.keys).add(key);
        
    }

    private onKeyUp = (event: KeyboardEvent) => {
        const key = KeyTypeSchema.parse(event.key);
        const isKeyModifier = KeyModifiersSchema.safeParse(key).success;
        (isKeyModifier ? this._inputDeviceState.keyModifiers : this._inputDeviceState.keys).delete(key);
    }

    private update = () => {
        GeometryManager.update();

        this.sceneController.update();

        this.update();
    }

    private async createNewShip(size: CellVectorType) {
        this.sceneController.resizeScene(size);

        this.ship = new Ship(size);
    }
}


export default ShipBuilder;