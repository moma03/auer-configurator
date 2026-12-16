import { FOOT } from '../auer';
import { build, type Kernel, type PartMesh, type Solid } from '../geometry/kernel';
import { CIRCLE } from '../geometry/shapes';

const SPACING = 10;
const FEET_PER_PART = 4;

/** One foot, head on the bed and peg up: prints without supports. */
export function footSolid(k: Kernel): Solid {
  const { headHeight, headChamferHeight, headRadius, headTipRadius } = FOOT;
  const { pegLength, pegRadius, pegTipLength, pegTipRadius, ribOffset, ribRadius } = FOOT;
  const cylinder = (height: number, low: number, high: number, z: number) =>
    k.Manifold.cylinder(height, low, high, CIRCLE).translate(0, 0, z);

  const straight = pegLength - pegTipLength;
  // Parts overlap by `o` so that the union has no merely touching faces.
  const o = 0.2;
  const ribs = [30, 150, 270].map((degrees) =>
    k.Manifold.cylinder(straight + o, ribRadius, ribRadius, CIRCLE / 2)
      .translate(ribOffset, 0, headHeight - o)
      .rotate(0, 0, degrees));

  return k.Manifold.union([
    cylinder(headChamferHeight, headTipRadius, headRadius, 0),
    cylinder(headHeight - headChamferHeight, headRadius, headRadius, headChamferHeight),
    cylinder(straight + o, pegRadius, pegRadius, headHeight - o),
    cylinder(pegTipLength, pegRadius, pegTipRadius, headHeight + straight),
    ...ribs,
  ]);
}

/** Feet for `parts` bins or handles, four each, laid out in a square-ish block. */
export function buildFeet(parts = 1): PartMesh {
  const count = parts * FEET_PER_PART;
  const columns = Math.ceil(Math.sqrt(count));
  return build((k) => {
    const foot = footSolid(k);
    return k.Manifold.union(Array.from({ length: count }, (_, i) =>
      foot.translate((i % columns) * SPACING, Math.floor(i / columns) * SPACING, 0)));
  });
}
