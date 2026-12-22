import { beforeAll, describe, expect, it } from 'vitest';
import Module, { type CrossSection } from 'manifold-3d/manifold';
import type { Kernel, Vec2 } from '../src/lib/geometry/kernel';
import { planDrawers, tileCount, type DrawerParams, type DrawerPlan, type DrawerSize, type GridPlan } from '../src/lib/drawer/plan';
import { SCREW, screwPositions, tileOrigin, tileOutline, tileSize } from '../src/lib/drawer/tile';
import { buildTilePrint, printsFor, printsOf } from '../src/lib/drawer/stack';
import { stripOutline } from '../src/lib/drawer/strip';
import { loadKernel } from '../src/lib/geometry/kernel';

let k: Kernel;
beforeAll(async () => {
  await loadKernel();
  const wasm = await Module();
  wasm.setup();
  k = wasm;
});

type Case = Partial<DrawerParams & DrawerSize>;
const drawer = ({ width = 560, depth = 430, count = 1, ...over }: Case = {}): DrawerParams => ({
  drawers: [{ width, depth, count }], play: 1, halfCells: false, looseEdge: false, alignX: 'centre', alignY: 'centre', height: 3.6, screwMounts: false,
  bed: { width: 256, depth: 256 }, ...over,
});
function planAll(over: Case = {}): GridPlan {
  const result = planDrawers(drawer(over));
  if (!result.ok) throw new Error(result.reason);
  return result.plan;
}
/** A single drawer together with its tiles. */
type Plan = DrawerPlan & Pick<GridPlan, 'groups'>;
const plan = (over: Case = {}): Plan => {
  const { drawers: [first], groups } = planAll(over);
  return { ...first, groups };
};

/** All tiles where they end up in the drawer, turned ones turned. */
function assemble(p: Pick<GridPlan, 'groups'>, index = 0): CrossSection[] {
  return p.groups.flatMap((group) => {
    const [ox, oy] = tileOrigin(group.shape);
    const [w, d] = tileSize(group.shape);
    const outline = tileOutline(k, group.shape).translate(-ox, -oy);
    return group.placements.filter((at) => at.drawer === index).map((at) =>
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

const CASES: [string, Case][] = [
  ['centred', {}],
  ['half cells', { halfCells: true, width: 500, depth: 450 }],
  ['pushed to a corner', { alignX: 'left', alignY: 'back', width: 700, depth: 300 }],
  ['small bed', { bed: { width: 180, depth: 180 } }],
  ['oblong bed', { bed: { width: 250, depth: 210 }, width: 480, depth: 520 }],
  ['one cell rows', { bed: { width: 120, depth: 120 }, width: 330, depth: 270 }],
  ['loose edge', { looseEdge: true, width: 470, depth: 445 }],
  ['single tile', { width: 210, depth: 160 }],
];

describe.each(CASES.filter(([, c]) => !c.looseEdge))('drawer: %s', (_, over) => {
  it('tiles fill the drawer, fit the bed and stay in one piece', () => {
    const p = plan(over);
    const d = drawer(over);
    for (const g of p.groups) {
      const bed = g.turnedOnBed ? [d.bed.depth, d.bed.width] : [d.bed.width, d.bed.depth];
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
    expect([all.max[0], all.max[1]]).toEqual([expect.closeTo(d.drawers[0].width - 1, 1), expect.closeTo(d.drawers[0].depth - 1, 1)]);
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
  expect(planDrawers(drawer({ width: 50 }))).toEqual({ ok: false, reason: 'drawer-too-small', drawer: 0 });
  expect(planDrawers(drawer({ bed: { width: 50, depth: 50 } }))).toEqual({ ok: false, reason: 'bed-too-small', drawer: 0 });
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

describe('several drawers', () => {
  const size = (width: number, depth: number, count = 1): DrawerSize => ({ width, depth, count });

  it('counts equal drawers without needing new tiles', () => {
    const one = planAll();
    const three = planAll({ drawers: [size(560, 430, 3)] });
    expect(three.groups.map((g) => g.shape)).toEqual(one.groups.map((g) => g.shape));
    expect(tileCount(three)).toBe(3 * tileCount(one));
    expect(planAll({ drawers: [size(560, 430), size(560, 430, 2)] }).groups).toHaveLength(one.groups.length);
  });

  it('shares tiles between sizes and still fills every drawer', () => {
    const drawers = [size(560, 430), size(400, 430), size(560, 300), size(820, 510)];
    const all = planAll({ drawers, looseEdge: true });
    const apart = drawers.map((d) => planAll({ drawers: [d], looseEdge: true }));
    // Never more tiles than each drawer on its own, and far fewer different ones.
    expect(tileCount(all)).toBe(apart.reduce((sum, p) => sum + tileCount(p), 0));
    expect(all.groups.length).toBeLessThan(apart.reduce((sum, p) => sum + p.groups.length, 0));
    expect(all.groups.length).toBeLessThan(planAll({ drawers }).groups.length * 0.6);
    drawers.forEach((d, i) => {
      const strips = all.strips.flatMap((group) => group.placements.filter((at) => at.drawer === i)
        .map((at) => stripOutline(k, group.shape).translate(at.x, at.y)));
      const pieces = [...assemble(all, i), ...strips];
      const union = k.CrossSection.union(pieces);
      const b = union.bounds();
      expect([...b.min, ...b.max]).toEqual([0, 0, d.width - 1, d.depth - 1].map((v) => expect.closeTo(v, 1)));
      expect(union.area()).toBeCloseTo(pieces.reduce((sum, piece) => sum + piece.area(), 0), 0);
    });
  });

  it('makes strips that fit the bed and hold together', () => {
    const all = planAll({ drawers: [size(560, 430), size(1234, 333)], looseEdge: true });
    expect(all.strips.length).toBeGreaterThan(0);
    for (const { shape } of all.strips) {
      expect(Math.max(shape.width, shape.depth)).toBeLessThanOrEqual(250);
      expect(stripOutline(k, shape).decompose()).toHaveLength(1);
    }
  });

  it('does not stack strips that would topple', () => {
    const stack = { enabled: true, separation: 'gap', gap: 0.2, maxTiles: 5 } as const;
    expect(printsOf({ shape: { width: 6, depth: 200 }, quantity: 3 }, stack)).toEqual([1, 1, 1]);
    expect(printsOf({ shape: { width: 20, depth: 200 }, quantity: 3 }, stack)).toEqual([3]);
  });

  it('names the drawer that does not work', () => {
    expect(planDrawers(drawer({ drawers: [size(560, 430), size(560, 50 + 1)] }))).toEqual({ ok: false, reason: 'drawer-too-small', drawer: 1 });
  });

  it('stays quick with many large drawers', () => {
    const drawers = Array.from({ length: 8 }, (_, i) => size(1900 - 37 * i, 1500 + 41 * i));
    for (const bed of [256, 700]) {
      const start = performance.now();
      planAll({ drawers, looseEdge: true, bed: { width: bed, depth: bed } });
      expect(performance.now() - start).toBeLessThan(400);
    }
  });

  it('stacks by supporting every tile completely', () => {
    const all = planAll({ drawers: [size(560, 430, 2), size(400, 430)], looseEdge: true });
    for (const group of all.groups) {
      const { tiles } = buildTilePrint(group, { height: 3.6, screwMounts: false }, 2, { gap: 0.2, separation: 'gap' });
      expect(tiles.volume).toBeCloseTo(2 * 3.6 * tileOutline(k, group.shape).area(), -1);
    }
  });
});
