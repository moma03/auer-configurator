import type { PartMesh, Vec3 } from '../../lib/geometry/kernel';

/** One solid in the scene. */
export interface SceneItem {
  /** Same mesh object = same GPU geometry, so equal tiles are built once. */
  mesh: PartMesh;
  /** CSS colour. */
  colour: string;
  /** Where the mesh's own origin ends up. */
  position: Vec3;
  /** Half a turn, seen from above, about this point of the mesh. Not turned when left out. */
  turnedAbout?: [number, number];
}

export interface SceneLine {
  points: Vec3[];
  closed?: boolean;
  colour: string;
}

/** A see-through rectangle lying flat, from one corner to the opposite one. */
export interface SceneArea {
  from: [number, number];
  to: [number, number];
  z: number;
  colour: string;
}

export interface SceneLabel {
  text: string;
  position: Vec3;
}

/** Thin lines on the floor, every `pitch` mm from `origin`, around whatever is in the scene. */
export interface SceneGrid {
  origin: [number, number];
  pitch: number;
  colour: string;
}

/** What the stage shows. It knows nothing about bins or drawers. */
export interface Scene {
  /** The camera refits when this changes (and when the size changes a lot). */
  key: string;
  items: SceneItem[];
  grid?: SceneGrid;
  lines?: SceneLine[];
  areas?: SceneArea[];
  labels?: SceneLabel[];
  /** Dark outlines on sharp edges: clearer, but costly for many triangles. */
  edges?: boolean;
}
