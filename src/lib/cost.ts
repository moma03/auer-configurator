import type { PieceGroup } from './drawer/plan';
import { printsOf, type AnyShape, type StackParams } from './drawer/stack';

/**
 * What a print costs and how long it takes, without slicing it. The rates were
 * fitted to Bambu Studio slices of parts from this site - see docs/costs.md.
 */

export interface CostParams {
  /** Pieces to make or order; a drawer brings its own numbers. */
  quantity: number;
  /** € per kg. */
  filament: number;
  /** € per kWh. */
  electricity: number;
  /** Average draw while printing. */
  watts: number;
  /** Percent of the speed the rates were fitted at. */
  speed: number;
  /** € per hour for wear and maintenance. */
  wear: number;
  /** € per piece Auer charges on top for the colour. */
  surcharge: number;
}

export const COST_LIMITS = {
  /** Beyond the largest pallet, 11,550 pieces. */
  quantity: { min: 1, max: 20_000 },
  filament: { min: 1, max: 200 },
  electricity: { min: 0, max: 2 },
  watts: { min: 10, max: 1000 },
  speed: { min: 20, max: 200 },
  wear: { min: 0, max: 10 },
  surcharge: { min: 0, max: 10 },
} as const;

/** Grams of PLA, and minutes on the printer including the start of every print. */
export interface PrintJob {
  grams: number;
  minutes: number;
  prints: number;
}

/** PLA, in g/cm³. */
const DENSITY = 1.24;
const LAYER = 0.2;
/** Heating, levelling and purging before every print. */
const START_MINUTES = 6.25;

/**
 * Per material use: `fill` is the share of the model's volume that is really
 * printed (gaps between lines, sparse infill inside thick parts), `minutes` the
 * time per cm³ of model.
 */
const RATES = {
  bin: { fill: 0.925, minutes: 1.155 },
  tab: { fill: 0.4, minutes: 1 },
  handle: { fill: 0.46, minutes: 1.37 },
  insert: { fill: 0.9, minutes: 1.55 },
  tile: { fill: 0.86, minutes: 2.12 },
  /** Every tile above the first starts over a gap, which is printed slowly. */
  stackedTile: { fill: 0.86, minutes: 2.72 },
} as const;
/** Moving on to the next layer, per piece. */
const LAYER_MINUTES = 0.0157;
/** PLA needs this long to cool, however small the layer. */
const MIN_LAYER_MINUTES = 0.1;
/** Four press-in feet, printed along with the part. */
const FEET = { grams: 0.46, minutes: 1.6 };
/** Between two pieces on the bed, and kept free around its edge. */
const PIECE_GAP = 5;
const BED_EDGE = 3;

const printed = (volume: number, rate: keyof typeof RATES) => ({
  grams: (volume / 1000) * DENSITY * RATES[rate].fill,
  minutes: (volume / 1000) * RATES[rate].minutes,
});

/** Pieces of this footprint per print, at least one. */
export function piecesPerBed(width: number, depth: number, bed: { width: number; depth: number }): number {
  const along = (size: number, room: number) => Math.floor((room - 2 * BED_EDGE + PIECE_GAP) / (size + PIECE_GAP));
  return Math.max(1, along(width, bed.width) * along(depth, bed.depth), along(depth, bed.width) * along(width, bed.depth));
}

export interface Piece {
  /** Room it takes on the bed, in mm. */
  size: [number, number];
  height: number;
  /** Volume of the model in mm³, and how much of it is the pull tab. */
  volume: number;
  tabVolume?: number;
  kind: 'bin' | 'handle' | 'insert';
  feet: boolean;
}

/** One piece on its own, without feet: what the panel gives as its weight. */
export function pieceGrams({ volume, tabVolume = 0, kind }: Pick<Piece, 'volume' | 'tabVolume' | 'kind'>): number {
  return printed(volume - tabVolume, kind).grams + printed(tabVolume, 'tab').grams;
}

/** `quantity` equal pieces, as many at a time as fit the bed. */
export function pieceJob(piece: Piece, quantity: number, bed: { width: number; depth: number }): PrintJob {
  const { volume, tabVolume = 0, kind, height, size, feet } = piece;
  const layers = height / LAYER;
  const each = printed(volume - tabVolume, kind).minutes + printed(tabVolume, 'tab').minutes + layers * LAYER_MINUTES;
  const perBed = piecesPerBed(size[0], size[1], bed);
  const run = (pieces: number) => (pieces ? START_MINUTES + Math.max(pieces * each, layers * MIN_LAYER_MINUTES) : 0);
  return {
    grams: quantity * (pieceGrams(piece) + (feet ? FEET.grams : 0)),
    minutes: Math.floor(quantity / perBed) * run(perBed) + run(quantity % perBed) + (feet ? quantity * FEET.minutes : 0),
    prints: Math.ceil(quantity / perBed),
  };
}

/** All tiles and strips of the drawers. `volumes` holds one single piece per group. */
export function drawerJob(groups: readonly PieceGroup<AnyShape>[], volumes: readonly number[], stack: StackParams): PrintJob {
  const job: PrintJob = { grams: 0, minutes: 0, prints: 0 };
  groups.forEach((group, i) => {
    const first = printed(volumes[i], 'tile');
    const above = printed(volumes[i], 'stackedTile');
    for (const tiles of printsOf(group, stack)) {
      job.grams += tiles * first.grams;
      job.minutes += START_MINUTES + first.minutes + (tiles - 1) * above.minutes;
      job.prints += 1;
    }
  });
  return job;
}

export interface PrintCost {
  minutes: number;
  kwh: number;
  filament: number;
  electricity: number;
  wear: number;
  total: number;
}

export function printCost(job: PrintJob, p: CostParams): PrintCost {
  const minutes = job.minutes / (p.speed / 100);
  const hours = minutes / 60;
  const kwh = (hours * p.watts) / 1000;
  const filament = (job.grams / 1000) * p.filament;
  const electricity = kwh * p.electricity;
  const wear = hours * p.wear;
  return { minutes, kwh, filament, electricity, wear, total: filament + electricity + wear };
}

/**
 * The quantity from which ordering stays cheaper, or null if it never is.
 * Searched, not solved: full beds, free shipping and the
 * pallet price all make steps.
 */
export function orderingPaysFrom(print: (quantity: number) => number, order: (quantity: number) => number, max: number = COST_LIMITS.quantity.max): number | null {
  let from: number | null = null;
  for (let quantity = max; quantity >= 1 && order(quantity) < print(quantity); quantity--) from = quantity;
  return from;
}
