import { build, type Kernel, type PartMesh, type Shape, type Solid } from '../geometry/kernel';
import type { TileGroup, TileShape } from './plan';
import { tileOrigin, tileOutline } from './tile';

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

export interface TilePrint {
  tiles: PartMesh;
  /** Separating layers, to be printed in the other material. */
  interface: PartMesh | null;
}

const outlineAtOrigin = (k: Kernel, shape: TileShape): Shape => {
  const [x, y] = tileOrigin(shape);
  return tileOutline(k, shape).translate(-x, -y);
};

const repeat = (k: Kernel, solid: Solid, count: number, step: number, from = 0): Solid =>
  k.Manifold.union(Array.from({ length: count }, (_, i) => solid.translate(0, 0, from + i * step)));

/** One print of `count` tiles, with the drawer's lower left corner at the origin. */
export function buildTilePrint(
  group: Pick<TileGroup, 'shape'>,
  height: number,
  count: number,
  stack: Pick<StackParams, 'gap' | 'separation'>,
): TilePrint {
  const step = height + stack.gap;
  return {
    tiles: build((k) => repeat(k, outlineAtOrigin(k, group.shape).extrude(height), count, step)),
    interface: count > 1 && stack.separation === 'interface'
      ? build((k) => repeat(k, outlineAtOrigin(k, group.shape).extrude(stack.gap), count - 1, step, height))
      : null,
  };
}
