import Module, { type CrossSection, type Manifold, type ManifoldToplevel } from 'manifold-3d/manifold';

/**
 * The boolean kernel (manifold-3d, WASM) and its memory.
 *
 * WASM objects are not garbage collected, and one part creates dozens of
 * intermediates. Rather than deleting each by hand, every instance a factory or
 * method returns is recorded, and `build` frees the lot once it has copied the
 * finished mesh out.
 */

export type Solid = Manifold;
export type Shape = CrossSection;
export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export interface Kernel {
  Manifold: ManifoldToplevel['Manifold'];
  CrossSection: ManifoldToplevel['CrossSection'];
  Mesh: ManifoldToplevel['Mesh'];
}

/** A finished part: plain arrays, safe to keep, post or export. */
export interface PartMesh {
  positions: Float32Array;
  indices: Uint32Array;
  /** Enclosed volume in mm³. */
  volume: number;
  min: Vec3;
  max: Vec3;
}

type Deletable = { delete(): void };
const live = new Set<Deletable>();
let kernel: Kernel | null = null;

/** Records an instance made with `new`, which the method hooks cannot see. */
export function track<T extends Deletable>(object: T): T {
  live.add(object);
  return object;
}

function record<T>(value: T, classes: readonly unknown[]): T {
  const keep = (v: unknown) => {
    if (classes.some((c) => v instanceof (c as new () => unknown))) live.add(v as Deletable);
  };
  if (Array.isArray(value)) value.forEach(keep);
  else keep(value);
  return value;
}

function recordResults(target: object, classes: readonly unknown[]) {
  const methods = target as Record<string, unknown>;
  for (const name of Object.getOwnPropertyNames(target)) {
    if (name === 'constructor' || name === 'delete') continue;
    const descriptor = Object.getOwnPropertyDescriptor(target, name);
    if (!descriptor?.writable || typeof descriptor.value !== 'function') continue;
    const original = descriptor.value as (...args: unknown[]) => unknown;
    methods[name] = function (this: unknown, ...args: unknown[]) {
      return record(original.apply(this, args), classes);
    };
  }
}

/** Loads the kernel once. `wasmUrl` is the bundled asset; Node finds its own. */
export async function loadKernel(wasmUrl?: string): Promise<void> {
  if (kernel) return;
  const wasm = await Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
  wasm.setup();
  const classes = [wasm.Manifold, wasm.CrossSection];
  for (const c of classes) {
    recordResults(c, classes);
    recordResults(c.prototype, classes);
  }
  kernel = wasm;
}

function toPartMesh(solid: Solid): PartMesh {
  const mesh = solid.getMesh();
  const box = solid.boundingBox();
  // getMesh can carry extra vertex properties; the position is the first three.
  const stride = mesh.numProp;
  const count = mesh.vertProperties.length / stride;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions.set(mesh.vertProperties.subarray(i * stride, i * stride + 3), i * 3);
  }
  return {
    positions,
    indices: new Uint32Array(mesh.triVerts),
    volume: solid.volume(),
    min: [...box.min] as Vec3,
    max: [...box.max] as Vec3,
  };
}

/** Runs `make`, copies the result out of WASM and frees everything it created. */
export function build(make: (k: Kernel) => Solid): PartMesh {
  if (!kernel) throw new Error('loadKernel() has not finished');
  try {
    return toPartMesh(make(kernel));
  } finally {
    live.forEach((object) => object.delete());
    live.clear();
  }
}
