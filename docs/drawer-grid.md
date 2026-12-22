# Drawer grid

How [`src/lib/drawer/`](../src/lib/drawer) turns a drawer size into printable
tiles. `plan.ts` is arithmetic only, `tile.ts` draws one tile, `stack.ts` piles
them up for printing.

## Grid

Ribs 2 wide run 10.15 from every pitch line, 0.3 beside the feet. Each bin is
held by its own two ribs per direction, between its feet - so nothing is needed
on the pitch lines, and that is where tiles can be cut.

The foot pattern repeats every 26 mm. Half-size bins therefore fit anywhere on
the grid, and a half cell can use up leftover space.

What is left between cells and drawer becomes a frame: ribs continue to a solid
border at the drawer wall, so the grid cannot slide. The preview tints this frame,
because no bin fits there.

A tile has the same outline at every height (screw holes aside). The usual design with a wide foot
and a narrow rib on top was rejected: stacked prints need a flat, identical
top and bottom.

## Splitting

Goals, in order: fewest tiles, fewest *different* tiles, similar sizes.

1. Cuts run along pitch lines only.
2. Inner pieces of an axis are all equal; the two end pieces share the rest,
   equally when the leftover is centred.
3. Both bed orientations are tried.
4. Tiles equal after a 180° turn count as one part. With a centred grid, opposite
   corners become the same part.

### Several drawers

All drawers are planned together, because tiles that are equal across drawers
end up in the same stack. Every drawer lists its layouts with the fewest tiles,
and one layout per drawer is picked so that the total of *different* tiles is
smallest. Each drawer in turn sets the tone, the others adapt, then single
drawers are improved until nothing changes; this is a heuristic, not a proof of
the optimum. No drawer gets extra tiles for the sake of sharing.

With the frame built into the tiles this shares next to nothing: the leftover
differs from drawer to drawer, so every edge tile does too. Hence the option of a
loose edge (`strip.ts`): tiles end at the last cell and depend on their cell
counts only, and the leftover is filled with separate strips. It is switched on
with the second drawer. Strips are solid up to 10 wide and ladders above that;
below 1.5 the space stays empty. Strips narrower than 10 are never stacked.

## Joints

Dovetails every 26 mm, 3.5 deep, 0.15 clearance, pushed together from above.
They fit into the gaps between feet; the material around a socket is trimmed
wherever a foot - of a full or half bin - could stand.

Knobs on one side and sockets on the other is the obvious layout, but then a
turned tile meets knob against knob and no two corners are alike. So knobs and
sockets alternate and swap over in the middle of each side, which makes the side
symmetric under a 180° turn. The middle position would contradict itself and
stays empty. A side of a single cell has only that middle position; it keeps one
joint, and such tiles are not turned.

## Screw mounts

Optional, four per tile: in the outer corners of its full cells, 13 from both
pitch lines. That is the middle between four possible feet, 9.3 from each, which
leaves room for a pad of radius 5.5 that merges with the rib crossing. The hole
takes a 3.5 countersunk wood screw with a head of up to 7, sunk about 0.25, since
bins rest on top of the ribs.

The countersink is the one exception to the constant outline. In a stack the
next tile would start over an open cone, so stacked tiles are countersunk from
below as well, leaving a neck of 0.6. At the default height of 3.6 that carries
itself; thinner grids leave more of a bridge there.

## Stacked printing

Identical tiles are printed on top of each other in one job.

- **Empty layer:** a gap of one print layer. The next tile is laid onto air just
  above the previous one, bonds weakly and snaps off. The gap must equal the
  layer height, and the rib height should be a multiple of it.
- **Other material:** the gap is filled with a layer that does not stick, such as
  PETG between PLA. It comes as a second STL in the same position.

Only identical tiles are stacked, so every tile is supported everywhere. Even a
smaller tile on a larger one would leave its borders hanging over open windows.

Not verified on a print: joint clearance, and how well stacks separate, and the screw
mounts.
