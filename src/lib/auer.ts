/**
 * Every dimension the parts share, in millimetres.
 *
 * Measured from reference models of the Auer insert boxes (1×1, 2×2, 3×2 and
 * 4×4) - see docs/dimensions.md. All four follow one rule: the profile below is
 * constant and only the footprint grows, by PITCH per unit.
 *
 * "Inset" is the distance from the pitch line (the edge of the 52 mm cell)
 * towards the middle of the bin.
 */

/** Grid pitch: the footprint of one unit. */
export const PITCH = 52;

/**
 * Plan-view corners are arcs around one shared centre, this far in from both
 * pitch lines. The radius at any level is therefore CORNER_CENTRE - inset.
 */
export const CORNER_CENTRE = 5;

export const BIN = {
  /** Full-size bin without feet. */
  fullHeight: 60.4,
  /** How far a stacked bin sinks into the rim of the one below. */
  stackOverlap: 4,
  floor: 1.8,
  floorFillet: 0.5,
  /** Outside: bottom edge, foot of the wall, top of the wall, rim. */
  bottomInset: 1.75,
  bottomChamfer: 0.2,
  wallInsetLow: 1.55,
  wallInsetHigh: 1.5,
  /** The rim flares out to the pitch line between these depths below the top. */
  flareStart: 6,
  flareEnd: 4.5,
  /** Inside: wall, then the ledge a stacked bin rests on, then the rim. */
  cavityInsetLow: 2.948,
  cavityInsetHigh: 2.898,
  ledgeInset: 1.48,
  rimInset: 1.4,
  rimChamferInset: 1.2,
  rimChamfer: 0.346,
} as const;

/** Press-in foot: four of them lock a bin onto the grid. */
export const FOOT = {
  /** Centre of the foot, in from both pitch lines. */
  inset: 6.4,
  holeRadius: 1.5,
  holeChamfer: 0.2,
  headRadius: 3.45,
  headHeight: 2,
  headChamferHeight: 0.7,
  headTipRadius: 3.045,
  pegLength: 1.8,
  pegRadius: 1.42,
  pegTipRadius: 1.23,
  pegTipLength: 0.35,
  /** Three crush ribs make the press fit. */
  ribOffset: 1.075,
  ribRadius: 0.5,
  /**
   * Foot height of the injection-moulded original: 63 mm overall (Auer's data
   * sheet) minus the 60.4 mm body. Anything below a stacked bin must clear it.
   */
  originalHeadHeight: 2.6,
} as const;

/** Grid ribs run beside the feet, so a bin is held by its own two ribs. */
export const RIB = {
  width: 2,
  /** Near face of the rib, from the pitch line: foot edge + 0.3 clearance. */
  nearFace: 10.15,
  footClearance: 0.3,
} as const;

/** Height of one storey: what stacking a full-size bin adds. */
export const STACK_STEP = BIN.fullHeight - BIN.stackOverlap;

/** Bin height (without feet) that adds `fraction` of a full storey. */
export const heightForStorey = (fraction: number) => STACK_STEP * fraction + BIN.stackOverlap;
