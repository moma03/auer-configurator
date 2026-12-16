import { PITCH } from '../auer';

/**
 * Plans a drawer grid: how many cells fit, where the leftover goes, and how to
 * cut the whole thing into tiles that fit the printer. Numbers only - the
 * geometry is in tile.ts.
 *
 * Goals, in order: fewest tiles, then fewest different tiles (so they can be
 * printed as one stack), then evenly sized ones. See docs/drawer-grid.md.
 */

export type AlignX = 'left' | 'centre' | 'right';
export type AlignY = 'front' | 'centre' | 'back';

export interface DrawerParams {
  /** Inside size of the drawer. */
  width: number;
  depth: number;
  /** Total play between grid and drawer, per axis. */
  play: number;
  /** Let a half cell use up leftover space. */
  halfCells: boolean;
  alignX: AlignX;
  alignY: AlignY;
  /** Height of the ribs. */
  height: number;
  /** Countersunk holes in the corner cells of every tile. */
  screwMounts: boolean;
  bed: { width: number; depth: number };
}

export const DRAWER_LIMITS = {
  size: { min: 60, max: 2000 },
  play: { min: 0, max: 10 },
  height: { min: 2.4, max: 8, step: 0.2 },
  bed: { min: 100, max: 1000 },
} as const;

/** Kept free around the edge of the print bed, per side. */
export const BED_MARGIN = 3;
/** How far a joint reaches into the neighbouring tile. */
export const JOINT_REACH = 3.5;

/** One side of a tile: cut from its neighbour, or at the drawer wall. */
export type Side =
  | { cut: true }
  | { cut: false; /** Frame beyond the last cell. */ margin: number; halfCell: boolean };

export interface TileShape {
  /** Full cells. A half cell counts towards its side. */
  cellsX: number;
  cellsY: number;
  left: Side;
  right: Side;
  front: Side;
  back: Side;
}

export interface Placement {
  column: number;
  row: number;
  /** Turned by 180° compared with the printed part. */
  rotated: boolean;
  /** Lower left corner and size in the drawer, joints excluded. */
  x: number;
  y: number;
  width: number;
  depth: number;
}

export interface TileGroup {
  /** A, B, C … */
  label: string;
  shape: TileShape;
  /** Size on the bed, joints included. */
  printWidth: number;
  printDepth: number;
  placements: Placement[];
}

export interface DrawerPlan {
  /** Cells per axis; may end in .5. */
  cellsX: number;
  cellsY: number;
  /** Size of the finished grid. */
  width: number;
  depth: number;
  /** Frame between the cells and the drawer wall. */
  margins: { left: number; right: number; front: number; back: number };
  columns: number;
  rows: number;
  groups: TileGroup[];
  /** Tiles fit the bed only when turned by 90°. */
  turnedOnBed: boolean;
}

export type PlanResult = { ok: true; plan: DrawerPlan } | { ok: false; reason: 'drawer-too-small' | 'bed-too-small' };

interface Axis {
  full: number;
  half: boolean;
  lead: number;
  tail: number;
}

const round = (value: number) => Math.round(value * 100) / 100;
const CUT: Side = { cut: true };

/** Fits cells into `size` and shares out the rest: 0 = all behind, 1 = all in front. */
function fitAxis(size: number, halfCells: boolean, leadShare: number): Axis | null {
  const halves = halfCells ? Math.floor(size / (PITCH / 2)) : 2 * Math.floor(size / PITCH);
  const full = Math.floor(halves / 2);
  if (full < 1) return null;
  const rest = size - halves * (PITCH / 2);
  const lead = round(rest * leadShare);
  return { full, half: halves % 2 === 1, lead, tail: round(rest - lead) };
}

const tailLength = (axis: Axis) => axis.tail + (axis.half ? PITCH / 2 : 0);

/** Length of each piece on the bed, joints included. */
function pieceLengths(axis: Axis, cells: readonly number[]): number[] {
  return cells.map((count, i) => {
    const first = i === 0;
    const last = i === cells.length - 1;
    return count * PITCH
      + (first ? axis.lead : JOINT_REACH)
      + (last ? tailLength(axis) : JOINT_REACH);
  });
}

/**
 * Cells per piece along one axis, or null if even single cells are too long.
 * Inner pieces are all equal; the two end pieces take the rest, equally if
 * possible, because equal ends turn into the same part rotated by 180°.
 */
export function splitAxis(axis: Axis, limit: number): number[] | null {
  const fits = (cells: number[]) => pieceLengths(axis, cells).every((length) => length <= limit);
  if (fits([axis.full])) return [axis.full];

  const symmetric = axis.lead === axis.tail && !axis.half;
  for (let pieces = 2; pieces <= axis.full; pieces++) {
    let best: { cells: number[]; cost: number } | null = null;
    const inner = pieces - 2;
    const maxInner = inner === 0 ? 1 : Math.floor((axis.full - 2) / inner);
    for (let size = 1; size <= maxInner; size++) {
      const ends = axis.full - inner * size;
      for (let first = 1; first < ends; first++) {
        const cells = [first, ...Array<number>(inner).fill(size), ends - first];
        if (!fits(cells)) continue;
        const spread = Math.max(...cells) - Math.min(...cells);
        // Unequal ends only cost a different part if the ends could match.
        const cost = (symmetric && first !== ends - first ? 100 : 0) + spread;
        if (!best || cost < best.cost) best = { cells, cost };
      }
    }
    if (best) return best.cells;
  }
  return null;
}

const sideKey = (side: Side) => (side.cut ? 'cut' : `${side.margin}${side.halfCell ? 'h' : ''}`);

const shapeKey = (s: TileShape) =>
  [s.cellsX, s.cellsY, ...[s.left, s.right, s.front, s.back].map(sideKey)].join('|');

const turn = (s: TileShape): TileShape =>
  ({ ...s, left: s.right, right: s.left, front: s.back, back: s.front });

/**
 * Joints are mirrored about the middle of a side, so a turned tile still mates -
 * except on a side one cell long, whose single joint cannot mirror itself.
 */
const canTurn = (s: TileShape) =>
  !((s.left.cut || s.right.cut) && s.cellsY === 1) && !((s.front.cut || s.back.cut) && s.cellsX === 1);

const labelFor = (index: number): string =>
  (index >= 26 ? labelFor(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));

function layOut(x: Axis, y: Axis, columns: number[], rows: number[]): TileGroup[] {
  const widths = pieceLengths(x, columns);
  const depths = pieceLengths(y, rows);
  const groups = new Map<string, TileGroup>();
  const edge = (axis: Axis, atEnd: boolean): Side => atEnd
    ? { cut: false, margin: axis.tail, halfCell: axis.half }
    : { cut: false, margin: axis.lead, halfCell: false };

  let yStart = 0;
  rows.forEach((cellsY, row) => {
    const depth = depths[row] - (row > 0 ? JOINT_REACH : 0) - (row < rows.length - 1 ? JOINT_REACH : 0);
    let xStart = 0;
    columns.forEach((cellsX, column) => {
      const width = widths[column] - (column > 0 ? JOINT_REACH : 0) - (column < columns.length - 1 ? JOINT_REACH : 0);
      const shape: TileShape = {
        cellsX,
        cellsY,
        left: column === 0 ? edge(x, false) : CUT,
        right: column === columns.length - 1 ? edge(x, true) : CUT,
        front: row === 0 ? edge(y, false) : CUT,
        back: row === rows.length - 1 ? edge(y, true) : CUT,
      };
      const place = { column, row, x: round(xStart), y: round(yStart), width: round(width), depth: round(depth) };
      const same = groups.get(shapeKey(shape));
      const turned = canTurn(shape) ? groups.get(shapeKey(turn(shape))) : undefined;
      if (same) same.placements.push({ ...place, rotated: false });
      else if (turned) turned.placements.push({ ...place, rotated: true });
      else {
        groups.set(shapeKey(shape), {
          label: labelFor(groups.size),
          shape,
          printWidth: round(widths[column]),
          printDepth: round(depths[row]),
          placements: [{ ...place, rotated: false }],
        });
      }
      xStart += width;
    });
    yStart += depth;
  });
  return [...groups.values()];
}

const LEAD_SHARE = { left: 0, front: 0, centre: 0.5, right: 1, back: 1 } as const;

export function planDrawer(p: DrawerParams): PlanResult {
  const width = p.width - p.play;
  const depth = p.depth - p.play;
  const x = fitAxis(width, p.halfCells, LEAD_SHARE[p.alignX]);
  const y = fitAxis(depth, p.halfCells, LEAD_SHARE[p.alignY]);
  if (!x || !y) return { ok: false, reason: 'drawer-too-small' };

  const limits = [p.bed.width, p.bed.depth].map((size) => size - 2 * BED_MARGIN);
  const options = [false, true].flatMap((turnedOnBed) => {
    const [limitX, limitY] = turnedOnBed ? [limits[1], limits[0]] : limits;
    const columns = splitAxis(x, limitX);
    const rows = splitAxis(y, limitY);
    return columns && rows ? [{ turnedOnBed, columns, rows, groups: layOut(x, y, columns, rows) }] : [];
  });
  if (options.length === 0) return { ok: false, reason: 'bed-too-small' };

  const tiles = (o: (typeof options)[number]) => o.columns.length * o.rows.length;
  const best = options.reduce((a, b) =>
    tiles(b) < tiles(a) || (tiles(b) === tiles(a) && b.groups.length < a.groups.length) ? b : a);

  return {
    ok: true,
    plan: {
      cellsX: x.full + (x.half ? 0.5 : 0),
      cellsY: y.full + (y.half ? 0.5 : 0),
      width: round(width),
      depth: round(depth),
      margins: { left: x.lead, right: x.tail, front: y.lead, back: y.tail },
      columns: best.columns.length,
      rows: best.rows.length,
      groups: best.groups,
      turnedOnBed: best.turnedOnBed,
    },
  };
}
