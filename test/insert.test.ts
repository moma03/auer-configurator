import { beforeAll, describe, expect, it } from 'vitest';
import Module from 'manifold-3d/manifold';
import { loadKernel, type Kernel, type Solid } from '../src/lib/geometry/kernel';
import { binSolid, footCentres } from '../src/lib/parts/bin';
import { gaugeSolid, INSERT_DEPTH, INSERT_LIMITS, insertSize, insertSolid, originalFor, type InsertParams } from '../src/lib/parts/insert';

let k: Kernel;
beforeAll(async () => {
  await loadKernel();
  const wasm = await Module();
  wasm.setup();
  k = wasm;
});

const params = (over: Partial<InsertParams> = {}): InsertParams => ({ unitsX: 2, labelWidth: 12, full: true, length: 40, ...over });
const CASES: [string, Partial<InsertParams>][] = [
  ['default', {}], ['smallest', { unitsX: 1, labelWidth: INSERT_LIMITS.labelWidth.min }], ['tallest label', { unitsX: 1, labelWidth: INSERT_LIMITS.labelWidth.max }],
  ['long', { unitsX: 6, labelWidth: 24 }], ['short', { full: false, length: 15 }],
];
const installed = (p: InsertParams): Solid =>
  insertSolid(k, p).rotate(0, 180, 0).translate(0, -26 + 2.898 + insertSize(p).depth / 2, 60.4 - INSERT_DEPTH);

describe.each(CASES)('glue-in tab: %s', (_, over) => {
  it('is one piece whose layers never overhang', () => {
    const solid = insertSolid(k, params(over));
    expect(solid.status()).toBe('NoError');
    expect(solid.decompose()).toHaveLength(1);
    expect(solid.boundingBox().min[2]).toBeCloseTo(0, 5);
    // Printed upside down, every layer lies within the one below.
    for (let z = 0.1; z < 15.9; z += 0.2) {
      expect(solid.slice(z + 0.2).subtract(solid.slice(z)).area()).toBeLessThan(0.01);
    }
  });

  it('fits the bought bin and clears the one stacked on it', () => {
    const p = params(over);
    const tab = installed(p);
    // Only the taper of the wall, 0.05 over its whole height, may touch.
    expect(tab.intersect(binSolid(k, originalFor(p))).volume()).toBeLessThan(insertSize(p).length * 16 * 0.05);
    const feet = footCentres(p.unitsX * 52, 52).map(([x, y]) => k.Manifold.cylinder(2.6, 3.45, 3.45, 32).translate(x, y, 56.4 - 2.6));
    expect(tab.intersect(k.Manifold.union(feet)).volume()).toBe(0);
  });
});

it('the gauge hooks over the rim and touches the tab without cutting into either', () => {
  const p = params();
  // From its side into place over the front wall: x across the wall, y up.
  const gauge = gaugeSolid(k).rotate(90, 0, 90).translate(-7.5, -26, 60.4);
  expect(gauge.intersect(binSolid(k, originalFor(p))).volume()).toBeLessThan(0.01);
  expect(gauge.intersect(installed(p)).volume()).toBeLessThan(0.01);
  // Pushed down by a hair, the inner leg stands on the tab.
  expect(gauge.translate(0, 0, -0.1).intersect(installed(p)).volume()).toBeGreaterThan(1);
});
