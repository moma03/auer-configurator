import { FOOT, PITCH, RIB } from '../auer';
import type { Kernel, Shape, Vec2 } from '../geometry/kernel';
import { CIRCLE, filletConcave, polygon, rect, roundedRect } from '../geometry/shapes';
import { JOINT_REACH, type Side, type TileShape } from './plan';

/**
 * Outline of one tile. A tile is the same shape at every height, so it is
 * designed flat and extruded - which is also what makes stacked printing work.
 *
 * Coordinates: the origin is the lower left corner of the first full cell.
 */

const HALF = PITCH / 2;

const TILE = {
  frame: 2.4,
  outerCorner: 3,
  fillet: 3,
  /** Solid strip on each side of a cut; ends 0.3 short of the feet. */
  cutBar: 2.65,
  /** Gap between two tiles, per side. */
  cutGap: 0.1,
  /** Dovetail: half widths at the cut and at the tip. */
  neck: 1.7,
  tip: 2.5,
  jointGap: 0.15,
  /** Material around a socket; trimmed to clear the feet. */
  padReach: 5.5,
  padHalfWidth: 5,
} as const;

/**
 * Mount for a 3.5 mm countersunk wood screw. It sits where the two ribs nearest
 * a corner cross, in the middle between four possible feet, so no bin - not even
 * a half one - is in its way.
 */
export const SCREW = {
  /** From both pitch lines: half of a half cell. */
  inset: HALF / 2,
  padRadius: 5.5,
  holeRadius: 2.05,
  /** Room for a 7 mm head, slightly sunk: the bins rest on top of the ribs. */
  headRadius: 3.75,
  /** 90° head: as deep as it is wide. */
  headDepth: 1.7,
} as const;

interface Extent {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const overhang = (side: Side) => (side.cut ? 0 : side.margin + (side.halfCell ? HALF : 0));

/** Tile edges in tile coordinates, at the pitch line where it is cut. */
function extentOf(s: TileShape): Extent {
  return {
    x0: -overhang(s.left),
    y0: -overhang(s.front),
    x1: s.cellsX * PITCH + overhang(s.right),
    y1: s.cellsY * PITCH + overhang(s.back),
  };
}

/** Near edges of all ribs crossing an axis whose cells span `from`..`to`. */
function ribPositions(from: number, to: number): number[] {
  const positions: number[] = [];
  for (let cell = Math.floor(from / PITCH); cell * PITCH < to; cell++) {
    for (const start of [RIB.nearFace, PITCH - RIB.nearFace - RIB.width]) {
      const position = cell * PITCH + start;
      if (position > from && position + RIB.width < to) positions.push(position);
    }
  }
  return positions;
}

/** Where cells (full and half) begin and end, leaving out the bare margins. */
const cellSpan = (cells: number, low: Side, high: Side): [number, number] => [
  low.cut || !low.halfCell ? 0 : -HALF,
  cells * PITCH + (high.cut || !high.halfCell ? 0 : HALF),
];

interface Joint {
  /** On the pitch line, with the direction that points out of the tile. */
  at: Vec2;
  angle: number;
  knob: boolean;
}

/**
 * Joints sit every half pitch, between the feet. Knobs and sockets alternate
 * and swap over in the middle, so a side still mates after a 180° turn; the
 * middle position would contradict itself and stays empty, unless it is the
 * only one.
 */
function jointsAlong(cells: number): { offset: number; knob: boolean }[] {
  const middle = cells;
  if (cells === 1) return [{ offset: HALF, knob: true }];
  return Array.from({ length: 2 * cells - 1 }, (_, i) => i + 1)
    .filter((position) => position !== middle)
    .map((position) => {
      const mirrored = position < middle ? position : 2 * cells - position;
      return { offset: position * HALF, knob: (mirrored % 2 === 1) === position < middle };
    });
}

function jointsOf(s: TileShape): Joint[] {
  const right = jointsAlong(s.cellsY);
  const back = jointsAlong(s.cellsX);
  return [
    ...(s.right.cut ? right.map(({ offset, knob }) => ({ at: [s.cellsX * PITCH, offset] as Vec2, angle: 0, knob })) : []),
    ...(s.left.cut ? right.map(({ offset, knob }) => ({ at: [0, offset] as Vec2, angle: 180, knob: !knob })) : []),
    ...(s.back.cut ? back.map(({ offset, knob }) => ({ at: [offset, s.cellsY * PITCH] as Vec2, angle: 90, knob })) : []),
    ...(s.front.cut ? back.map(({ offset, knob }) => ({ at: [offset, 0] as Vec2, angle: 270, knob: !knob })) : []),
  ];
}

const place = (shape: Shape, joint: Joint) => shape.rotate(joint.angle).translate(joint.at);

/** Dovetail pointing in +x, from `root` inside the tile to the tip. */
const dovetail = (k: Kernel, root: number): Shape => {
  const { neck, tip } = TILE;
  return polygon(k, [[root, -neck], [0, -neck], [JOINT_REACH, -tip], [JOINT_REACH, tip], [0, neck], [root, neck]]);
};

/** Every place a foot can stand, full and half cells alike, grown by the clearance. */
function footClearance(k: Kernel, e: Extent): Shape {
  // A hair under the rib clearance, so that the circles do not touch the ribs.
  const circle = k.CrossSection.circle(FOOT.headRadius + RIB.footClearance - 0.01, CIRCLE);
  const centres = (from: number, to: number) => {
    const result: number[] = [];
    for (let i = Math.round(from / HALF); (i + 1) * HALF <= to; i++) {
      result.push(i * HALF + FOOT.inset, (i + 1) * HALF - FOOT.inset);
    }
    return result;
  };
  const xs = centres(e.x0, e.x1);
  const ys = centres(e.y0, e.y1);
  return k.CrossSection.union(xs.flatMap((x) => ys.map((y) => circle.translate(x, y))));
}

/** Screw positions in tile coordinates: the outer corners of the full cells. */
export function screwPositions(s: TileShape): Vec2[] {
  const ends = (cells: number) => [SCREW.inset, cells * PITCH - SCREW.inset];
  return ends(s.cellsX).flatMap((x) => ends(s.cellsY).map((y): Vec2 => [x, y]));
}

/** The outline without screw holes; `screwMounts` adds the pads for them. */
export function tileOutline(k: Kernel, s: TileShape, screwMounts = false): Shape {
  const e = extentOf(s);
  const { frame, cutBar, cutGap, padReach, padHalfWidth } = TILE;
  const union = (shapes: Shape[]) => k.CrossSection.union(shapes);

  const ribs = [
    ...ribPositions(...cellSpan(s.cellsX, s.left, s.right)).map((x) => rect(k, x, e.y0, x + RIB.width, e.y1)),
    ...ribPositions(...cellSpan(s.cellsY, s.front, s.back)).map((y) => rect(k, e.x0, y, e.x1, y + RIB.width)),
  ];
  const bar = (side: Side) => (side.cut ? cutBar : frame);
  const border = [
    rect(k, e.x0, e.y0, e.x0 + bar(s.left), e.y1),
    rect(k, e.x1 - bar(s.right), e.y0, e.x1, e.y1),
    rect(k, e.x0, e.y0, e.x1, e.y0 + bar(s.front)),
    rect(k, e.x0, e.y1 - bar(s.back), e.x1, e.y1),
  ];

  const joints = jointsOf(s);
  const pad = rect(k, -padReach, -padHalfWidth, 0, padHalfWidth);
  const pads = joints.filter((j) => !j.knob).map((j) => place(pad, j));

  const screwPads = screwMounts
    ? screwPositions(s).map((at) => k.CrossSection.circle(SCREW.padRadius, CIRCLE).translate(at))
    : [];

  // The tile proper: drawer corners rounded, cut sides square and set back.
  const gap = (side: Side) => (side.cut ? cutGap : 0);
  const body = rect(k, e.x0 + gap(s.left), e.y0 + gap(s.front), e.x1 - gap(s.right), e.y1 - gap(s.back));
  const reach = (side: Side) => (side.cut ? 4 * TILE.outerCorner : 0);
  const round: Extent = {
    x0: e.x0 - reach(s.left), y0: e.y0 - reach(s.front), x1: e.x1 + reach(s.right), y1: e.y1 + reach(s.back),
  };
  const rounded = polygon(k, roundedRect(round.x1 - round.x0, round.y1 - round.y0, TILE.outerCorner))
    .translate((round.x0 + round.x1) / 2, (round.y0 + round.y1) / 2);

  let outline = filletConcave(union([...ribs, ...border, ...pads, ...screwPads]), TILE.fillet)
    .subtract(footClearance(k, { x0: 0, y0: 0, x1: s.cellsX * PITCH, y1: s.cellsY * PITCH }))
    .intersect(body)
    .intersect(rounded);

  const knobs = joints.filter((j) => j.knob).map((j) => place(dovetail(k, -1), j));
  if (knobs.length) outline = outline.add(union(knobs));

  // A socket is the neighbour's knob, entering against this side's direction.
  const socket = dovetail(k, -1).offset(TILE.jointGap, 'Miter').rotate(180);
  const sockets = joints.filter((j) => !j.knob).map((j) => place(socket, j));
  if (sockets.length) outline = outline.subtract(union(sockets));
  return outline;
}

/** Lower left corner of the printed outline, relative to the tile's first cell. */
export const tileOrigin = (s: TileShape): Vec2 => [-overhang(s.left), -overhang(s.front)];

export const tileSize = (s: TileShape): Vec2 => {
  const e = extentOf(s);
  return [e.x1 - e.x0, e.y1 - e.y0];
};
