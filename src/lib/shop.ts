import { BIN } from './auer';
import type { BinParams } from './parts/bin';

/**
 * Auer's own shop, as a private customer in Germany. Read by hand from the shop
 * on the date below; VAT is included everywhere. To update, open SHOP.url, choose
 * "Als Privatkunde bestellen" and compare.
 */
export const SHOP = {
  checked: '2026-12-22',
  url: 'https://www.auer-packaging.com/de/Einsatzk%C3%A4sten-f%C3%BCr-Sortimentsboxen.html',
  /** Per parcel order; the shop says it can vary with the size of the order. */
  shipping: 8.27,
  freeShippingFrom: 297.5,
} as const;

export interface Offer {
  article: string;
  price: number;
  /** A full pallet, the only quantity discount there is. */
  pallet: { pieces: number; price: number };
}

const offer = (size: number, price: number, pieces: number, palletPrice: number): Offer =>
  ({ article: `SB E ${size}`, price, pallet: { pieces, price: palletPrice } });

/** By units, shorter side first. There are no other sizes, and only one height. */
const OFFERS: Record<string, Offer> = {
  '1x1': offer(11, 0.45, 11_550, 0.3),
  '1x2': offer(12, 0.69, 5_790, 0.46),
  '1x3': offer(13, 1.01, 3_960, 0.67),
  '1x4': offer(14, 1.42, 2_820, 0.95),
  '1x5': offer(15, 1.65, 2_310, 1.11),
  '2x2': offer(22, 1.06, 2_970, 0.7),
  '2x3': offer(23, 1.51, 2_010, 1.01),
  '2x5': offer(25, 2.3, 1_200, 1.54),
  '2x6': offer(26, 2.74, 990, 1.83),
};

/** The original with this footprint, if Auer makes one. */
export const offerFor = ({ unitsX, unitsY }: Pick<BinParams, 'unitsX' | 'unitsY'>): Offer | null =>
  OFFERS[`${Math.min(unitsX, unitsY)}x${Math.max(unitsX, unitsY)}`] ?? null;

/** False if the original differs in more than colour: another height, or a tab it does not have. */
export const isLikeOriginal = (bin: BinParams) => !bin.tab.enabled && Math.abs(bin.height - BIN.fullHeight) < 0.05;

export interface Order {
  /** Per piece, surcharge included. */
  unit: number;
  goods: number;
  shipping: number;
  total: number;
}

/** `surcharge` is per piece, for a colour that costs extra. */
export function orderCost(offer: Offer, quantity: number, surcharge: number): Order {
  const unit = (quantity >= offer.pallet.pieces ? offer.pallet.price : offer.price) + surcharge;
  const goods = unit * quantity;
  const shipping = goods >= SHOP.freeShippingFrom ? 0 : SHOP.shipping;
  return { unit, goods, shipping, total: goods + shipping };
}
