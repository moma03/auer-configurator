import { BIN, FOOT, PITCH } from '../auer';
import { build, type Kernel, type PartMesh, type Solid, type Vec3 } from '../geometry/kernel';
import { atHeight, cellOutline, loft } from '../geometry/shapes';
import { footCentres, footHole } from './bin';

/**
 * Lifting handle: a U, open side down, on a base the size of a bin. It is glued
 * into one cell of a base plate so that the plate can be lifted off with
 * everything standing on it.
 */
export interface HandleParams {
  /** Width in units; the grip runs along it. The depth is always one unit. */
  unitsX: number;
  /** Overall height. Must stay below the bins for the next layer to sit flat. */
  height: number;
  /** Front-to-back size of the grip. */
  gripDepth: number;
  footHoles: boolean;
}

export const HANDLE_LIMITS = {
  unitsX: { min: 1, max: 3, step: 1 },
  height: { min: 35, max: 150 },
  gripDepth: { min: 10, max: 30 },
} as const;

const HANDLE = {
  base: 4,
  thickness: 8,
  /** Edge chamfer of the grip, for the fingers. */
  chamfer: 2.5,
  bend: 10,
  bendSteps: 12,
  /** Leg to base: how much wider the leg starts, and over what height. */
  flare: 3,
  holeDepth: FOOT.pegLength + 0.2,
  wallGap: 0.5,
} as const;

/** Clearance under the grip and between the legs: the room for fingers. */
export function handleOpening(p: HandleParams) {
  return {
    width: p.unitsX * PITCH - 2 * (BIN.wallInsetLow + HANDLE.wallGap + HANDLE.thickness),
    height: p.height - HANDLE.base - HANDLE.thickness,
  };
}

/** Chamfered cross-section of the grip, `u` across its thickness, `v` its depth. */
function section(thickness: number, depth: number): [u: number, v: number][] {
  const u = thickness / 2;
  const v = depth / 2;
  const c = HANDLE.chamfer;
  return [[u, v - c], [u - c, v], [-u + c, v], [-u, v - c], [-u, -v + c], [-u + c, -v], [u - c, -v], [u, -v + c]];
}

/** The grip as one sweep: up the left leg, round the bend, across and down. */
function grip(k: Kernel, p: HandleParams): Solid {
  const { base, thickness, bend, bendSteps, flare, wallGap } = HANDLE;
  const leg = p.unitsX * PITCH / 2 - BIN.wallInsetLow - wallGap - thickness / 2;
  const top = p.height - thickness / 2;

  // `angle` turns the path from straight up (0) over the top to down (180°);
  // `widen` thickens the foot of the leg, inwards and to both sides only.
  const ring = (x: number, z: number, angle: number, widen = 0): Vec3[] => {
    const inward = -Math.sign(x) * (widen / 2);
    return section(thickness + widen, p.gripDepth + 2 * widen).map(([u, v]): Vec3 => [
      x + inward + u * Math.cos(angle),
      v,
      z - u * Math.sin(angle),
    ]);
  };

  const rings: Vec3[][] = [ring(-leg, base / 2, 0, flare), ring(-leg, base, 0, flare), ring(-leg, base + flare, 0)];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= bendSteps; i++) {
      const turn = (i / bendSteps) * (Math.PI / 2);
      const angle = side < 0 ? turn : turn + Math.PI / 2;
      rings.push(ring(
        side * (leg - bend) - bend * Math.cos(angle),
        top - bend + bend * Math.sin(angle),
        angle,
      ));
    }
  }
  rings.push(ring(leg, base + flare, Math.PI), ring(leg, base, Math.PI, flare), ring(leg, base / 2, Math.PI, flare));
  return loft(k, rings);
}

export function handleSolid(k: Kernel, p: HandleParams): Solid {
  const width = p.unitsX * PITCH;
  const base = loft(k, [
    atHeight(cellOutline(width, PITCH, BIN.bottomInset), 0),
    atHeight(cellOutline(width, PITCH, BIN.wallInsetLow), BIN.bottomChamfer),
    atHeight(cellOutline(width, PITCH, BIN.wallInsetLow), HANDLE.base),
  ]);
  const handle = base.add(grip(k, p));
  if (!p.footHoles) return handle;
  const hole = footHole(k, HANDLE.holeDepth);
  return handle.subtract(k.Manifold.union(footCentres(width, PITCH).map(([x, y]) => hole.translate(x, y, 0))));
}

export const buildHandle = (p: HandleParams): PartMesh => build((k) => handleSolid(k, p));
