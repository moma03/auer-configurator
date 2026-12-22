import { build, type Kernel, type PartMesh, type Shape, type Solid } from '../geometry/kernel';
import { CIRCLE } from '../geometry/shapes';
import { isStrip, type DrawerParams, type PieceGroup, type StripShape, type TileShape } from './plan';
import { stripOutline } from './strip';
import { SCREW, screwPositions, tileOrigin, tileOutline } from './tile';

/**
 * Stacked printing: identical tiles printed on top of each other in one job and
 * snapped apart afterwards. Either one layer is left empty between them, so they
 * barely bond, or that layer is printed in a material that does not stick.
 */
export type Separation = 'gap' | 'interface';

export interface StackParams {
  enabled: boolean;
  separation: Separation;
  /** Thickness of the gap or interface; one or two print layers. */
  gap: number;
  /** Most tiles in one print. */
  maxTiles: number;
}

export const STACK_LIMITS = {
  gap: { min: 0.1, max: 0.6, step: 0.05 },
  maxTiles: { min: 2, max: 30 },
} as const;

/** Tiles per print for one group: full stacks first, the rest in a last one. */
export function printsFor(quantity: number, stack: StackParams): number[] {
  const perPrint = stack.enabled ? stack.maxTiles : 1;
  const full = Math.floor(quantity / perPrint);
  const rest = quantity % perPrint;
  return [...Array<number>(full).fill(perPrint), ...(rest ? [rest] : [])];
}

/** Narrower strips would topple in a stack and are printed one by one. */
const MIN_STACK_WIDTH = 10;

export type AnyShape = TileShape | StripShape;

export const printsOf = ({ shape, quantity }: Pick<PieceGroup<AnyShape>, 'shape' | 'quantity'>, stack: StackParams): number[] =>
  printsFor(quantity, isStrip(shape) && Math.min(shape.width, shape.depth) < MIN_STACK_WIDTH ? { ...stack, enabled: false } : stack);

export interface TilePrint {
  tiles: PartMesh;
  /** Separating layers, to be printed in the other material. */
  interface: PartMesh | null;
}

type TileParams = Pick<DrawerParams, 'height' | 'screwMounts'>;

/** Full-width material left between the two cones of a stacked tile's hole. */
const SCREW_NECK = 0.6;

/** Cutter for one screw hole. `relief` widens the underside as well, over that height. */
function screwHole(k: Kernel, height: number, relief: number): Solid {
  const { holeRadius, headRadius, headDepth } = SCREW;
  const cone = (low: number, high: number, from: number, to: number) =>
    k.Manifold.cylinder(to - from, low, high, CIRCLE).translate(0, 0, from);
  // The ends reach past the tile without changing the size at its surfaces.
  const parts = [
    cone(holeRadius, holeRadius, -1, height + 1),
    cone(holeRadius, headRadius, height - headDepth, height),
    cone(headRadius, headRadius, height, height + 1),
  ];
  if (relief > 0) parts.push(cone(headRadius, holeRadius, 0, relief), cone(headRadius, headRadius, -1, 0));
  return k.Manifold.union(parts);
}

/**
 * A tile or strip, its lower left corner at the origin. In a stack, the underside would
 * start over the open countersink of the tile below, so there the hole narrows
 * from below too and carries itself.
 */
function pieceSolid(k: Kernel, shape: AnyShape, { height, screwMounts }: TileParams, stacked: boolean): Solid {
  if (isStrip(shape)) return stripOutline(k, shape).extrude(height);
  const [x, y] = tileOrigin(shape);
  const plain = tileOutline(k, shape, screwMounts).extrude(height);
  if (!screwMounts) return plain.translate(-x, -y, 0);
  const relief = stacked ? Math.min(SCREW.headDepth, height - SCREW.headDepth - SCREW_NECK) : 0;
  const hole = screwHole(k, height, relief);
  return plain
    .subtract(k.Manifold.union(screwPositions(shape).map(([hx, hy]) => hole.translate(hx, hy, 0))))
    .translate(-x, -y, 0);
}

/** The layer between two tiles: their outline, open where the countersinks are. */
function interfaceOutline(k: Kernel, shape: AnyShape, screwMounts: boolean): Shape {
  if (isStrip(shape)) return stripOutline(k, shape);
  const [x, y] = tileOrigin(shape);
  const outline = tileOutline(k, shape, screwMounts);
  const heads = screwPositions(shape).map((at) => k.CrossSection.circle(SCREW.headRadius, CIRCLE).translate(at));
  return (screwMounts ? outline.subtract(k.CrossSection.union(heads)) : outline).translate(-x, -y);
}

const repeat = (k: Kernel, solid: Solid, count: number, step: number, from = 0): Solid =>
  k.Manifold.union(Array.from({ length: count }, (_, i) => solid.translate(0, 0, from + i * step)));

/** One print of `count` tiles, with the drawer's lower left corner at the origin. */
export function buildTilePrint(
  group: { shape: AnyShape },
  tile: TileParams,
  count: number,
  stack: Pick<StackParams, 'gap' | 'separation'>,
): TilePrint {
  const step = tile.height + stack.gap;
  return {
    tiles: build((k) => repeat(k, pieceSolid(k, group.shape, tile, count > 1), count, step)),
    interface: count > 1 && stack.separation === 'interface'
      ? build((k) => repeat(k, interfaceOutline(k, group.shape, tile.screwMounts).extrude(stack.gap), count - 1, step, tile.height))
      : null,
  };
}
