import { PITCH } from '../../lib/auer';
import type { DrawerParams, DrawerPlan } from '../../lib/drawer/plan';
import type { TilePrint } from '../../lib/drawer/stack';
import { tileOrigin } from '../../lib/drawer/tile';
import type { PartMesh } from '../../lib/geometry/kernel';
import type { Scene, SceneItem, SceneLabel } from '../stage/types';
import type { Palette } from './palette';

/** How far assembled tiles are pulled apart, per column and row, so the joints show. */
export const EXPLODE = 6;

/** A part standing on the grid, whose footprint is centred on the origin. */
export function centredScene(key: string, mesh: PartMesh, units: [number, number], palette: Palette): Scene {
  return {
    key,
    items: [{ mesh, colour: palette.accent, position: [0, 0, 0] }],
    grid: { origin: [(-units[0] * PITCH) / 2, (-units[1] * PITCH) / 2], pitch: PITCH, colour: palette.grid },
    edges: true,
  };
}

/** Every tile at its place in the drawer, one mesh per group, shared by its placements. */
export function drawerScene(plan: DrawerPlan, drawer: DrawerParams, meshes: PartMesh[], palette: Palette): Scene {
  const items: SceneItem[] = [];
  const labels: SceneLabel[] = [];
  plan.groups.forEach((group, index) => {
    const mesh = meshes[index];
    const colour = palette.tints[index % palette.tints.length];
    for (const at of group.placements) {
      const x = at.x + at.column * EXPLODE;
      const y = at.y + at.row * EXPLODE;
      // The tile's own middle: joints reach past its sides, so the mesh's middle is off it.
      const middle: [number, number] = [at.width / 2, at.depth / 2];
      items.push({ mesh, colour, position: [x, y, 0], turnedAbout: at.rotated ? middle : undefined });
      labels.push({ text: group.label, position: [x + middle[0], y + middle[1], mesh.max[2] + 1] });
    }
  });

  const [x0, y0] = [-drawer.play / 2, -drawer.play / 2];
  const [x1, y1] = [plan.width + drawer.play / 2, plan.depth + drawer.play / 2];
  return {
    key: 'drawer',
    items,
    labels,
    grid: { origin: [plan.margins.left, plan.margins.front], pitch: PITCH, colour: palette.grid },
    lines: [{ points: [[x0, y0, 0.05], [x1, y0, 0.05], [x1, y1, 0.05], [x0, y1, 0.05]], closed: true, colour: palette.outline }],
    edges: false,
  };
}

/** The largest stack of the first tile group, as it comes off the printer. */
export function printScene(print: TilePrint, plan: DrawerPlan, palette: Palette): Scene {
  const items: SceneItem[] = [{ mesh: print.tiles, colour: palette.tints[0], position: [0, 0, 0] }];
  if (print.interface) items.push({ mesh: print.interface, colour: palette.interface, position: [0, 0, 0] });
  const [ox, oy] = tileOrigin(plan.groups[0].shape);
  return {
    key: 'print',
    items,
    grid: { origin: [-ox, -oy], pitch: PITCH, colour: palette.grid },
    edges: true,
  };
}
