import { BIN, CORNER_CENTRE, FOOT, PITCH } from '../auer';
import { build, type Kernel, type PartMesh, type Solid, type Vec2, type Vec3 } from '../geometry/kernel';
import { atHeight, cellOutline, CIRCLE, extrudeAlongX, loft } from '../geometry/shapes';

export type TabSpan = 'full' | 'left' | 'centre' | 'right';

export interface BinParams {
  /** Footprint in units; halves are allowed. The tab runs along `unitsX`. */
  unitsX: number;
  unitsY: number;
  /** Height without feet, rim included. */
  height: number;
  /** Holes for the four press-in feet. */
  footHoles: boolean;
  tab: {
    enabled: boolean;
    /** Height of the label (or width of the tape) the tab has to hold. */
    labelWidth: number;
    span: TabSpan;
    /** Length along the wall, for every span but `full`. */
    length: number;
  };
}

export const BIN_LIMITS = {
  units: { min: 0.5, max: 8, step: 0.5 },
  height: { min: 14, max: 200 },
  labelWidth: { min: 6, max: 60 },
  tabLength: { min: 15 },
} as const;

export const TAB = {
  thickness: 1.2,
  /**
   * Underside, in degrees from the vertical. Flatter grips better; at 60 and
   * beyond slicers start adding supports and the layers begin to sag.
   */
  overhang: 55,
  /** Label surface beyond the tape, so the tape need not be placed exactly. */
  labelMargin: 1,
  /** Open width that must remain in front of the tab to reach into the bin. */
  minOpening: 8,
  /** Finger room between the tab and the floor. */
  minHeadroom: 8,
  /** Lies below the ledge by this much, clearing the feet of a stacked bin. */
  drop: FOOT.originalHeadHeight + 0.2,
  /** The tab starts inside the wall, halfway through it. */
  rootInset: 2.2,
} as const;

/** A profile is a list of [inset from the pitch line, height]. */
type Profile = readonly Vec2[];

const outerProfile = (height: number): Profile => [
  [BIN.bottomInset, 0],
  [BIN.wallInsetLow, BIN.bottomChamfer],
  [BIN.wallInsetHigh, height - BIN.flareStart],
  [0, height - BIN.flareEnd],
  [0, height],
];

function cavityProfile(height: number): Profile {
  const ledge = height - BIN.stackOverlap;
  const steps = 6;
  const fillet = Array.from({ length: steps + 1 }, (_, i): Vec2 => {
    const angle = (i / steps) * (Math.PI / 2);
    return [
      BIN.cavityInsetLow + BIN.floorFillet * (1 - Math.sin(angle)),
      BIN.floor + BIN.floorFillet * (1 - Math.cos(angle)),
    ];
  });
  return [
    ...fillet,
    [BIN.cavityInsetHigh, ledge],
    [BIN.ledgeInset, ledge],
    [BIN.rimInset, ledge + BIN.ledgeInset - BIN.rimInset],
    [BIN.rimInset, height - BIN.rimChamfer],
    [BIN.rimChamferInset, height],
    // Past the top, so the cut leaves no coincident faces.
    [BIN.rimChamferInset, height + 1],
  ];
}

const shell = (k: Kernel, width: number, depth: number, profile: Profile): Solid =>
  loft(k, profile.map(([inset, z]): Vec3[] => atHeight(cellOutline(width, depth, inset), z)));

/** Centres of the four feet of a part `width` × `depth` mm, around the origin. */
export function footCentres(width: number, depth: number): Vec2[] {
  const x = width / 2 - FOOT.inset;
  const y = depth / 2 - FOOT.inset;
  return [[x, y], [-x, y], [-x, -y], [x, -y]];
}

/** One foot hole, chamfered at the bottom, cut `depth` deep from z = 0. */
export function footHole(k: Kernel, depth: number): Solid {
  const { holeRadius, holeChamfer } = FOOT;
  const bore = k.Manifold.cylinder(depth + 1, holeRadius, holeRadius, CIRCLE).translate(0, 0, -1);
  const chamfer = k.Manifold.cylinder(2 * holeChamfer, holeRadius + 2 * holeChamfer, holeRadius, CIRCLE)
    .translate(0, 0, -holeChamfer);
  return bore.add(chamfer);
}

/** Inner width and depth at the top of the wall, and usable depth to the floor. */
export function binInterior(p: BinParams) {
  const wall = 2 * BIN.cavityInsetLow;
  return {
    width: p.unitsX * PITCH - wall,
    depth: p.unitsY * PITCH - wall,
    height: p.height - BIN.stackOverlap - BIN.floor,
  };
}

/** Tape widths the tab can hold in this bin; null when no tab fits at all. */
export function labelWidthRange(p: Pick<BinParams, 'unitsX' | 'unitsY' | 'height'>) {
  const room = p.unitsY * PITCH - 2 * BIN.cavityInsetLow - TAB.minOpening - TAB.labelMargin;
  const headroom = p.height - BIN.stackOverlap - TAB.drop - TAB.thickness - BIN.floor;
  const max = Math.min(BIN_LIMITS.labelWidth.max, Math.floor(room));
  return headroom < TAB.minHeadroom || max < BIN_LIMITS.labelWidth.min
    ? null
    : { min: BIN_LIMITS.labelWidth.min, max };
}

/** Longest tab that is still shorter than the full width. */
export const maxTabLength = (unitsX: number) => Math.floor(unitsX * PITCH - 2 * BIN.cavityInsetLow);

/**
 * Pull tab on the front inside wall. Flat on top for a label; the underside
 * rises from the wall just steeply enough to print without supports, and is
 * otherwise as flat as possible so that a fingertip can hook under it.
 */
function pullTab(k: Kernel, p: BinParams, width: number, depth: number): Solid | null {
  const range = labelWidthRange(p);
  if (!p.tab.enabled || !range) return null;

  const label = Math.min(Math.max(p.tab.labelWidth, range.min), range.max);
  const wall = -depth / 2 + BIN.cavityInsetHigh;
  const root = -depth / 2 + TAB.rootInset;
  const tip = wall + label + TAB.labelMargin;
  const top = p.height - BIN.stackOverlap - TAB.drop;
  const under = top - TAB.thickness;
  const drop = (tip - root) / Math.tan((TAB.overhang * Math.PI) / 180);
  const profile: Vec2[] = [[root, top], [root, under - drop], [tip, under], [tip, top]];

  const full = p.tab.span === 'full';
  const interior = width - 2 * BIN.cavityInsetHigh;
  const length = full ? width : Math.min(p.tab.length, interior);
  const shift = (interior - length) / 2 + (BIN.cavityInsetHigh - TAB.rootInset);
  const x = { full: 0, centre: 0, left: -shift, right: shift }[p.tab.span];

  // Trimmed to a column halfway through walls and floor, so it merges with them
  // without reaching the outside - however low the bin or tight the corner.
  const column = loft(k, [BIN.floor / 2, p.height].map((z) =>
    atHeight(cellOutline(width, depth, TAB.rootInset), z)));
  return extrudeAlongX(k, profile, x, length).intersect(column);
}

export function binSolid(k: Kernel, p: BinParams): Solid {
  const width = p.unitsX * PITCH;
  const depth = p.unitsY * PITCH;
  let bin = shell(k, width, depth, outerProfile(p.height))
    .subtract(shell(k, width, depth, cavityProfile(p.height)));

  if (p.footHoles) {
    const hole = footHole(k, BIN.floor + 1);
    bin = bin.subtract(k.Manifold.union(footCentres(width, depth).map(([x, y]) => hole.translate(x, y, 0))));
  }
  const tab = pullTab(k, p, width, depth);
  return tab ? bin.add(tab) : bin;
}

export const buildBin = (p: BinParams): PartMesh => build((k) => binSolid(k, p));

// The corner radius must stay positive at the deepest inset of any profile.
if (BIN.cavityInsetLow + BIN.floorFillet >= CORNER_CENTRE) throw new Error('Bin insets exceed the corner');
