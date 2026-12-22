# Costs

How [`src/lib/cost.ts`](../src/lib/cost.ts) estimates a print and
[`src/lib/shop.ts`](../src/lib/shop.ts) the order it competes with.

## Printing

Nothing is sliced in the browser. Rates per cm³ of model were fitted to slices
made with Bambu Studio 2.9 (0.20 mm Standard, Bambu PLA Basic, 0.4 nozzle):

| Part | P1S | A1 |
|---|---|---|
| 1×1 bin | 22.9 g, 36 min | 23.6 g, 50 min |
| nine 1×1 bins | 205 g, 4 h 1 min | 212 g, 4 h 18 min |
| 2×1 bin / with a 12 mm tab | 38 g, 49 min / 42 g, 57 min | 39 g, 61 min / 43 g, 71 min |
| 2×2 bin | 59 g, 70 min | 61 g, 85 min |
| 4×4 bin | 164 g, 2 h 57 min | 169 g, 3 h 10 min |
| handle | 13 g, 38 min | 13 g, 51 min |
| glue-in tab, 1 unit / ten of them | 3 g, 14 min / 28 g, 58 min | not sliced |
| grid tile, 179 × 218 | 30 g, 65 min | 31 g, 71 min |
| five of them stacked | 148 g, 6 h 6 min | 153 g, 6 h 35 min |

The estimate follows the P1S; tests keep it within 5 % in weight and 13 % in
time. These are the slicer's predictions, not timed prints. Loose strips use the
rates of the tiles and were not sliced.

- A plate takes as many pieces as fit with 5 between them. Each print adds
  6.25 minutes for heating and levelling.
- Power is a plain average. Bambu's wiki gives about 105 W for the P1S and 95 W
  for the A1 with PLA; the default is 100.
- The default electricity price, 0.37 €/kWh, is the BDEW average for German
  households in 2026.
- Wear is 0 by default, because any number would be a guess. Failed prints and
  labour are left out.

## Ordering

Prices, shipping and the free-shipping limit are copied by hand from Auer's shop
in its private-customer view, VAT included. They do not update themselves: check
them now and then and change the date in `SHOP.checked`.

The only quantity discount is a full pallet. The six standard colours cost the
same; no price for other colours was found, so that surcharge is an input.
Shipping is counted once per order, though the shop says it can vary.
