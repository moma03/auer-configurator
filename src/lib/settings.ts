import { DRAWER_LIMITS, type AlignX, type AlignY, type DrawerParams, type DrawerSize } from './drawer/plan';
import { STACK_LIMITS, type Separation, type StackParams } from './drawer/stack';
import { BIN_LIMITS, maxTabLength, type BinParams, type TabSpan } from './parts/bin';
import { COST_LIMITS, type CostParams } from './cost';
import { INSERT_LIMITS, maxInsertLength, type InsertParams } from './parts/insert';
import { HANDLE_LIMITS, type HandleParams } from './parts/handle';

export type PartKind = 'bin' | 'insert' | 'drawer' | 'handle';

/** Everything the user can set: the whole app state, and the whole link. */
export interface Settings {
  part: PartKind;
  bin: BinParams;
  /** The pull tab for bought bins. */
  insert: InsertParams;
  drawer: DrawerParams;
  stack: StackParams;
  handle: HandleParams;
  cost: CostParams;
}

export const DEFAULTS: Settings = {
  part: 'bin',
  bin: {
    unitsX: 2,
    unitsY: 1,
    height: 60.4,
    footHoles: true,
    tab: { enabled: true, labelWidth: 12, span: 'full', length: 40 },
  },
  insert: { unitsX: 2, labelWidth: 12, full: true, length: 40 },
  drawer: {
    drawers: [{ width: 560, depth: 430, count: 1 }],
    play: 1,
    halfCells: false,
    looseEdge: false,
    alignX: 'centre',
    alignY: 'centre',
    height: 3.6,
    screwMounts: false,
    bed: { width: 256, depth: 256 },
  },
  stack: { enabled: true, separation: 'gap', gap: 0.2, maxTiles: 5 },
  // Glued in by default, which wants a closed underside.
  handle: { unitsX: 1, height: 58, gripDepth: 14, footHoles: false },
  cost: { quantity: 1, filament: 14.99, electricity: 0.37, watts: 100, speed: 100, wear: 0, surcharge: 0 },
};

const PARTS: readonly PartKind[] = ['bin', 'insert', 'drawer', 'handle'];
const SPANS: readonly TabSpan[] = ['full', 'left', 'centre', 'right'];
const ALIGN_X: readonly AlignX[] = ['left', 'centre', 'right'];
const ALIGN_Y: readonly AlignY[] = ['front', 'centre', 'back'];
const SEPARATIONS: readonly Separation[] = ['gap', 'interface'];

interface Range {
  min: number;
  max: number;
  step?: number;
}

/** Rounds away float noise (0.1 + 0.2) without touching real decimals. */
export const round = (value: number, digits = 2) => {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};

/** Pulls `value` into the range and onto its step grid, if it has one. */
export function clamp(value: number, { min, max, step }: Range): number {
  const snapped = step ? min + Math.round((value - min) / step) * step : value;
  return round(Math.min(max, Math.max(min, snapped)), 3);
}

/** One query parameter: how it reads a value, writes it, and finds it in the settings. */
interface Field<T> {
  key: string;
  get: (s: Settings) => T;
  set: (s: Settings, value: T) => void;
  /** Parses a raw string; undefined for anything unusable. */
  read: (raw: string, s: Settings) => T | undefined;
  write: (value: T) => string;
}

const number = (range: Range | ((s: Settings) => Range)) => ({
  read: (raw: string, s: Settings): number | undefined => {
    const n = raw.trim() === '' ? NaN : Number(raw);
    return Number.isFinite(n) ? clamp(n, typeof range === 'function' ? range(s) : range) : undefined;
  },
  write: (value: number) => String(round(value, 3)),
});

const integer = (range: Range) => ({
  read: (raw: string): number | undefined => {
    const n = raw.trim() === '' ? NaN : Number(raw);
    return Number.isFinite(n) ? clamp(Math.round(n), { ...range, step: 1 }) : undefined;
  },
  write: (value: number) => String(Math.round(value)),
});

const flag = {
  read: (raw: string): boolean | undefined => (raw === '1' ? true : raw === '0' ? false : undefined),
  write: (value: boolean) => (value ? '1' : '0'),
};

const choice = <T extends string>(options: readonly T[]) => ({
  read: (raw: string): T | undefined => options.find((o) => o === raw),
  write: (value: T) => value,
});

/** `560x430_400x300x2`: width, depth and, if more than one, how many. */
const drawerList = {
  read: (raw: string): DrawerSize[] | undefined => {
    const drawers = raw.split('_').flatMap((text) => {
      const [width, depth, count = 1, ...rest] = text.split('x').map((n) => (n.trim() === '' ? NaN : Number(n)));
      if (rest.length || ![width, depth, count].every(Number.isFinite)) return [];
      return [{
        width: clamp(width, DRAWER_LIMITS.size),
        depth: clamp(depth, DRAWER_LIMITS.size),
        count: clamp(Math.round(count), DRAWER_LIMITS.count),
      }];
    });
    return drawers.length ? drawers.slice(0, DRAWER_LIMITS.drawers.max) : undefined;
  },
  write: (drawers: DrawerSize[]) =>
    drawers.map(({ width, depth, count }) => [width, depth, ...(count > 1 ? [count] : [])].map((n) => round(n, 3)).join('x')).join('_'),
};

function field<T>(
  key: string,
  get: Field<T>['get'],
  set: Field<T>['set'],
  codec: Pick<Field<T>, 'read' | 'write'>,
): Field<unknown> {
  // Fields of different types share one list; each is only ever used with its own values.
  return { key, get, set, ...codec } as unknown as Field<unknown>;
}

/** Tab length follows the width of the bin, so it is read after it. */
const tabLength = (s: Settings): Range => ({
  min: BIN_LIMITS.tabLength.min,
  max: Math.max(BIN_LIMITS.tabLength.min, maxTabLength(s.bin.unitsX)),
});

const insertLength = (s: Settings): Range => ({ min: INSERT_LIMITS.length.min, max: maxInsertLength(s.insert.unitsX) });

// Order matters only for `tl` and `il`, which depend on `bw` and `iw`.
const FIELDS: readonly Field<unknown>[] = [
  field('part', (s) => s.part, (s, v) => { s.part = v; }, choice(PARTS)),
  field('bw', (s) => s.bin.unitsX, (s, v) => { s.bin.unitsX = v; }, number(BIN_LIMITS.units)),
  field('bd', (s) => s.bin.unitsY, (s, v) => { s.bin.unitsY = v; }, number(BIN_LIMITS.units)),
  field('bh', (s) => s.bin.height, (s, v) => { s.bin.height = v; }, number(BIN_LIMITS.height)),
  field('bf', (s) => s.bin.footHoles, (s, v) => { s.bin.footHoles = v; }, flag),
  field('bt', (s) => s.bin.tab.enabled, (s, v) => { s.bin.tab.enabled = v; }, flag),
  field('bl', (s) => s.bin.tab.labelWidth, (s, v) => { s.bin.tab.labelWidth = v; }, number(BIN_LIMITS.labelWidth)),
  field('bs', (s) => s.bin.tab.span, (s, v) => { s.bin.tab.span = v; }, choice(SPANS)),
  field('tl', (s) => s.bin.tab.length, (s, v) => { s.bin.tab.length = v; }, number(tabLength)),
  field('iw', (s) => s.insert.unitsX, (s, v) => { s.insert.unitsX = v; }, number(INSERT_LIMITS.unitsX)),
  field('ih', (s) => s.insert.labelWidth, (s, v) => { s.insert.labelWidth = v; }, number(INSERT_LIMITS.labelWidth)),
  field('if', (s) => s.insert.full, (s, v) => { s.insert.full = v; }, flag),
  field('il', (s) => s.insert.length, (s, v) => { s.insert.length = v; }, number(insertLength)),
  field('ds', (s) => s.drawer.drawers, (s, v) => { s.drawer.drawers = v; }, drawerList),
  field('dp', (s) => s.drawer.play, (s, v) => { s.drawer.play = v; }, number(DRAWER_LIMITS.play)),
  field('dh', (s) => s.drawer.halfCells, (s, v) => { s.drawer.halfCells = v; }, flag),
  field('de', (s) => s.drawer.looseEdge, (s, v) => { s.drawer.looseEdge = v; }, flag),
  field('ax', (s) => s.drawer.alignX, (s, v) => { s.drawer.alignX = v; }, choice(ALIGN_X)),
  field('ay', (s) => s.drawer.alignY, (s, v) => { s.drawer.alignY = v; }, choice(ALIGN_Y)),
  field('dr', (s) => s.drawer.height, (s, v) => { s.drawer.height = v; }, number(DRAWER_LIMITS.height)),
  field('dm', (s) => s.drawer.screwMounts, (s, v) => { s.drawer.screwMounts = v; }, flag),
  field('pw', (s) => s.drawer.bed.width, (s, v) => { s.drawer.bed.width = v; }, number(DRAWER_LIMITS.bed)),
  field('pd', (s) => s.drawer.bed.depth, (s, v) => { s.drawer.bed.depth = v; }, number(DRAWER_LIMITS.bed)),
  field('se', (s) => s.stack.enabled, (s, v) => { s.stack.enabled = v; }, flag),
  field('ss', (s) => s.stack.separation, (s, v) => { s.stack.separation = v; }, choice(SEPARATIONS)),
  field('sg', (s) => s.stack.gap, (s, v) => { s.stack.gap = v; }, number(STACK_LIMITS.gap)),
  field('sm', (s) => s.stack.maxTiles, (s, v) => { s.stack.maxTiles = v; }, integer(STACK_LIMITS.maxTiles)),
  field('hw', (s) => s.handle.unitsX, (s, v) => { s.handle.unitsX = v; }, number(HANDLE_LIMITS.unitsX)),
  field('hh', (s) => s.handle.height, (s, v) => { s.handle.height = v; }, number(HANDLE_LIMITS.height)),
  field('hg', (s) => s.handle.gripDepth, (s, v) => { s.handle.gripDepth = v; }, number(HANDLE_LIMITS.gripDepth)),
  field('hf', (s) => s.handle.footHoles, (s, v) => { s.handle.footHoles = v; }, flag),
  field('cq', (s) => s.cost.quantity, (s, v) => { s.cost.quantity = v; }, integer(COST_LIMITS.quantity)),
  field('cf', (s) => s.cost.filament, (s, v) => { s.cost.filament = v; }, number(COST_LIMITS.filament)),
  field('ce', (s) => s.cost.electricity, (s, v) => { s.cost.electricity = v; }, number(COST_LIMITS.electricity)),
  field('cw', (s) => s.cost.watts, (s, v) => { s.cost.watts = v; }, number(COST_LIMITS.watts)),
  field('cs', (s) => s.cost.speed, (s, v) => { s.cost.speed = v; }, number(COST_LIMITS.speed)),
  field('cm', (s) => s.cost.wear, (s, v) => { s.cost.wear = v; }, number(COST_LIMITS.wear)),
  field('cc', (s) => s.cost.surcharge, (s, v) => { s.cost.surcharge = v; }, number(COST_LIMITS.surcharge)),
];

/** A deep copy, so that parsing never writes into DEFAULTS. */
export const cloneSettings = (s: Settings): Settings => ({
  ...s,
  bin: { ...s.bin, tab: { ...s.bin.tab } },
  insert: { ...s.insert },
  drawer: { ...s.drawer, drawers: s.drawer.drawers.map((d) => ({ ...d })), bed: { ...s.drawer.bed } },
  stack: { ...s.stack },
  handle: { ...s.handle },
  cost: { ...s.cost },
});

/** Every setting that differs from the defaults, as `?a=1&b=2`; '' when none. */
export function toQuery(settings: Settings): string {
  const params = new URLSearchParams();
  for (const f of FIELDS as readonly Field<unknown>[]) {
    const value = f.write(f.get(settings));
    if (value !== f.write(f.get(DEFAULTS))) params.set(f.key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** Settings from a link; anything missing, unknown or out of range falls back or is clamped. */
export function fromQuery(search: string): Settings {
  const settings = cloneSettings(DEFAULTS);
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return settings;
  }
  for (const f of FIELDS as readonly Field<unknown>[]) {
    const raw = params.get(f.key);
    if (raw === null) continue;
    const value = f.read(raw, settings);
    if (value !== undefined) f.set(settings, value);
  }
  // A default tab length can exceed a narrow bin even if it was not in the link.
  settings.bin.tab.length = clamp(settings.bin.tab.length, tabLength(settings));
  settings.insert.length = clamp(settings.insert.length, insertLength(settings));
  return settings;
}
