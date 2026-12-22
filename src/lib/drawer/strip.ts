import type { Kernel, Shape } from '../geometry/kernel';
import { filletConcave, rect } from '../geometry/shapes';
import type { StripShape } from './plan';

/** Up to this width a strip is solid; a frame would leave no useful opening. */
const SOLID = 10;
const BAR = 2.4;
/** Distance between cross bars, about half a cell like the ribs. */
const BAR_SPACING = 26;

/** A strip that fills the space beside the grid: a ladder, or solid if narrow. Lower left corner at the origin. */
export function stripOutline(k: Kernel, { width, depth }: StripShape): Shape {
  const body = rect(k, 0, 0, width, depth);
  if (Math.min(width, depth) <= SOLID) return body;
  const bars = (length: number) => {
    const fields = Math.max(1, Math.round(length / BAR_SPACING));
    return Array.from({ length: fields + 1 }, (_, i) => (i * (length - BAR)) / fields);
  };
  const lengthwise = width >= depth;
  const xs = lengthwise ? bars(width) : [0, width - BAR];
  const ys = lengthwise ? [0, depth - BAR] : bars(depth);
  const ladder = k.CrossSection.union([
    ...xs.map((x) => rect(k, x, 0, x + BAR, depth)),
    ...ys.map((y) => rect(k, 0, y, width, y + BAR)),
  ]);
  return filletConcave(ladder, 2).intersect(body);
}
