import { PITCH } from '../../lib/auer';
import { isStrip, mostPrinted, piecesOf, type DrawerParams, type DrawerPlan, type GridPlan, type Placement } from '../../lib/drawer/plan';
import type { TilePrint } from '../../lib/drawer/stack';
import { tileOrigin } from '../../lib/drawer/tile';
import type { InsertMeshes } from '../../hooks/useParts';
import type { PartMesh } from '../../lib/geometry/kernel';
import type { Scene, SceneArea, SceneItem, SceneLabel, SceneLine } from '../stage/types';
import type { Palette } from './palette';

/** How far assembled tiles are pulled apart, per column and row, so the joints show. */
export const EXPLODE = 6;
/** Between drawers shown next to each other. */
const DRAWER_GAP = 70;

/** A part standing on the grid, whose footprint is centred on the origin. */
export function centredScene(key: string, mesh: PartMesh, units: [number, number], palette: Palette): Scene {
  return {
    key,
    items: [{ mesh, colour: palette.accent, position: [0, 0, 0] }],
    grid: { origin: [(-units[0] * PITCH) / 2, (-units[1] * PITCH) / 2], pitch: PITCH, colour: palette.grid },
    edges: true,
  };
}

/** The glue-in tab at its place in a bought bin, which is only there for context. */
export function insertScene({ installed, bin }: InsertMeshes, unitsX: number, palette: Palette): Scene {
  const scene = centredScene('insert', installed, [unitsX, 1], palette);
  return { ...scene, items: [...scene.items, { mesh: bin, colour: palette.grid, position: [0, 0, 0] }] };
}

type Rect = Pick<SceneArea, 'from' | 'to'>;

/** The edges of a tile beyond the last cell, in drawer coordinates: too narrow for any bin. */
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

/** Lower left corner of each drawer: side by side, in rows that come out roughly square. */
function drawerOrigins(drawers: DrawerPlan[]): [number, number][] {
  const sizes = drawers.map((d) => [
    d.width + (d.columns - 1) * EXPLODE + DRAWER_GAP,
    d.depth + (d.rows - 1) * EXPLODE + DRAWER_GAP,
  ]);
  const rowWidth = 1.3 * Math.sqrt(sizes.reduce((sum, [w, d]) => sum + w * d, 0));
  let [x, y, rowDepth] = [0, 0, 0];
  return sizes.map(([width, depth]) => {
    if (x > 0 && x + width > rowWidth) [x, y, rowDepth] = [0, y - rowDepth, 0];
    // Rows go towards the viewer; within one, drawers line up at the back.
    const origin: [number, number] = [x, y - depth];
    x += width;
    rowDepth = Math.max(rowDepth, depth);
    return origin;
  }).map(([ox, oy], _, all) => [ox - all[0][0], oy - all[0][1]]);
}

/** Every tile at its place in its drawer, one mesh per group, shared by its placements. */
export function drawerScene(plan: GridPlan, drawer: DrawerParams, meshes: PartMesh[], palette: Palette): Scene {
  const items: SceneItem[] = [];
  const labels: SceneLabel[] = [];
  const areas: SceneArea[] = [];
  const origins = drawerOrigins(plan.drawers);
  piecesOf(plan).forEach((group, index) => {
    const strip = isStrip(group.shape);
    const mesh = meshes[index];
    const colour = strip ? palette.outline : palette.tints[index % palette.tints.length];
    for (const at of group.placements) {
      const [ox, oy] = origins[at.drawer];
      const x = ox + at.x + at.column * EXPLODE;
      const y = oy + at.y + at.row * EXPLODE;
      // The tile's own middle: joints reach past its sides, so the mesh's middle is off it.
      const middle: [number, number] = [at.width / 2, at.depth / 2];
      items.push({ mesh, colour, position: [x, y, 0], turnedAbout: at.rotated ? middle : undefined });
      const whole: Rect = { from: [at.x, at.y], to: [at.x + at.width, at.y + at.depth] };
      const lost = strip ? [whole] : drawer.looseEdge ? [] : lostStrips(plan.drawers[at.drawer], at);
      for (const { from, to } of lost) {
        const shift = ([px, py]: [number, number]): [number, number] => [px + x - at.x, py + y - at.y];
        areas.push({ from: shift(from), to: shift(to), z: mesh.max[2] + 0.2, colour: palette.lost });
      }
      if (!strip) labels.push({ text: group.label, position: [x + middle[0], y + middle[1], mesh.max[2] + 1] });
    }
  });

  const several = plan.drawers.length > 1;
  const lines = plan.drawers.map(({ width, depth, count }, i): SceneLine => {
    const [x0, y0] = origins[i].map((v) => v - drawer.play / 2);
    const [x1, y1] = [x0 + width + drawer.play, y0 + depth + drawer.play];
    if (several) labels.push({ text: `#${i + 1}${count > 1 ? ` (${count}×)` : ''}`, position: [(x0 + x1) / 2, y0 - DRAWER_GAP / 3, 0] });
    return { points: [[x0, y0, 0.05], [x1, y0, 0.05], [x1, y1, 0.05], [x0, y1, 0.05]], closed: true, colour: palette.outline };
  });
  const [first] = plan.drawers;
  return {
    key: 'drawer',
    items,
    labels,
    areas,
    // One floor grid cannot line up with several drawers.
    grid: several ? undefined : { origin: [first.margins.left, first.margins.front], pitch: PITCH, colour: palette.grid },
    lines,
    edges: false,
  };
}

/** The largest stack of the tile printed most often, as it comes off the printer. */
export function printScene(print: TilePrint, plan: GridPlan, palette: Palette): Scene {
  const items: SceneItem[] = [{ mesh: print.tiles, colour: palette.tints[0], position: [0, 0, 0] }];
  if (print.interface) items.push({ mesh: print.interface, colour: palette.interface, position: [0, 0, 0] });
  const [ox, oy] = tileOrigin(mostPrinted(plan).shape);
  return {
    key: 'print',
    items,
    grid: { origin: [-ox, -oy], pitch: PITCH, colour: palette.grid },
    edges: true,
  };
}
