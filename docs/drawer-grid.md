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
border at the drawer wall, so the grid cannot slide.

A tile has the same outline at every height. The usual design with a wide foot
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

## Stacked printing

Identical tiles are printed on top of each other in one job.

- **Empty layer:** a gap of one print layer. The next tile is laid onto air just
  above the previous one, bonds weakly and snaps off. The gap must equal the
  layer height, and the rib height should be a multiple of it.
- **Other material:** the gap is filled with a layer that does not stick, such as
  PETG between PLA. It comes as a second STL in the same position.

Only identical tiles are stacked. Different ones would leave borders hanging over
open windows.

Not verified on a print: joint clearance, and how well stacks separate.
