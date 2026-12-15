// Minimal ambient typings for the subset of three.js used by the cube game.
// The runtime library is bundled into dist/vendor/three.min.js (global `THREE`) by tools/build-vendor.mjs.
declare namespace THREE {
  class Vector2 {
    constructor(x?: number, y?: number);
    x: number; y: number;
    set(x: number, y: number): this;
  }
  class Vector3 {
    constructor(x?: number, y?: number, z?: number);
    x: number; y: number; z: number;
    set(x: number, y: number, z: number): this;
    copy(v: Vector3): this;
    clone(): Vector3;
    add(v: Vector3): this;
    sub(v: Vector3): this;
    multiplyScalar(s: number): this;
    dot(v: Vector3): number;
    cross(v: Vector3): this;
    normalize(): this;
    applyQuaternion(q: Quaternion): this;
    project(camera: Camera): this;
  }
  class Quaternion {
    constructor(x?: number, y?: number, z?: number, w?: number);
    x: number; y: number; z: number; w: number;
    set(x: number, y: number, z: number, w: number): this;
    copy(q: Quaternion): this;
    clone(): Quaternion;
    identity(): this;
    setFromAxisAngle(axis: Vector3, angle: number): this;
    multiply(q: Quaternion): this;
    premultiply(q: Quaternion): this;
  }
  class Matrix4 {
    identity(): this;
    makeRotationAxis(axis: Vector3, angle: number): this;
  }
  class Euler {
    x: number; y: number; z: number;
    set(x: number, y: number, z: number): this;
  }
  class Color {
    constructor(color?: number | string);
    set(color: number | string): this;
  }
  class Object3D {
    position: Vector3;
    rotation: Euler;
    quaternion: Quaternion;
    children: Object3D[];
    parent: Object3D | null;
    userData: Record<string, unknown>;
    visible: boolean;
    add(...objects: Object3D[]): this;
    remove(...objects: Object3D[]): this;
    lookAt(x: number, y: number, z: number): void;
    updateMatrixWorld(force?: boolean): void;
    localToWorld(v: Vector3): Vector3;
  }
  class Group extends Object3D {}
  class Scene extends Object3D {}
  class Camera extends Object3D {}
  class PerspectiveCamera extends Camera {
    constructor(fov: number, aspect: number, near: number, far: number);
    fov: number; aspect: number;
    updateProjectionMatrix(): void;
  }
  class Float32BufferAttribute {
    constructor(array: Iterable<number> | ArrayLike<number>, itemSize: number);
  }
  class BufferGeometry {
    setAttribute(name: string, attribute: Float32BufferAttribute): this;
    computeVertexNormals(): void;
    dispose(): void;
  }
  class BoxGeometry extends BufferGeometry { constructor(width: number, height: number, depth: number) }
  class RoundedBoxGeometry extends BoxGeometry {
    constructor(width: number, height: number, depth: number, segments: number, radius: number);
  }
  class Shape {
    moveTo(x: number, y: number): this;
    lineTo(x: number, y: number): this;
    quadraticCurveTo(cpX: number, cpY: number, x: number, y: number): this;
  }
  class ShapeGeometry extends BufferGeometry { constructor(shape: Shape, curveSegments?: number) }
  class Material { dispose(): void }
  class MeshStandardMaterial extends Material {
    constructor(params?: { color?: number | string; roughness?: number; metalness?: number });
    color: Color;
  }
  class Mesh extends Object3D {
    constructor(geometry: BufferGeometry, material: Material);
    geometry: BufferGeometry;
    material: Material;
  }
  class AmbientLight extends Object3D { constructor(color?: number, intensity?: number) }
  class DirectionalLight extends Object3D { constructor(color?: number, intensity?: number) }
  interface Intersection { object: Object3D; point: Vector3 }
  class Raycaster {
    setFromCamera(coords: Vector2, camera: Camera): void;
    intersectObjects(objects: Object3D[], recursive?: boolean): Intersection[];
  }
  class WebGLRenderer {
    constructor(params?: { canvas?: HTMLCanvasElement; antialias?: boolean; alpha?: boolean });
    setPixelRatio(ratio: number): void;
    setSize(width: number, height: number, updateStyle?: boolean): void;
    setClearColor(color: number, alpha?: number): void;
    render(scene: Scene, camera: Camera): void;
  }
}
