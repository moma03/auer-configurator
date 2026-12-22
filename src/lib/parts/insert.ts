import { BIN, PITCH } from '../auer';
import { build, type Kernel, type PartMesh, type Solid, type Vec2 } from '../geometry/kernel';
import { extrudeAlongX, polygon, roundedRect } from '../geometry/shapes';
import { BIN_LIMITS, labelWidthRange, TAB, type BinParams } from './bin';

/**
 * The pull tab as a part of its own, to be glued into a bought bin.
 *
 * Printed upside down, label side on the bed. Nothing overhangs that way, so
 * unlike the tab of a printed bin it can have a lip for the fingers.
 */
export interface InsertParams {
  /** Width of the bin wall it goes on, in units. */
  unitsX: number;
  labelWidth: number;
  /** As long as the wall allows, or `length`. */
  full: boolean;
  length: number;
}

/** The originals come in one height; one unit deep is the tightest of them. */
const originalBin = (unitsX: number): BinParams => ({
  unitsX, unitsY: 1, height: BIN.fullHeight, footHoles: false,
  tab: { enabled: false, labelWidth: BIN_LIMITS.labelWidth.min, span: 'full', length: BIN_LIMITS.tabLength.min },
});
const labels = labelWidthRange(originalBin(1));
if (!labels) throw new Error('No tab fits the original bin');

export const INSERT_LIMITS = {
  unitsX: { min: 1, max: 6, step: 1 },
  labelWidth: labels,
  length: BIN_LIMITS.tabLength,
} as const;

const INSERT = {
  deck: 1.8,
  /** Glued to the wall. */
  plate: 1.6,
  plateHeight: 16,
  /** Between plate and deck, where the pull is greatest. */
  brace: 3,
  lip: 1.6,
  lipHeight: 4,
  lipChamfer: 0.5,
  gusset: 1.6,
  /** Share of the depth the gussets reach. */
  gussetReach: 0.6,
  /** Play at each end. */
  play: 0.25,
  /** Clears the corners of the cavity, whose radius is 2.1. */
  corner: 2.4,
} as const;

/** How far the top of the tab lies below the rim: clear of the feet of a stacked bin. */
export const INSERT_DEPTH = BIN.stackOverlap + TAB.drop;

export const maxInsertLength = (unitsX: number) =>
  Math.floor((unitsX * PITCH - 2 * BIN.cavityInsetLow - 2 * INSERT.play) * 10) / 10;

/** Length and depth of the tab; the height is that of the plate. */
export function insertSize(p: InsertParams) {
  const longest = maxInsertLength(p.unitsX);
  return {
    length: p.full ? longest : Math.min(p.length, longest),
    depth: p.labelWidth + TAB.labelMargin,
    height: INSERT.plateHeight,
  };
}

/** As printed: label side down at z = 0, plate at the front, centred on the origin. */
export function insertSolid(k: Kernel, p: InsertParams): Solid {
  const { deck, plate, plateHeight, brace, lip, lipHeight, lipChamfer: c, gusset, gussetReach, corner } = INSERT;
  const { length, depth } = insertSize(p);
  const wall = -depth / 2;
  const tip = depth / 2;

  const profile: Vec2[] = [
    [wall, 0], [tip, 0],
    [tip, lipHeight - c], [tip - c, lipHeight], [tip - lip + c, lipHeight], [tip - lip, lipHeight - c], [tip - lip, deck],
    [wall + plate + brace, deck], [wall + plate, deck + brace],
    [wall + plate, plateHeight], [wall, plateHeight],
  ];
  // One gusset at each end and about one per unit in between.
  const triangle: Vec2[] = [[wall, deck / 2], [wall + depth * gussetReach, deck / 2], [wall + depth * gussetReach, deck], [wall + plate, plateHeight], [wall, plateHeight]];
  const fields = Math.max(1, Math.round(length / PITCH));
  const gussets = Array.from({ length: fields + 1 }, (_, i) =>
    extrudeAlongX(k, triangle, -length / 2 + gusset / 2 + (i * (length - gusset)) / fields, gusset));

  const outline = polygon(k, roundedRect(length, depth, corner)).extrude(plateHeight);
  return k.Manifold.union([extrudeAlongX(k, profile, 0, length), ...gussets]).intersect(outline);
}

export const buildInsert = (p: InsertParams): PartMesh => build((k) => insertSolid(k, p));

/** Where the tab ends up, relative to a bin centred on the origin. */
export const buildInstalledInsert = (p: InsertParams): PartMesh => build((k) =>
  insertSolid(k, p)
    .rotate(0, 180, 0)
    .translate(0, -PITCH / 2 + BIN.cavityInsetHigh + insertSize(p).depth / 2, BIN.fullHeight - INSERT_DEPTH));

/** The bought bin, for the preview. */
export const originalFor = (p: InsertParams): BinParams => originalBin(p.unitsX);

const GAUGE = {
  length: 15,
  /** Bridge over the rim. */
  bridge: 3,
  outerLeg: 2,
  outerReach: 6,
  /** Gap to the rim outside. */
  gap: 0.3,
  /** The inner leg passes the ledge and stands on the tab, whatever its depth. */
  innerFrom: BIN.cavityInsetLow + 0.4,
  innerTo: 8.5,
  pieces: 2,
  spacing: 5,
} as const;

/** Hook over the rim whose inner leg ends exactly where the top of the tab belongs. Lies on its side. */
export function gaugeSolid(k: Kernel): Solid {
  const { length, bridge, outerLeg, outerReach, gap, innerFrom, innerTo } = GAUGE;
  // Inset from the outside of the rim, and height above the rim.
  return polygon(k, [
    [-gap - outerLeg, -outerReach], [-gap, -outerReach], [-gap, 0], [innerFrom, 0],
    [innerFrom, -INSERT_DEPTH], [innerTo, -INSERT_DEPTH], [innerTo, bridge], [-gap - outerLeg, bridge],
  ]).extrude(length);
}

/** Two hooks, one for each end of the tab. */
export const buildGauges = (): PartMesh => build((k) =>
  k.Manifold.union(Array.from({ length: GAUGE.pieces }, (_, i) =>
    gaugeSolid(k).translate(i * (GAUGE.innerTo + GAUGE.gap + GAUGE.outerLeg + GAUGE.spacing), 0, 0))));
