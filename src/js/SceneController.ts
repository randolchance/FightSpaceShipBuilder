
import z from 'zod';

import {
    Scene,
    PerspectiveCamera,
    OrthographicCamera,
    Color,
    WebGLRenderer,
    Vector3,
    Raycaster,
    MathUtils,
    Vector2,
    Timer,
    Group,
    Plane,
    AmbientLight,
    Mesh,
    BoxGeometry,
    MeshStandardMaterial,
} from 'three';

import {
    OrbitControls,
} from 'three/examples/jsm/Addons.js';

import { type WebGLRendererParameters } from 'three';
import { CellVectorSchema, type CellVectorType } from './types/CellVectorType.js';
import Zip from './utils/Zip.js';
import { MousePointSchema, type MousePointType } from './types/MousePoint.js';
import Grid, { PlaneDimensionsSchema } from './Grid.js';
import Hex from './types/HexType.js';
import { axes, Components, ComponentsSchema } from './types/Components.js';
import SelectionCube from './SelectionCube.js';
import { LayerMode, LayerModeSchema } from './types/LayerMode.js';
import { vectorsAreEqual } from './utils/compareVectors.js';
import type { LayerMaskType } from './types/LayerMaskType.js';
import range from './utils/Range.js';
import { HideLayerMode, HideLayerModeSchema } from './types/HideLayerMode.js';
import type { VoxelObject } from './types/VoxelObject.js';
import type { UUID } from './types/UUID.js';


enum CameraMode {
    perspective,
    orthographic,
}


class SceneController {

    private readonly perspectiveCamera: PerspectiveCamera
    private readonly orthographicCamera: OrthographicCamera;
    private readonly drawingPlane: Plane = new Plane();
    private cameraPosition: Vector3;
    private cameraGroup = new Group();
    private readonly light: AmbientLight;

    private layerGrid: (Grid | null)[] = new Array(3).fill(null);
    private selectionCube: SelectionCube | null = null;

    private _size: CellVectorType;
    private _cellSize: CellVectorType;
    private _sizeInVoxels: CellVectorType;

    private _sceneTarget: UUID | null = null;

    private _selectedPlaneAxis = Components.z;
    private _selectedLayer = 0;
    private _selectedVoxelLayer = 0;
    private _selectedCellLayer = 0;
    private _layerMode = LayerMode.voxel;
    private _hideLayerMode = HideLayerMode.none;
    private _cameraMode: CameraMode = CameraMode.perspective;

    private _lastTargetVector: CellVectorType | null = null;

    private _paused = true;

    public renderer: WebGLRenderer;
    public scene: Scene;
    public canvas: HTMLCanvasElement;
    public timer: Timer;

    public camera: PerspectiveCamera | OrthographicCamera;
    public controls: OrbitControls;

    constructor(canvas: HTMLCanvasElement, _size: CellVectorType, _cellSize: CellVectorType) {

        this.canvas = canvas;

        this._size = CellVectorSchema.parse(_size);
        this._cellSize = CellVectorSchema.parse(_cellSize);
        this._sizeInVoxels = [...Zip.number(Zip.ops.multiply, _size, _cellSize)] as CellVectorType;

        this.scene = new Scene();
        this.scene.background = new Color().setRGB(0,0,0);

        const rendererParameters: WebGLRendererParameters = { canvas }
        const renderer = new WebGLRenderer(rendererParameters);
        renderer.setPixelRatio( window.devicePixelRatio );
        renderer.setSize( window.innerWidth, window.innerHeight );
        this.renderer = renderer;

        document.body.appendChild( canvas );

        this.cameraPosition = this.cameraGroup.position;
        this.cameraPosition.copy(new Vector3( 20, 20, 20 ));

        const perspectiveCamera = new PerspectiveCamera( 60, canvas.width / canvas.height, 1, 1000 );
        this.perspectiveCamera = perspectiveCamera;
        this.perspectiveCamera.up = new Vector3(0,0,1);

        const orthographicCamera = new OrthographicCamera();
        this.orthographicCamera = orthographicCamera;
        this.orthographicCamera.up = new Vector3(0,0,1);

        this.camera = perspectiveCamera;

        this.light = new AmbientLight(new Color(0xffffff), 3);

        this.scene.add(this.light);

        this.controls = new OrbitControls( this.camera, renderer.domElement );

        const timer = new Timer();
        timer.connect(document);
        this.timer = timer;

        this.initSceneObjects();

        this.hideLayerMode = HideLayerMode.none;

        this.paused = false;

        console.log(this.scene);
    }

    get paused() {
        return this._paused;
    }

    set paused(pause: boolean) {
        this._paused = Boolean(pause);
        const animationFn = !pause ? this.animate.bind(this) : null;
        this.renderer.setAnimationLoop( animationFn );
    }

    get cameraMode() {
        return this._cameraMode;
    }

    set cameraMode( mode: CameraMode ) {
        switch(mode) {
            case CameraMode.orthographic:
                this.camera = this.orthographicCamera;
                break;

            case CameraMode.perspective:
                this.camera = this.perspectiveCamera;
                break;

            default:
                throw new Error("Unknown camera mode.");

        }
        
        this._cameraMode = mode;
    }

    get size() {
        return this._size;
    }

    get cellSize() {
        return this._cellSize;
    }

    get sizeInVoxels() {
        return this._sizeInVoxels;
    }

    get selectedLayer() {
        return this._selectedLayer;
    }

    get selectedVoxelLayer() {
        return this._selectedVoxelLayer;
    }

    get selectedCellLayer() {
        return this._selectedCellLayer;
    }

    get selectedPlaneAxis() {
        return this._selectedPlaneAxis;
    }

    set selectedPlaneAxis(axis: Components) {
        this._selectedPlaneAxis = ComponentsSchema.parse(axis);

        this.updateSceneObjects();
    }

    get currentGrid() {
        return this.layerGrid.at(this._selectedLayer);
    }

    get layerMode() {
        return this._layerMode;
    }

    set layerMode(mode: LayerMode) {
        this._layerMode = LayerModeSchema.parse(mode);

        this._lastTargetVector = null;

        this.currentGrid!.hideMinor = mode === LayerMode.cell;

        this.updateSceneObjects();
    }

    get hideLayerMode() {
        return this._hideLayerMode;
    }

    set hideLayerMode(mode: HideLayerMode) {
        this._hideLayerMode = HideLayerModeSchema.parse(mode);
    }

    get layerMask(): LayerMaskType {
        const selectedLayer = this.selectedLayer;
        const mode = this.hideLayerMode;
        const axis = this.selectedPlaneAxis;

        const hide = (index: number): boolean => {
            return index < selectedLayer ? Boolean(mode & HideLayerMode.below)
                : index > selectedLayer ? Boolean(mode & HideLayerMode.above)
                : false;
        };

        let mask = 0;
        for (const i of range(this.cellSize.at(axis)!)) mask |= hide(i) ? 2**i : 0;

        const layerMask = new Uint32Array(3);
        layerMask.set([mask], axis);

        return layerMask;
    }

    get sceneTarget() {
        return this._sceneTarget;
    }

    private initSceneObjects() {
        this.initDrawingPlane();
        this.initSelectionCube();
        this.initGrid();
        this.initCamera();
    }

    private teardownSceneObjects() {
    }

    private initDrawingPlane() {
        this.updateDrawingPlane();
    }

    private initSelectionCube() {
        if (this.selectionCube === null) {
            const selectionCube = new SelectionCube(this.cellSize);
            this.selectionCube = selectionCube;

            this.scene.add(selectionCube);
        }
        else this.selectionCube.cellSize = this.cellSize;
    }

    private initGrid() {
        for (const axis of axes()) {
            const dimensions = [...this._sizeInVoxels];
            const majorDimensions = [...this._size];
            majorDimensions[this._selectedPlaneAxis] = dimensions[this._selectedPlaneAxis] = 0;

            let grid = this.layerGrid[axis];
            if (grid) {
                grid.dimensions = PlaneDimensionsSchema.parse(dimensions);
                grid.majorDimensions = PlaneDimensionsSchema.parse(majorDimensions);
            } else {
                grid = this.layerGrid[axis] = new Grid(
                    PlaneDimensionsSchema.parse(dimensions),
                    PlaneDimensionsSchema.parse(majorDimensions),
                    new Hex("#887b39"),
                    new Hex("#353529")
                );

                this.scene.add(grid);
            }
        }
        this.updateGrid();
    }

    private initCamera() {
        this.updateCamera();
    }

    private updateSceneObjects() {
        this.updateDrawingPlane();
        this.updateSelectionCube();
        this.updateGrid();
        this.updateCamera();
    }

    private updateDrawingPlane() {
        const isLayerModeCell = this._layerMode === LayerMode.cell;
        const drawingPlaneNormal = new Vector3().setComponent(this._selectedPlaneAxis, 1);
        const offset = isLayerModeCell ? (this._selectedCellLayer + 0.5) * this._cellSize[this._selectedPlaneAxis] : this._selectedVoxelLayer + 0.5;

        this.drawingPlane.setFromNormalAndCoplanarPoint(
            drawingPlaneNormal,
            new Vector3().setComponent(this._selectedPlaneAxis, offset)
        );

    }

    private updateSelectionCube() {
        if (this.selectionCube!.layerMode == this._layerMode) return;

        this.selectionCube!.layerMode = this._layerMode;
    }

    private updateGrid() {
        const isLayerModeCell = this._layerMode === LayerMode.cell;
        for (const axis of axes()) {
            const grid = this.layerGrid[axis]!;

            const isCurrentAxis = axis == this._selectedPlaneAxis;

            grid.visible = isCurrentAxis;

            const position = [0,0,0];
            if (isCurrentAxis)
                position[axis] = isLayerModeCell
                    ? (this._selectedCellLayer + 0.5) * this._cellSize[axis]
                    : this._selectedVoxelLayer + 0.5;
            grid.position.copy(new Vector3(...position));
        }
    }

    private updateCamera() {

        this.cameraPosition.sub(this.controls.target);

        const target = this._sizeInVoxels.map( component => component/2 + 0.5 );
        target[this.selectedPlaneAxis] = this.selectedVoxelLayer + 0.5;

        this.controls.target = new Vector3(...target);

        this.cameraPosition.add(this.controls.target);

        this.controls.update();
    }

    isInCellLayerMode() {
        return this._layerMode === LayerMode.cell;
    }

    isInVoxelLayerMode() {
        return this._layerMode === LayerMode.voxel;
    }

    isInBounds(vector: CellVectorType) {
        const bounds = this.isInVoxelLayerMode() ? this.sizeInVoxels : this.size;

        const { lt, gteq } = Zip.ops;
        const upperBoundCompare = Zip.compare(lt, vector, bounds);
        const lowerBoundCompare = Zip.compare(gteq, vector, [0,0,0]);
        return [...upperBoundCompare, ...lowerBoundCompare].every(Boolean);
    }

    toggleLayerMode() {
        this._layerMode = this._layerMode === LayerMode.cell ? LayerMode.voxel : LayerMode.cell;

        this.updateDrawingPlane();
    }

    resizeScene(size: CellVectorType) {
        if (vectorsAreEqual(size, this.size)) return;

        this.teardownSceneObjects();
        
        this._size = size;
        this._sizeInVoxels = [...Zip.number(Zip.ops.multiply, size, this._cellSize)] as CellVectorType;

        this.initSceneObjects();
    }

    changeVoxelLayer(relativeLayer: number) {
        const maxDimension = this._sizeInVoxels[this._selectedPlaneAxis];
        const cellDimension = this.cellSize[this._selectedPlaneAxis];
        const layer = this._selectedVoxelLayer + z.number().int().parse(relativeLayer);
        this._selectedLayer = MathUtils.euclideanModulo(layer, cellDimension);
        this._selectedVoxelLayer = MathUtils.euclideanModulo(layer, maxDimension);
        this._selectedCellLayer = Math.floor(this._selectedVoxelLayer / cellDimension);

        this.updateSceneObjects();
    }

    changeCellLayer(relativeLayer: number) {
        const maxDimension = this.size[this._selectedPlaneAxis];
        const cellDimension = this.cellSize[this._selectedPlaneAxis];
        const layer = (this._selectedCellLayer + z.number().int().parse(relativeLayer));
        // _selectedLayer does not change
        this._selectedCellLayer = MathUtils.euclideanModulo(layer, maxDimension);
        this._selectedVoxelLayer += MathUtils.euclideanModulo(layer * cellDimension, this._sizeInVoxels[this._selectedPlaneAxis]);

        this.updateSceneObjects();
    }

    raytracePoint(point: MousePointType): CellVectorType | null {
        const {x,y} = MousePointSchema.parse(point);

        const raycaster = new Raycaster();
        raycaster.setFromCamera(new Vector2(x,y), this.camera);

        const target = new Vector3();
        raycaster.ray.intersectPlane(this.drawingPlane, target);
        target.floor();

        if (this.isInCellLayerMode())
            target.divide(new Vector3(...this.cellSize)).floor();

        const targetVector = target.toArray();
        
        const isInBounds = this.isInBounds(targetVector);
        if (!isInBounds) return null;

        this._lastTargetVector = CellVectorSchema.parse(targetVector);

        return this._lastTargetVector;
    }

    highlight(startVector: CellVectorType, endVector?: CellVectorType) {
        if (endVector === undefined || vectorsAreEqual(startVector, endVector)) {
            this.selectionCube!.draw(startVector);

            return;
        }

        this.selectionCube!.draw(startVector, endVector);
    }

    removeCurrentSceneTarget() {
        const target = this.scene.getObjectByProperty("uuid", this.sceneTarget);
        if (target === undefined) return;

        this.scene.remove(target);
    }

    setSceneTarget(voxelObject: VoxelObject) {
        this.removeCurrentSceneTarget();

        this._sceneTarget = voxelObject.uuid;

        this.resizeScene(voxelObject.size);

        this.scene.add(voxelObject.object);
    }

    animate() {

        this.timer.update();
        
        // this.controls.update();

        this.render();

    }

    render() {

        this.renderer.render( this.scene, this.camera );

    }

    windowResize( width: number, height: number ) {

        if (this.camera instanceof PerspectiveCamera) this.camera.aspect = window.innerWidth / window.innerHeight;

        this.camera.updateProjectionMatrix();

        this.renderer.setSize( width, height );

    }
}


export default SceneController;