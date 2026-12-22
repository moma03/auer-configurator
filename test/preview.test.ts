import { beforeAll, describe, expect, it } from 'vitest';
import { drawerScene, EXPLODE, lostStrips } from '../src/components/preview/scenes';
import type { Palette } from '../src/components/preview/palette';
import { planDrawers, type DrawerParams } from '../src/lib/drawer/plan';
import { buildTilePrint } from '../src/lib/drawer/stack';
import { loadKernel } from '../src/lib/geometry/kernel';

beforeAll(async () => { await loadKernel(); });

const palette: Palette = { accent: '#000', grid: '#000', outline: '#000', interface: '#000', lost: '#000', tints: ['#000'] };
const drawer: DrawerParams = {
  drawers: [{ width: 560, depth: 430, count: 1 }], play: 1, halfCells: false, looseEdge: false, alignX: 'centre', alignY: 'centre', height: 3.6, screwMounts: false,
  bed: { width: 256, depth: 256 },
};

describe('drawer preview', () => {
  it('keeps turned tiles inside the drawer, frame on the wall side', () => {
    const result = planDrawers(drawer);
    if (!result.ok) throw new Error(result.reason);
    const { plan } = result;
    const meshes = plan.groups.map((group) => buildTilePrint(group, drawer, 1, { gap: 0.2, separation: 'gap' }).tiles);
    const scene = drawerScene(plan, drawer, meshes, palette);
    expect(scene.items.some((item) => item.turnedAbout)).toBe(true);

    const placements = plan.groups.flatMap((group) => group.placements);
    const bounds = scene.items.map((item, i) => {
      const { min, max } = item.mesh;
      const pivot = item.turnedAbout;
      const at = placements[i];
      const offset = [item.position[0] - at.column * EXPLODE, item.position[1] - at.row * EXPLODE];
      return [0, 1].map((axis) => [
        offset[axis] + (pivot ? 2 * pivot[axis] - max[axis] : min[axis]),
        offset[axis] + (pivot ? 2 * pivot[axis] - min[axis] : max[axis]),
      ]);
    });
    for (const [axis, size] of [plan.drawers[0].width, plan.drawers[0].depth].entries()) {
      expect(Math.min(...bounds.map((b) => b[axis][0]))).toBeCloseTo(0, 3);
      expect(Math.max(...bounds.map((b) => b[axis][1]))).toBeCloseTo(size, 3);
      for (const b of bounds) {
        expect(b[axis][0]).toBeGreaterThan(-1e-3);
        expect(b[axis][1]).toBeLessThan(size + 1e-3);
      }
    }
  });

  it('marks exactly the space beside the cells as lost', () => {
    for (const over of [{}, { halfCells: true }, { alignX: 'left' }, { drawers: [{ width: 521, depth: 417, count: 1 }, { width: 300, depth: 610, count: 2 }] }] as Partial<DrawerParams>[]) {
      const result = planDrawers({ ...drawer, ...over });
      if (!result.ok) throw new Error(result.reason);
      const { plan } = result;
      const area = plan.groups.flatMap((group) => group.placements)
        .flatMap((at) => lostStrips(plan.drawers[at.drawer], at))
        .reduce((sum, { from, to }) => sum + (to[0] - from[0]) * (to[1] - from[1]), 0);
      expect(area).toBeCloseTo(plan.drawers.reduce((sum, d) => sum + d.width * d.depth - d.cellsX * d.cellsY * 52 * 52, 0), 1);
    }
  });
});
