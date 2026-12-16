import { PITCH } from '../../lib/auer';
import type { DrawerParams, DrawerPlan, Placement } from '../../lib/drawer/plan';
import type { TilePrint } from '../../lib/drawer/stack';
import { tileOrigin } from '../../lib/drawer/tile';
import type { PartMesh } from '../../lib/geometry/kernel';
import type { Scene, SceneArea, SceneItem, SceneLabel } from '../stage/types';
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

type Rect = Pick<SceneArea, 'from' | 'to'>;

/** The strips of a tile beyond the last cell, in drawer coordinates: too narrow for any bin. */
export function lostStrips(plan: DrawerPlan, at: Placement): Rect[] {
  const { left, right, front, back } = plan.margins;
  const [x0, x1, y0, y1] = [at.x, at.x + at.width, at.y, at.y + at.depth];
  const inner0 = at.column === 0 ? x0 + left : x0;
  const inner1 = at.column === plan.columns - 1 ? x1 - right : x1;
  const strips: Rect[] = [
    { from: [x0, y0], to: [inner0, y1] },
    { from: [inner1, y0], to: [x1, y1] },
    { from: [inner0, y0], to: [inner1, at.row === 0 ? y0 + front : y0] },
    { from: [inner0, at.row === plan.rows - 1 ? y1 - back : y1], to: [inner1, y1] },
  ];
  return strips.filter(({ from, to }) => to[0] - from[0] > 0.01 && to[1] - from[1] > 0.01);
}

/** Every tile at its place in the drawer, one mesh per group, shared by its placements. */
export function drawerScene(plan: DrawerPlan, drawer: DrawerParams, meshes: PartMesh[], palette: Palette): Scene {
  const items: SceneItem[] = [];
  const labels: SceneLabel[] = [];
  const areas: SceneArea[] = [];
  plan.groups.forEach((group, index) => {
    const mesh = meshes[index];
    const colour = palette.tints[index % palette.tints.length];
    for (const at of group.placements) {
      const x = at.x + at.column * EXPLODE;
      const y = at.y + at.row * EXPLODE;
      // The tile's own middle: joints reach past its sides, so the mesh's middle is off it.
      const middle: [number, number] = [at.width / 2, at.depth / 2];
      items.push({ mesh, colour, position: [x, y, 0], turnedAbout: at.rotated ? middle : undefined });
      for (const { from, to } of lostStrips(plan, at)) {
        const shift = ([px, py]: [number, number]): [number, number] => [px + x - at.x, py + y - at.y];
        areas.push({ from: shift(from), to: shift(to), z: mesh.max[2] + 0.2, colour: palette.lost });
      }
      labels.push({ text: group.label, position: [x + middle[0], y + middle[1], mesh.max[2] + 1] });
    }
  });

  const [x0, y0] = [-drawer.play / 2, -drawer.play / 2];
  const [x1, y1] = [plan.width + drawer.play / 2, plan.depth + drawer.play / 2];
  return {
    key: 'drawer',
    items,
    labels,
    areas,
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
