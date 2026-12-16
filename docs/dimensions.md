# Dimensions

Where the numbers in [`src/lib/auer.ts`](../src/lib/auer.ts) come from, and the
decisions built on them. All values are millimetres.

## Method

Four insert-box models found online (1×1, 2×2, 3×2, 4×4, full height), one
press-in foot and several grid plates were cut into sections and compared.
None of those files is part of this repository; only the dimensions are.

The four boxes turned out to be one rule: **wall, rim and corner are identical,
and only the footprint grows by 52 per unit.** So nothing is scaled - every size
is generated from the same profile.

## Bin profile

"Inset" is the distance from the pitch line (edge of the 52 mm cell) inwards.
`H` is the height without feet, 60.4 for a full-size bin.

| Level | Outside inset | Inside inset |
|---|---|---|
| bottom edge, z = 0 | 1.75 | |
| z = 0.2 | 1.55 | |
| floor, z = 1.8 | | 3.448, then a 0.5 fillet |
| wall at the bottom → top | 1.55 → 1.50 | 2.948 → 2.898 |
| rim flares out, H − 6 → H − 4.5 | 1.50 → 0 | |
| ledge for a stacked bin, H − 4 | | 2.898 → 1.48 |
| rim, up to H | 0 | 1.40, chamfered to 1.20 |

- The wall is 1.4 thick everywhere.
- Plan-view corners are concentric arcs: centre 5 in from both pitch lines,
  radius 5 − inset.
- A stacked bin sinks 4 into the rim, so one full storey is 56.4. A bin of
  `56.4 × n + 4` adds exactly `n` storeys: two 32.2 bins are as high as one 60.4.

## Feet

- Four holes Ø 3.0, 6.4 in from both pitch lines.
- Foot: head Ø 6.9 × 2.0, peg 1.8 long with three crush ribs.
- Auer's data sheet gives 63 overall for the original, so its feet are taken to
  be 63 − 60.4 = 2.6 high. This is inferred, not measured.

The feet are what locks a bin onto a grid: the ribs run 0.3 beside them. A bin
without feet only lies on the grid.

## Pull tab

- Flat top as deep as the label is high, + 1. Any label from 6 to 60 fits, as far
  as the bin leaves 8 open in front of it.
- The underside overhangs by 55° from the vertical. It was 45° at first, which
  prints easily but is so steep that a fingertip slides off. 60° and more is
  where slicers start adding supports. A hook or lip at the tip is not possible:
  it would start in mid-air. Not yet verified on a print.
- It sits 2.8 below the ledge, not flush with it. Flush would be easier to read,
  but the feet of a stacked bin hang 2.0 (printed) to 2.6 (original) below the
  ledge and would hit it.
- It is inside the bin because the rims of neighbouring bins touch: there is no
  room for anything outside.

## Handle

A U swept as one solid on a bin-sized base, to be glued into a cell of a base
plate. The underside is closed by default, for the largest glue area; foot holes
are an option for standing it in a grid without glue.
The height is free, but must stay below the surrounding bins.

## Verification

Generated bins against the reference models:

| Size | Volume, reference | Volume, generated | 99 % of the surface within |
|---|---|---|---|
| 1×1 | 19 854 mm³ | 19 862 mm³ | 0.003 |
| 2×2 | 51 331 mm³ | 51 337 mm³ | 0.002 |
| 3×2 | 69 501 mm³ | 69 508 mm³ | 0.002 |
| 4×4 | 127 176 mm³ | 143 490 mm³ | 0.4 |

Two deliberate differences: the references have a logo engraved in the bottom
(0.2 deep), and the 4×4 has a 1.4 floor with bosses around the foot holes. Here
the floor is 1.8 for every size.

Not verified on a print: the press fit of the feet, and the fit on original Auer
base plates.
