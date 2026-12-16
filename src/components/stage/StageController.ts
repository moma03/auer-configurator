import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PerspectiveCamera,
  Scene as ThreeScene,
  Box3,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PartMesh } from '../../lib/geometry/kernel';
import type { Scene, SceneArea } from './types';

const CREASE = (30 * Math.PI) / 180;
const FOV = 35;
/** From the front left, steep enough to look over the front wall at the label tab. */
const DEFAULT_DIRECTION = new Vector3(-0.5, -1, 1.25).normalize();
/** The camera is refitted when the content grows or shrinks beyond this factor. */
const REFIT_RATIO = 1.25;

interface Cached {
  /** Centre of the mesh seen from above; the geometry is centred on it. */
  centre: [number, number];
  shaded: BufferGeometry;
  edges: BufferGeometry | null;
}

/**
 * Plain three.js behind a small interface: give it a scene description and a
 * container. Renders only when something changed. All GPU resources are
 * released in `dispose`, which React's double effects may call at any time.
 */
export class StageController {
  private readonly renderer: WebGLRenderer;
  private readonly three = new ThreeScene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 50_000);
  private readonly controls: OrbitControls;
  private readonly content = new Group();
  private readonly labelLayer = document.createElement('div');
  private readonly observer: ResizeObserver;
  private readonly cache = new Map<PartMesh, Cached>();
  private readonly disposables: { dispose(): void }[] = [];
  private labels: { element: HTMLElement; position: Vector3 }[] = [];
  private bounds = new Box3();
  private fitted: { key: string; radius: number } | null = null;
  private key = '';
  private needsFit = false;
  private width = 0;
  private height = 0;
  private frame = 0;
  private disposed = false;

  constructor(private readonly container: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    this.labelLayer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
    container.append(this.renderer.domElement, this.labelLayer);

    this.camera.up.set(0, 0, 1);
    this.three.add(this.camera, this.content);
    this.three.add(new HemisphereLight(0xffffff, 0x9a9da3, 1.5), new AmbientLight(0xffffff, 0.15));
    // The key light rides on the camera, so the part is never lit from behind.
    const key = new DirectionalLight(0xffffff, 1.9);
    key.position.set(-2, 1.5, 3);
    this.camera.add(key);
    this.camera.position.copy(DEFAULT_DIRECTION).multiplyScalar(300);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = false;
    this.controls.addEventListener('change', () => this.requestRender());

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    this.resize();
  }

  setScene(scene: Scene | null): void {
    if (this.disposed) return;
    this.clearContent();
    this.bounds.makeEmpty();
    this.key = scene?.key ?? '';
    if (scene) this.build(scene);

    const radius = this.radius();
    const ratio = this.fitted ? radius / this.fitted.radius : Infinity;
    if (scene && (this.fitted?.key !== scene.key || ratio > REFIT_RATIO || ratio < 1 / REFIT_RATIO)) {
      this.needsFit = true;
    }
    if (this.needsFit && this.hasSize()) this.fit();
    this.requestRender();
  }

  resetView(): void {
    if (this.disposed) return;
    this.camera.position.copy(this.controls.target).addScaledVector(DEFAULT_DIRECTION, 1);
    this.fit();
    this.requestRender();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.clearContent();
    this.cache.forEach((entry) => this.free(entry));
    this.cache.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.labelLayer.remove();
  }

  private hasSize = () => this.width > 0 && this.height > 0;

  private radius = () => (this.bounds.isEmpty() ? 0 : this.bounds.getSize(new Vector3()).length() / 2);

  private build(scene: Scene): void {
    const used = new Set<PartMesh>();
    const edgeDetail = scene.edges ?? false;

    for (const item of scene.items) {
      used.add(item.mesh);
      const cached = this.geometryFor(item.mesh, edgeDetail);
      const colour = new Color(item.colour);
      const material = new MeshStandardMaterial({
        color: colour,
        roughness: 0.85,
        metalness: 0,
        polygonOffset: edgeDetail,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      this.disposables.push(material);

      const object = new Group();
      object.add(new Mesh(cached.shaded, material));
      if (edgeDetail && cached.edges) {
        const line = new LineBasicMaterial({ color: colour.clone().multiplyScalar(0.45) });
        this.disposables.push(line);
        object.add(new LineSegments(cached.edges, line));
      }
      const [x, y, z] = item.position;
      const [cx, cy] = cached.centre;
      const pivot = item.turnedAbout;
      // Half a turn about the pivot takes the mesh centre c to 2 * pivot - c.
      object.position.set(x + (pivot ? 2 * pivot[0] - cx : cx), y + (pivot ? 2 * pivot[1] - cy : cy), z);
      if (pivot) object.rotation.z = Math.PI;
      this.content.add(object);

      this.bounds.expandByPoint(new Vector3(x + item.mesh.min[0], y + item.mesh.min[1], z + item.mesh.min[2]));
      this.bounds.expandByPoint(new Vector3(x + item.mesh.max[0], y + item.mesh.max[1], z + item.mesh.max[2]));
    }
    for (const [mesh, entry] of this.cache) {
      if (!used.has(mesh)) {
        this.free(entry);
        this.cache.delete(mesh);
      } else if (!edgeDetail && entry.edges) {
        entry.edges.dispose();
        entry.edges = null;
      }
    }

    for (const line of scene.lines ?? []) this.addLine(line.points, line.closed ?? false, line.colour);
    for (const area of scene.areas ?? []) this.addArea(area);
    if (scene.grid) this.addGrid(scene.grid.origin, scene.grid.pitch, scene.grid.colour);

    for (const label of scene.labels ?? []) {
      const element = document.createElement('div');
      element.className = 'stage-label';
      element.textContent = label.text;
      this.labelLayer.append(element);
      this.labels.push({ element, position: new Vector3(...label.position) });
    }
  }

  /** Creased, shaded geometry (and edge lines when wanted), built once per mesh. */
  private geometryFor(mesh: PartMesh, withEdges: boolean): Cached {
    let entry = this.cache.get(mesh);
    if (!entry) {
      const centre: [number, number] = [(mesh.min[0] + mesh.max[0]) / 2, (mesh.min[1] + mesh.max[1]) / 2];
      const positions = new Float32Array(mesh.positions);
      for (let i = 0; i < positions.length; i += 3) {
        positions[i] -= centre[0];
        positions[i + 1] -= centre[1];
      }
      const raw = new BufferGeometry();
      raw.setAttribute('position', new BufferAttribute(positions, 3));
      raw.setIndex(new BufferAttribute(mesh.indices, 1));
      entry = { centre, shaded: toCreasedNormals(raw, CREASE), edges: null };
      raw.dispose();
      this.cache.set(mesh, entry);
    }
    if (withEdges && !entry.edges) entry.edges = new EdgesGeometry(entry.shaded, 30);
    return entry;
  }

  private addLine(points: readonly (readonly number[])[], closed: boolean, colour: string): void {
    const vertices = points.map((p) => new Vector3(p[0], p[1], p[2]));
    if (closed && vertices.length > 0) vertices.push(vertices[0].clone());
    const coords: number[] = [];
    for (let i = 0; i + 1 < vertices.length; i++) coords.push(...vertices[i].toArray(), ...vertices[i + 1].toArray());
    this.addSegments(coords, colour);
    vertices.forEach((v) => this.bounds.expandByPoint(v));
  }

  private addArea({ from, to, z, colour }: SceneArea): void {
    const geometry = new PlaneGeometry(to[0] - from[0], to[1] - from[1]);
    const material = new MeshBasicMaterial({
      color: new Color(colour), transparent: true, opacity: 0.55, depthWrite: false, side: DoubleSide,
    });
    this.disposables.push(geometry, material);
    const plane = new Mesh(geometry, material);
    plane.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z);
    this.content.add(plane);
  }

  private addSegments(coords: number[], colour: string): void {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(coords), 3));
    const material = new LineBasicMaterial({ color: new Color(colour) });
    this.disposables.push(geometry, material);
    this.content.add(new LineSegments(geometry, material));
  }

  private addGrid(origin: [number, number], pitch: number, colour: string): void {
    if (this.bounds.isEmpty()) return;
    const pad = pitch;
    const x0 = origin[0] + Math.floor((this.bounds.min.x - pad - origin[0]) / pitch) * pitch;
    const x1 = origin[0] + Math.ceil((this.bounds.max.x + pad - origin[0]) / pitch) * pitch;
    const y0 = origin[1] + Math.floor((this.bounds.min.y - pad - origin[1]) / pitch) * pitch;
    const y1 = origin[1] + Math.ceil((this.bounds.max.y + pad - origin[1]) / pitch) * pitch;
    const z = this.bounds.min.z - 0.02;
    const coords: number[] = [];
    for (let x = x0; x <= x1 + 1e-6; x += pitch) coords.push(x, y0, z, x, y1, z);
    for (let y = y0; y <= y1 + 1e-6; y += pitch) coords.push(x0, y, z, x1, y, z);
    this.addSegments(coords, colour);
  }

  /** Removes what the last scene made; cached geometry stays for reuse. */
  private clearContent(): void {
    this.content.clear();
    for (const item of this.disposables) item.dispose();
    this.disposables.length = 0;
    for (const { element } of this.labels) element.remove();
    this.labels = [];
  }

  private free(entry: Cached): void {
    entry.shaded.dispose();
    entry.edges?.dispose();
  }

  private fit(): void {
    const radius = this.radius();
    if (radius === 0 || !this.hasSize()) return;
    const centre = this.bounds.getCenter(new Vector3());
    const direction = this.camera.position.clone().sub(this.controls.target);
    if (direction.lengthSq() < 1e-9) direction.copy(DEFAULT_DIRECTION);
    direction.normalize();

    const vertical = (FOV * Math.PI) / 360;
    const horizontal = Math.atan(Math.tan(vertical) * this.camera.aspect);
    const distance = (radius / Math.sin(Math.min(vertical, horizontal))) * 1.05;
    this.controls.target.copy(centre);
    this.camera.position.copy(centre).addScaledVector(direction, distance);
    this.controls.minDistance = radius * 0.3;
    this.controls.maxDistance = distance * 4;
    this.controls.update();
    this.fitted = { key: this.key, radius };
    this.needsFit = false;
  }

  private resize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    // A container laid out at zero size (first layout, hidden tab) is skipped;
    // the observer calls again once it has one.
    if (width === 0 || height === 0) return;
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (this.needsFit) this.fit();
    this.requestRender();
  }

  private requestRender(): void {
    if (this.disposed || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  }

  private render(): void {
    if (this.disposed || !this.hasSize()) return;
    this.renderer.render(this.three, this.camera);
    const point = new Vector3();
    for (const { element, position } of this.labels) {
      point.copy(position).project(this.camera);
      const visible = point.z < 1;
      element.style.visibility = visible ? 'visible' : 'hidden';
      element.style.transform = `translate(${((point.x + 1) / 2) * this.width}px, ${((1 - point.y) / 2) * this.height}px) translate(-50%, -50%)`;
    }
  }
}
