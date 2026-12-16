import type { PartMesh } from '../geometry/kernel';

const HEADER = 80;
const BYTES_PER_TRIANGLE = 50;

/** Binary STL, in millimetres, Z up, standing on z = 0 as it is printed. */
export function toStl(mesh: PartMesh): Uint8Array<ArrayBuffer> {
  const triangles = mesh.indices.length / 3;
  const buffer = new ArrayBuffer(HEADER + 4 + triangles * BYTES_PER_TRIANGLE);
  const view = new DataView(buffer);
  view.setUint32(HEADER, triangles, true);

  const corner = (t: number, i: number) => mesh.indices[t * 3 + i] * 3;
  const p = mesh.positions;
  for (let t = 0; t < triangles; t++) {
    const [a, b, c] = [corner(t, 0), corner(t, 1), corner(t, 2)];
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...normal) || 1;

    let offset = HEADER + 4 + t * BYTES_PER_TRIANGLE;
    const write = (value: number) => {
      view.setFloat32(offset, value, true);
      offset += 4;
    };
    normal.forEach((n) => write(n / length));
    for (const vertex of [a, b, c]) for (let axis = 0; axis < 3; axis++) write(p[vertex + axis]);
  }
  return new Uint8Array(buffer);
}
