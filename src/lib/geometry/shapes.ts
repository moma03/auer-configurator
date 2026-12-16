import { track, type Kernel, type Shape, type Solid, type Vec2, type Vec3 } from './kernel';
import { CORNER_CENTRE } from '../auer';

/** Segments per quarter circle: 5 mm radius stays within 0.01 mm of round. */
export const QUARTER = 16;
export const CIRCLE = QUARTER * 4;

/** Counter-clockwise rounded rectangle around the origin. */
export function roundedRect(width: number, depth: number, radius: number): Vec2[] {
  const points: Vec2[] = [];
  const cx = width / 2 - radius;
  const cy = depth / 2 - radius;
  const corners: Vec2[] = [[cx, cy], [-cx, cy], [-cx, -cy], [cx, -cy]];
  corners.forEach(([x, y], corner) => {
    for (let i = 0; i <= QUARTER; i++) {
      const angle = (corner + i / QUARTER) * (Math.PI / 2);
      points.push([x + radius * Math.cos(angle), y + radius * Math.sin(angle)]);
    }
  });
  return points;
}

/** Outline of a bin level: the cell shrunk by `inset`, corners kept concentric. */
export const cellOutline = (width: number, depth: number, inset: number): Vec2[] =>
  roundedRect(width - 2 * inset, depth - 2 * inset, CORNER_CENTRE - inset);

export const atHeight = (outline: readonly Vec2[], z: number): Vec3[] =>
  outline.map(([x, y]) => [x, y, z]);

/**
 * Closed solid through a series of convex rings with matching point counts,
 * each ring counter-clockwise seen from the end of the path.
 */
export function loft(k: Kernel, rings: readonly Vec3[][]): Solid {
  const n = rings[0].length;
  const triangles: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let i = 0; i < n; i++) {
      const a = r * n + i;
      const b = r * n + ((i + 1) % n);
      triangles.push(a, b, b + n, a, b + n, a + n);
    }
  }
  const last = (rings.length - 1) * n;
  for (let i = 1; i + 1 < n; i++) {
    triangles.push(0, i + 1, i, last, last + i, last + i + 1);
  }
  const mesh = new k.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(rings.flat(2)),
    triVerts: new Uint32Array(triangles),
  });
  return track(new k.Manifold(mesh));
}

export const polygon = (k: Kernel, points: readonly Vec2[]): Shape =>
  track(new k.CrossSection([points as Vec2[]]));

/** Extrudes a YZ polygon along X, centred on x. */
export function extrudeAlongX(k: Kernel, yz: Vec2[], x: number, length: number): Solid {
  return polygon(k, yz)
    .extrude(length)
    .translate(0, 0, -length / 2)
    .rotate(90, 0, 90)
    .translate(x, 0, 0);
}

export function rect(k: Kernel, x0: number, y0: number, x1: number, y1: number): Shape {
  return k.CrossSection.square([x1 - x0, y1 - y0]).translate(x0, y0);
}

/** Rounds concave corners only; gaps narrower than 2 × radius fill up. */
export function filletConcave(shape: Shape, radius: number): Shape {
  return shape.offset(radius, 'Miter').offset(-radius, 'Round', 2, CIRCLE);
}
