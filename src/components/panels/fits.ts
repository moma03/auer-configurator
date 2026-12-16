/** True if a part of this footprint lies flat on the bed, turned or not. */
export function fitsBed(width: number, depth: number, bed: { width: number; depth: number }): boolean {
  return (width <= bed.width && depth <= bed.depth) || (width <= bed.depth && depth <= bed.width);
}

/** PLA, in g/cm³. */
const PLA_DENSITY = 1.24;

/** Weight in grams of a part of `volume` mm³. */
export const weightInGrams = (volume: number) => (volume / 1000) * PLA_DENSITY;
