import { beforeAll, describe, expect, it } from 'vitest';
import { loadKernel, type PartMesh } from '../src/lib/geometry/kernel';
import { buildBin, labelWidthRange, type BinParams } from '../src/lib/parts/bin';
import { buildFeet } from '../src/lib/parts/foot';
import { buildHandle } from '../src/lib/parts/handle';

beforeAll(() => loadKernel());

const bin = (over: Partial<BinParams> = {}): BinParams => ({
  unitsX: 1, unitsY: 1, height: 60.4, footHoles: true,
  tab: { enabled: false, labelWidth: 12, span: 'full', length: 40 },
  ...over,
});
const tab = (over: Partial<BinParams['tab']> = {}): BinParams['tab'] =>
  ({ enabled: true, labelWidth: 12, span: 'full', length: 40, ...over });

/** Every edge must be shared by exactly two triangles, in opposite directions. */
function openEdges(mesh: PartMesh): number {
  const edges = new Map<string, number>();
  for (let i = 0; i < mesh.indices.length; i += 3) {
    for (let e = 0; e < 3; e++) {
      const a = mesh.indices[i + e];
      const b = mesh.indices[i + ((e + 1) % 3)];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
    }
  }
  return [...edges.values()].filter((sum) => sum !== 0).length;
}
const size = (m: PartMesh) => m.max.map((v, i) => v - m.min[i]);

describe('label tab', () => {
  it('holds tall labels, as far as the bin is deep enough', () => {
    expect(labelWidthRange({ unitsX: 1, unitsY: 2, height: 60.4 })?.max).toBe(60);
    const short = labelWidthRange({ unitsX: 1, unitsY: 1, height: 60.4 })!;
    expect(short.max).toBeLessThan(45);
    const solid = (labelWidth: number) => buildBin(bin({ unitsY: 2, tab: tab({ labelWidth }) }));
    expect(solid(37.5).volume).toBeGreaterThan(solid(24).volume);
    expect(openEdges(solid(60))).toBe(0);
  });
  it('has no underside flatter than prints without supports', () => {
    const { positions: p, indices } = buildBin(bin({ unitsY: 2, tab: tab({ labelWidth: 30 }) }));
    const slopes: number[] = [];
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((n) => [0, 1, 2].map((axis) => p[3 * indices[i + n] + axis]));
      const u = b.map((v, n) => v - a[n]);
      const w = c.map((v, n) => v - a[n]);
      const normal = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const area = Math.hypot(...normal);
      const low = Math.min(a[2], b[2], c[2]);
      if (area > 0.01 && low > 10 && normal[2] < 0) slopes.push((Math.asin(-normal[2] / area) * 180) / Math.PI);
    }
    expect(Math.max(...slopes)).toBeCloseTo(55, 1);
  });
});

describe('bin', () => {
  // Volumes of the reference models, less their engraved logo (docs/dimensions.md).
  it.each([[1, 1, 19854.3], [2, 2, 51330.8], [3, 2, 69501.1]])('%i×%i matches the reference', (x, y, volume) => {
    const mesh = buildBin(bin({ unitsX: x, unitsY: y }));
    expect(size(mesh)).toEqual([x * 52, y * 52, expect.closeTo(60.4, 3)]);
    expect(Math.abs(mesh.volume / volume - 1)).toBeLessThan(0.005);
    expect(openEdges(mesh)).toBe(0);
  });

  it('stays inside its cell with any tab', () => {
    for (const span of ['full', 'left', 'centre', 'right'] as const) {
      for (const [x, y, height] of [[0.5, 0.5, 60.4], [1, 1, 18], [1.5, 1, 32.2], [4, 4, 60.4]]) {
        const plain = buildBin(bin({ unitsX: x, unitsY: y, height }));
        const tabbed = buildBin(bin({ unitsX: x, unitsY: y, height, tab: tab({ span, length: 20 }) }));
        expect(size(tabbed).map((v) => +v.toFixed(3))).toEqual(size(plain).map((v) => +v.toFixed(3)));
        expect(openEdges(tabbed)).toBe(0);
        if (labelWidthRange({ unitsX: x, unitsY: y, height })) expect(tabbed.volume).toBeGreaterThan(plain.volume);
      }
    }
  });
});

it('feet match the reference foot', () => {
  const feet = buildFeet(1);
  expect(size(feet)[2]).toBeCloseTo(3.8, 3);
  expect(Math.abs(feet.volume / 4 / 83.3 - 1)).toBeLessThan(0.02);
  expect(openEdges(feet)).toBe(0);
});

it.each([1, 2, 3])('handle %i units wide stays inside its cells', (unitsX) => {
  const mesh = buildHandle({ unitsX, height: 58, gripDepth: 14, footHoles: true });
  expect(size(mesh)[0]).toBeCloseTo(unitsX * 52 - 3.1, 2);
  expect(size(mesh)[1]).toBeCloseTo(48.9, 2);
  expect(size(mesh)[2]).toBeCloseTo(58, 2);
  // Base slab plus a grip of roughly cross-section × path length.
  const base = 4 * 48.9 * (unitsX * 52 - 3.1);
  const grip = 8 * 14 * (2 * 50 + (unitsX * 52 - 20));
  expect(mesh.volume).toBeGreaterThan(base + 0.7 * grip);
  expect(mesh.volume).toBeLessThan(base + 1.1 * grip);
  expect(openEdges(mesh)).toBe(0);
});
