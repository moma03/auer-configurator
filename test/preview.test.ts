import { beforeAll, describe, expect, it } from 'vitest';
import { drawerScene, EXPLODE } from '../src/components/preview/scenes';
import type { Palette } from '../src/components/preview/palette';
import { planDrawer, type DrawerParams } from '../src/lib/drawer/plan';
import { buildTilePrint } from '../src/lib/drawer/stack';
import { loadKernel } from '../src/lib/geometry/kernel';

beforeAll(async () => { await loadKernel(); });

const palette: Palette = { accent: '#000', grid: '#000', outline: '#000', interface: '#000', tints: ['#000'] };
const drawer: DrawerParams = {
  width: 560, depth: 430, play: 1, halfCells: false, alignX: 'centre', alignY: 'centre', height: 3.6,
  bed: { width: 256, depth: 256 },
};

describe('drawer preview', () => {
  it('keeps turned tiles inside the drawer, frame on the wall side', () => {
    const result = planDrawer(drawer);
    if (!result.ok) throw new Error(result.reason);
    const { plan } = result;
    const meshes = plan.groups.map((group) => buildTilePrint(group, drawer.height, 1, { gap: 0.2, separation: 'gap' }).tiles);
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
    for (const [axis, size] of [plan.width, plan.depth].entries()) {
      expect(Math.min(...bounds.map((b) => b[axis][0]))).toBeCloseTo(0, 3);
      expect(Math.max(...bounds.map((b) => b[axis][1]))).toBeCloseTo(size, 3);
      for (const b of bounds) {
        expect(b[axis][0]).toBeGreaterThan(-1e-3);
        expect(b[axis][1]).toBeLessThan(size + 1e-3);
      }
    }
  });
});
