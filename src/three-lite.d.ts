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
    applyMatrix4(matrix: Matrix4): this;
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
    setFromEuler(euler: Euler): this;
    multiply(q: Quaternion): this;
    premultiply(q: Quaternion): this;
  }
  class Matrix4 {
    identity(): this;
    copy(m: Matrix4): this;
    compose(position: Vector3, quaternion: Quaternion, scale: Vector3): this;
    makeTranslation(x: number, y: number, z: number): this;
    makeRotationAxis(axis: Vector3, angle: number): this;
    makeRotationZ(theta: number): this;
    multiply(m: Matrix4): this;
  }
  class Euler {
    constructor(x?: number, y?: number, z?: number);
    x: number; y: number; z: number;
    set(x: number, y: number, z: number): this;
  }
  class Color {
    constructor(color?: number | string);
    set(color: number | string): this;
  }
  class Object3D {
    matrixWorld: Matrix4;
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
    fov: number; aspect: number; near: number; far: number;
    updateProjectionMatrix(): void;
  }
  class Float32BufferAttribute {
    count: number;
    constructor(array: Iterable<number> | ArrayLike<number>, itemSize: number);
  }
  class BufferGeometry {
    getAttribute(name: string): Float32BufferAttribute;
    setAttribute(name: string, attribute: Float32BufferAttribute): this;
    computeVertexNormals(): void;
    dispose(): void;
  }
  class BoxGeometry extends BufferGeometry { constructor(width: number, height: number, depth: number) }
  class PlaneGeometry extends BufferGeometry { constructor(width?: number, height?: number) }
  class RoundedBoxGeometry extends BoxGeometry {
    constructor(width: number, height: number, depth: number, segments: number, radius: number);
  }
  class Shape {
    moveTo(x: number, y: number): this;
    lineTo(x: number, y: number): this;
    quadraticCurveTo(cpX: number, cpY: number, x: number, y: number): this;
  }
  class ShapeGeometry extends BufferGeometry { constructor(shape: Shape, curveSegments?: number) }
  interface MaterialParams {
    color?: number | string;
    polygonOffset?: boolean;
    polygonOffsetFactor?: number;
    polygonOffsetUnits?: number;
  }
  class Material { dispose(): void }
  class MeshStandardMaterial extends Material {
    constructor(params?: MaterialParams & { roughness?: number; metalness?: number });
    color: Color;
  }
  class MeshLambertMaterial extends Material {
    constructor(params?: MaterialParams);
    color: Color;
  }
  class Mesh extends Object3D {
    constructor(geometry: BufferGeometry, material: Material);
    geometry: BufferGeometry;
    material: Material;
    frustumCulled: boolean;
  }
  interface InstancedBufferAttribute { needsUpdate: boolean }
  class InstancedMesh extends Mesh {
    constructor(geometry: BufferGeometry, material: Material, count: number);
    count: number;
    instanceMatrix: InstancedBufferAttribute;
    instanceColor: InstancedBufferAttribute | null;
    setMatrixAt(index: number, matrix: Matrix4): void;
    setColorAt(index: number, color: Color): void;
    computeBoundingSphere(): void;
    dispose(): void;
  }
  class BatchedMesh extends Mesh {
    constructor(instances: number, vertices: number, indices: number, material: Material);
    perObjectFrustumCulled: boolean;
    sortObjects: boolean;
    addGeometry(geometry: BufferGeometry): number;
    addInstance(geometryId: number): number;
    setMatrixAt(id: number, matrix: Matrix4): void;
    setColorAt(id: number, color: Color): void;
    dispose(): void;
  }
  class AmbientLight extends Object3D { constructor(color?: number, intensity?: number) }
  class DirectionalLight extends Object3D { constructor(color?: number, intensity?: number) }
  interface Intersection { object: Object3D; point: Vector3; instanceId?: number; batchId?: number }
  class Raycaster {
    ray: { origin: Vector3; direction: Vector3 };
    setFromCamera(coords: Vector2, camera: Camera): void;
    intersectObjects(objects: Object3D[], recursive?: boolean): Intersection[];
  }
  class WebGLRenderer {
    constructor(params?: { canvas?: HTMLCanvasElement; antialias?: boolean; alpha?: boolean });
    setDrawingBufferSize(width: number, height: number, pixelRatio: number): void;
    setClearColor(color: number, alpha?: number): void;
    render(scene: Scene, camera: Camera): void;
  }
}
