import { PITCH } from '../auer';

/**
 * Plans the grids of one or more drawers: how many cells fit, where the leftover
 * goes, and how to cut each grid into tiles that fit the printer. Numbers only -
 * the geometry is in tile.ts.
 *
 * Goals, in order: fewest tiles, then fewest different tiles over all drawers
 * (only equal tiles can be printed as one stack), then evenly sized ones. See
 * docs/drawer-grid.md.
 */

export type AlignX = 'left' | 'centre' | 'right';
export type AlignY = 'front' | 'centre' | 'back';

export interface DrawerSize {
  /** Inside size of the drawer. */
  width: number;
  depth: number;
  /** How many drawers of this size there are. */
  count: number;
}

export interface DrawerParams {
  /** At least one. Everything else applies to all of them. */
  drawers: DrawerSize[];
  /** Total play between grid and drawer, per axis. */
  play: number;
  /** Let a half cell use up leftover space. */
  halfCells: boolean;
  alignX: AlignX;
  alignY: AlignY;
  /**
   * Leaves the leftover out of the tiles and fills it with loose strips. Tiles
   * then depend on their cells only, so different drawers can share them.
   */
  looseEdge: boolean;
  /** Height of the ribs. */
  height: number;
  /** Countersunk holes in the corner cells of every tile. */
  screwMounts: boolean;
  bed: { width: number; depth: number };
}

export const DRAWER_LIMITS = {
  drawers: { min: 1, max: 8 },
  count: { min: 1, max: 20 },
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
  /** Index of the drawer. */
  drawer: number;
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

/** A loose strip between the grid and the drawer wall. */
export interface StripShape {
  width: number;
  depth: number;
}

export interface PieceGroup<S extends TileShape | StripShape> {
  /** A, B, C … for tiles, R1, R2 … for strips. */
  label: string;
  shape: S;
  /** Size on the bed, joints included. */
  printWidth: number;
  printDepth: number;
  /** Turned by 90° in the slicer, or it does not fit the bed. */
  turnedOnBed: boolean;
  /** One per place in each drawer size. */
  placements: Placement[];
  /** Tiles to print: placements, times the number of drawers of each size. */
  quantity: number;
}
export type TileGroup = PieceGroup<TileShape>;
export type StripGroup = PieceGroup<StripShape>;

export const isStrip = (shape: TileShape | StripShape): shape is StripShape => 'depth' in shape;

/** The grid of one drawer size. */
export interface DrawerPlan {
  /** What was asked for. Kept here because the page plans a moment behind the input. */
  drawer: DrawerSize;
  count: number;
  /** Cells per axis; may end in .5. */
  cellsX: number;
  cellsY: number;
  /** Size of the finished grid. */
  width: number;
  depth: number;
  /** Between the cells and the drawer wall, where no bin fits. */
  margins: { left: number; right: number; front: number; back: number };
  columns: number;
  rows: number;
}

export interface GridPlan {
  drawers: DrawerPlan[];
  /** Different tiles, shared between all drawers. */
  groups: TileGroup[];
  /** Different loose strips; none unless the edge is loose. */
  strips: StripGroup[];
}

export type PlanResult =
  | { ok: true; plan: GridPlan }
  | { ok: false; reason: 'drawer-too-small' | 'bed-too-small'; /** Index of the first one. */ drawer: number };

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

interface Split {
  /** Cells per piece. */
  cells: number[];
  /** Lower is more even. */
  cost: number;
}

/** Enough to find shared tiles; more would only slow down very large beds. */
const MAX_SPLITS = 24;

/**
 * Ways to cut one axis into the fewest pieces, most even first; none if even
 * single cells are too long. Inner pieces are all equal; the two end pieces take
 * the rest, equally if possible, because equal ends turn into the same part
 * rotated by 180°.
 */
function splitAxis(axis: Axis, limit: number): Split[] {
  const fits = (cells: number[]) => pieceLengths(axis, cells).every((length) => length <= limit);
  if (fits([axis.full])) return [{ cells: [axis.full], cost: 0 }];

  const symmetric = axis.lead === axis.tail && !axis.half;
  for (let pieces = 2; pieces <= axis.full; pieces++) {
    const splits: Split[] = [];
    const inner = pieces - 2;
    const maxInner = inner === 0 ? 1 : Math.floor((axis.full - 2) / inner);
    for (let size = 1; size <= maxInner; size++) {
      const ends = axis.full - inner * size;
      for (let first = 1; first < ends; first++) {
        const cells = [first, ...Array<number>(inner).fill(size), ends - first];
        if (!fits(cells)) continue;
        const spread = Math.max(...cells) - Math.min(...cells);
        // Unequal ends only cost a different part if the ends could match.
        splits.push({ cells, cost: (symmetric && first !== ends - first ? 100 : 0) + spread });
      }
    }
    if (splits.length) return splits.sort((a, b) => a.cost - b.cost).slice(0, MAX_SPLITS);
  }
  return [];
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

/** The same for a tile and its turned twin, if it has one. */
const partKey = (s: TileShape) => {
  const key = shapeKey(s);
  if (!canTurn(s)) return key;
  const turned = shapeKey(turn(s));
  return turned < key ? turned : key;
};

/** One way to cut one drawer. */
interface Layout {
  columns: number[];
  rows: number[];
  cost: number;
}

interface Drawer {
  x: Axis;
  y: Axis;
}

function shapeAt({ x, y }: Drawer, { columns, rows }: Layout, column: number, row: number): TileShape {
  const edge = (axis: Axis, atEnd: boolean): Side => atEnd
    ? { cut: false, margin: axis.tail, halfCell: axis.half }
    : { cut: false, margin: axis.lead, halfCell: false };
  return {
    cellsX: columns[column],
    cellsY: rows[row],
    left: column === 0 ? edge(x, false) : CUT,
    right: column === columns.length - 1 ? edge(x, true) : CUT,
    front: row === 0 ? edge(y, false) : CUT,
    back: row === rows.length - 1 ? edge(y, true) : CUT,
  };
}

/** The different parts a layout needs. Inner pieces are equal, so one stands for all. */
function partsOf(drawer: Drawer, layout: Layout): string[] {
  const kinds = (pieces: number[]) => [...new Set([0, Math.min(1, pieces.length - 1), pieces.length - 1])];
  return [...new Set(kinds(layout.columns).flatMap((column) =>
    kinds(layout.rows).map((row) => partKey(shapeAt(drawer, layout, column, row)))))];
}

/** Every layout with the fewest tiles, in either direction on the bed. */
function layoutsOf(drawer: Drawer, limits: readonly number[]): Layout[] {
  const layouts = [limits, [limits[1], limits[0]]].flatMap(([limitX, limitY]) => {
    const rows = splitAxis(drawer.y, limitY);
    return splitAxis(drawer.x, limitX).flatMap((column) =>
      rows.map((row) => ({ columns: column.cells, rows: row.cells, cost: column.cost + row.cost })));
  });
  const tiles = (layout: Layout) => layout.columns.length * layout.rows.length;
  const fewest = Math.min(...layouts.map(tiles));
  return layouts.filter((layout) => tiles(layout) === fewest);
}

/**
 * Picks one layout per drawer so that all of them together need the fewest
 * different parts. Trying every combination would explode, so: let each drawer
 * in turn set the tone, fit the others to it, then keep improving one drawer at
 * a time until nothing changes.
 */
function chooseLayouts(drawers: Drawer[], options: Layout[][]): Layout[] {
  const parts = options.map((layouts, i) => layouts.map((layout) => partsOf(drawers[i], layout)));

  const bestFor = (i: number, chosen: (number | undefined)[]): number => {
    const present = new Set(chosen.flatMap((option, j) => (option === undefined || j === i ? [] : parts[j][option])));
    let best = 0;
    let bestScore = Infinity;
    options[i].forEach((layout, option) => {
      const added = parts[i][option].reduce((n, part) => n + (present.has(part) ? 0 : 1), 0);
      const score = added * 10_000 + layout.cost;
      if (score < bestScore) [best, bestScore] = [option, score];
    });
    return best;
  };

  let result: number[] = [];
  let resultScore = Infinity;
  drawers.forEach((_, start) => {
    const chosen: (number | undefined)[] = drawers.map(() => undefined);
    chosen[start] = bestFor(start, chosen);
    drawers.forEach((__, i) => { if (i !== start) chosen[i] = bestFor(i, chosen); });
    for (let pass = 0, changed = true; changed && pass < 5; pass++) {
      changed = false;
      drawers.forEach((__, i) => {
        const option = bestFor(i, chosen);
        if (option !== chosen[i]) [chosen[i], changed] = [option, true];
      });
    }
    const done = chosen as number[];
    const score = new Set(done.flatMap((option, i) => parts[i][option])).size * 10_000
      + done.reduce((sum, option, i) => sum + options[i][option].cost, 0);
    if (score < resultScore) [result, resultScore] = [done, score];
  });
  return result.map((option, i) => options[i][option]);
}

/** Narrower leftovers stay empty: a strip that thin would not hold together. */
const MIN_STRIP = 1.5;

/** Fills the leftover of one drawer with strips: front and back over the full width, the sides between them. */
function placeStrips(groups: Map<string, StripGroup>, plan: DrawerPlan, index: number, limits: readonly number[]) {
  const { margins: { left, right, front, back }, width, depth, columns, rows, count } = plan;
  const longest = Math.max(...limits);
  const add = (shape: StripShape, place: Pick<Placement, 'column' | 'row' | 'x' | 'y'>) => {
    const key = `${shape.width}|${shape.depth}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        label: `R${groups.size + 1}`,
        shape,
        printWidth: shape.width,
        printDepth: shape.depth,
        turnedOnBed: shape.width > limits[0] || shape.depth > limits[1],
        placements: [],
        quantity: 0,
      };
      groups.set(key, group);
    }
    group.placements.push({ ...place, ...shape, drawer: index, rotated: false, x: round(place.x), y: round(place.y) });
    group.quantity += count;
  };
  const along = (length: number, put: (piece: number, start: number, i: number) => void) => {
    const pieces = Math.ceil(length / longest);
    for (let i = 0; i < pieces; i++) put(round(length / pieces), (i * length) / pieces, i);
  };
  const lengthwise = (size: number, row: number, y: number) => {
    if (size >= MIN_STRIP) along(width, (piece, x, column) => add({ width: piece, depth: size }, { column, row, x, y }));
  };
  const sideways = (size: number, column: number, x: number) => {
    if (size >= MIN_STRIP) along(depth - front - back, (piece, y, row) => add({ width: size, depth: piece }, { column, row, x, y: front + y }));
  };
  lengthwise(front, -1, 0);
  lengthwise(back, rows, depth - back);
  sideways(left, -1, 0);
  sideways(right, columns, width - right);
}

/** Places every tile of one drawer, adding to the groups of the drawers before it. `origin` is its first tile's corner. */
function placeTiles(
  groups: Map<string, TileGroup>,
  drawer: Drawer,
  layout: Layout,
  index: number,
  count: number,
  limits: readonly number[],
  origin: readonly [number, number],
) {
  const { columns, rows } = layout;
  const widths = pieceLengths(drawer.x, columns);
  const depths = pieceLengths(drawer.y, rows);
  const withoutJoints = (length: number, i: number, pieces: number) =>
    length - (i > 0 ? JOINT_REACH : 0) - (i < pieces - 1 ? JOINT_REACH : 0);

  let y = origin[1];
  rows.forEach((_, row) => {
    const depth = withoutJoints(depths[row], row, rows.length);
    let x = origin[0];
    columns.forEach((__, column) => {
      const width = withoutJoints(widths[column], column, columns.length);
      const shape = shapeAt(drawer, layout, column, row);
      const same = groups.get(shapeKey(shape));
      const turned = same || !canTurn(shape) ? undefined : groups.get(shapeKey(turn(shape)));
      let group = same ?? turned;
      if (!group) {
        const [printWidth, printDepth] = [round(widths[column]), round(depths[row])];
        group = {
          label: labelFor(groups.size),
          shape,
          printWidth,
          printDepth,
          turnedOnBed: printWidth > limits[0] || printDepth > limits[1],
          placements: [],
          quantity: 0,
        };
        groups.set(shapeKey(shape), group);
      }
      group.placements.push({
        drawer: index, column, row, rotated: turned !== undefined,
        x: round(x), y: round(y), width: round(width), depth: round(depth),
      });
      group.quantity += count;
      x += width;
    });
    y += depth;
  });
}

const LEAD_SHARE = { left: 0, front: 0, centre: 0.5, right: 1, back: 1 } as const;

export function planDrawers(p: DrawerParams): PlanResult {
  const limits = [p.bed.width, p.bed.depth].map((size) => size - 2 * BED_MARGIN);
  /** The axes as tiled, and with their leftover; the same unless the edge is loose. */
  const drawers: Drawer[] = [];
  const spaces: Drawer[] = [];
  const options: Layout[][] = [];
  for (const [drawer, size] of p.drawers.entries()) {
    const x = fitAxis(size.width - p.play, p.halfCells, LEAD_SHARE[p.alignX]);
    const y = fitAxis(size.depth - p.play, p.halfCells, LEAD_SHARE[p.alignY]);
    if (!x || !y) return { ok: false, reason: 'drawer-too-small', drawer };
    const bare = (axis: Axis): Axis => (p.looseEdge ? { ...axis, lead: 0, tail: 0 } : axis);
    const tiled = { x: bare(x), y: bare(y) };
    const layouts = layoutsOf(tiled, limits);
    if (layouts.length === 0) return { ok: false, reason: 'bed-too-small', drawer };
    drawers.push(tiled);
    spaces.push({ x, y });
    options.push(layouts);
  }

  const groups = new Map<string, TileGroup>();
  const strips = new Map<string, StripGroup>();
  const plans = chooseLayouts(drawers, options).map((layout, i): DrawerPlan => {
    const { x, y } = spaces[i];
    const { width, depth, count } = p.drawers[i];
    placeTiles(groups, drawers[i], layout, i, count, limits, p.looseEdge ? [x.lead, y.lead] : [0, 0]);
    const plan: DrawerPlan = {
      drawer: p.drawers[i],
      count,
      cellsX: x.full + (x.half ? 0.5 : 0),
      cellsY: y.full + (y.half ? 0.5 : 0),
      width: round(width - p.play),
      depth: round(depth - p.play),
      margins: { left: x.lead, right: x.tail, front: y.lead, back: y.tail },
      columns: layout.columns.length,
      rows: layout.rows.length,
    };
    if (p.looseEdge) placeStrips(strips, plan, i, limits);
    return plan;
  });
  return { ok: true, plan: { drawers: plans, groups: [...groups.values()], strips: [...strips.values()] } };
}

/** All tiles to print, for every drawer. */
export const tileCount = (plan: Pick<GridPlan, 'groups'>) => plan.groups.reduce((sum, group) => sum + group.quantity, 0);

/** Everything to print: tiles first, then strips. */
export const piecesOf = (plan: GridPlan) => [...plan.groups, ...plan.strips];

/** The tile printed most often, which makes the tallest stack. */
export const mostPrinted = (plan: GridPlan) =>
  plan.groups.reduce((a, b) => (b.quantity > a.quantity ? b : a));
