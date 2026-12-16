import { beforeAll, describe, expect, it } from 'vitest';
import Module, { type CrossSection } from 'manifold-3d/manifold';
import type { Kernel, Vec2 } from '../src/lib/geometry/kernel';
import { planDrawer, type DrawerParams, type DrawerPlan } from '../src/lib/drawer/plan';
import { SCREW, screwPositions, tileOrigin, tileOutline, tileSize } from '../src/lib/drawer/tile';
import { buildTilePrint, printsFor } from '../src/lib/drawer/stack';
import { loadKernel } from '../src/lib/geometry/kernel';

let k: Kernel;
beforeAll(async () => {
  await loadKernel();
  const wasm = await Module();
  wasm.setup();
  k = wasm;
});

const drawer = (over: Partial<DrawerParams> = {}): DrawerParams => ({
  width: 560, depth: 430, play: 1, halfCells: false, alignX: 'centre', alignY: 'centre', height: 3.6, screwMounts: false,
  bed: { width: 256, depth: 256 }, ...over,
});
function plan(over: Partial<DrawerParams> = {}): DrawerPlan {
  const result = planDrawer(drawer(over));
  if (!result.ok) throw new Error(result.reason);
  return result.plan;
}

/** All tiles where they end up in the drawer, turned ones turned. */
function assemble(p: DrawerPlan): CrossSection[] {
  return p.groups.flatMap((group) => {
    const [ox, oy] = tileOrigin(group.shape);
    const [w, d] = tileSize(group.shape);
    const outline = tileOutline(k, group.shape).translate(-ox, -oy);
    return group.placements.map((at) =>
      (at.rotated ? outline.rotate(180).translate(w, d) : outline).translate(at.x, at.y));
  });
}

/** Feet of every bin of `units` cells that could stand on the grid. */
function feet(p: DrawerPlan, units: number, radius: number): CrossSection {
  const step = units * 52;
  const at = (cells: number) => {
    const result: number[] = [];
    for (let c = 0; (c + units) <= cells; c += 0.5) result.push(c * 52 + 6.4, c * 52 + step - 6.4);
    return result;
  };
  const foot = k.CrossSection.circle(radius, 48);
  return k.CrossSection.union(at(p.cellsX).flatMap((x) =>
    at(p.cellsY).map((y) => foot.translate([x + p.margins.left, y + p.margins.front] as Vec2))));
}

const CASES: [string, Partial<DrawerParams>][] = [
  ['centred', {}],
  ['half cells', { halfCells: true, width: 500, depth: 450 }],
  ['pushed to a corner', { alignX: 'left', alignY: 'back', width: 700, depth: 300 }],
  ['small bed', { bed: { width: 180, depth: 180 } }],
  ['oblong bed', { bed: { width: 250, depth: 210 }, width: 480, depth: 520 }],
  ['one cell rows', { bed: { width: 120, depth: 120 }, width: 330, depth: 270 }],
  ['single tile', { width: 210, depth: 160 }],
];

describe.each(CASES)('drawer: %s', (_, over) => {
  it('tiles fill the drawer, fit the bed and stay in one piece', () => {
    const p = plan(over);
    const d = drawer(over);
    const bed = p.turnedOnBed ? [d.bed.depth, d.bed.width] : [d.bed.width, d.bed.depth];
    for (const g of p.groups) {
      const outline = tileOutline(k, g.shape);
      const b = outline.bounds();
      expect(outline.decompose()).toHaveLength(1);
      expect(b.max[0] - b.min[0]).toBeLessThanOrEqual(g.printWidth + 0.01);
      expect(b.max[1] - b.min[1]).toBeLessThanOrEqual(g.printDepth + 0.01);
      expect(g.printWidth).toBeLessThanOrEqual(bed[0] - 6);
      expect(g.printDepth).toBeLessThanOrEqual(bed[1] - 6);
    }
    const all = k.CrossSection.union(assemble(p)).bounds();
    expect([all.min[0], all.min[1]]).toEqual([expect.closeTo(0, 2), expect.closeTo(0, 2)]);
    expect([all.max[0], all.max[1]]).toEqual([expect.closeTo(d.width - 1, 1), expect.closeTo(d.depth - 1, 1)]);
  });

  it('neighbours interlock without touching', () => {
    const tiles = assemble(plan(over));
    const separate = tiles.reduce((sum, t) => sum + t.area(), 0);
    expect(k.CrossSection.union(tiles).area()).toBeCloseTo(separate, 1);
    // Grown by just under the smallest gap, they still must not touch.
    const grown = tiles.map((t) => t.offset(0.045, 'Miter'));
    expect(k.CrossSection.union(grown).decompose()).toHaveLength(tiles.length);
  });

  it('every full and half bin finds room for its feet', () => {
    const p = plan(over);
    const grid = k.CrossSection.union(assemble(p));
    for (const units of p.cellsX > 1 && p.cellsY > 1 ? [0.5, 1, 1.5] : [0.5, 1]) {
      expect(grid.intersect(feet(p, units, 3.45 + 0.27)).area()).toBeLessThan(1e-6);
    }
  });
});

it('uses opposite corners as one part', () => {
  const p = plan({ width: 560, depth: 430 });
  expect(p.columns * p.rows).toBe(6);
  expect(p.groups.length).toBeLessThanOrEqual(3);
});

it('reports drawers and beds that are too small', () => {
  expect(planDrawer(drawer({ width: 50 }))).toEqual({ ok: false, reason: 'drawer-too-small' });
  expect(planDrawer(drawer({ bed: { width: 50, depth: 50 } }))).toEqual({ ok: false, reason: 'bed-too-small' });
});

it('stacks with one gap between tiles', () => {
  const [group] = plan().groups;
  const print = buildTilePrint(group, { height: 3.6, screwMounts: false }, 3, { gap: 0.2, separation: 'interface' });
  expect(print.tiles.max[2]).toBeCloseTo(3 * 3.6 + 2 * 0.2, 4);
  expect(print.interface!.min[2]).toBeCloseTo(3.6, 4);
  expect(print.interface!.max[2]).toBeCloseTo(2 * 3.6 + 2 * 0.2, 4);
  expect(printsFor(7, { enabled: true, separation: 'gap', gap: 0.2, maxTiles: 3 })).toEqual([3, 3, 1]);
});

describe.each(CASES)('screw mounts: %s', (_, over) => {
  it('stand clear of feet, joints and the edge of the tile', () => {
    const p = plan(over);
    for (const { shape } of p.groups) {
      const outline = tileOutline(k, shape, true);
      expect(outline.decompose()).toHaveLength(1);
      expect(screwPositions(shape)).toHaveLength(4);
      // A whole ring of material around every screw head.
      for (const at of screwPositions(shape)) {
        const ring = k.CrossSection.circle(SCREW.padRadius - 0.1, 48).translate(at);
        expect(ring.subtract(outline).area()).toBeLessThan(1e-6);
      }
      const clearance = feet({ ...p, cellsX: shape.cellsX, cellsY: shape.cellsY, margins: { left: 0, right: 0, front: 0, back: 0 } }, 0.5, 3.72);
      expect(outline.intersect(clearance).area()).toBeLessThan(1e-6);
    }
  });
});

it('drills screw holes through single and stacked tiles', () => {
  const [group] = plan().groups;
  const single = { gap: 0.2, separation: 'gap' } as const;
  const volume = (count: number) => buildTilePrint(group, { height: 3.6, screwMounts: true }, count, single).tiles.volume;
  const solid = tileOutline(k, group.shape, true).area() * 3.6;
  const { holeRadius: r, headRadius: R, headDepth: h } = SCREW;
  const cone = (depth: number) => (Math.PI * depth * (R * R + R * r + r * r)) / 3 - Math.PI * r * r * depth;
  const hole = Math.PI * r * r * 3.6 + cone(h);
  expect(volume(1)).toBeCloseTo(solid - 4 * hole, -1);
  // Stacked tiles are countersunk from below too.
  expect(volume(2) / 2).toBeCloseTo(solid - 4 * (hole + cone(3.6 - h - 0.6)), -1);
});
