/** True if a part of this footprint lies flat on the bed, turned or not. */
export function fitsBed(width: number, depth: number, bed: { width: number; depth: number }): boolean {
  return (width <= bed.width && depth <= bed.depth) || (width <= bed.depth && depth <= bed.width);
}
