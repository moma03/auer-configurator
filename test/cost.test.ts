import { beforeAll, describe, expect, it } from 'vitest';
import { drawerJob, orderingPaysFrom, pieceJob, piecesPerBed, printCost, type PrintJob } from '../src/lib/cost';
import { piecesOf, planDrawers } from '../src/lib/drawer/plan';
import { buildTilePrint } from '../src/lib/drawer/stack';
import { loadKernel } from '../src/lib/geometry/kernel';
import { buildBin } from '../src/lib/parts/bin';
import { buildInsert, insertSize } from '../src/lib/parts/insert';
import { buildHandle } from '../src/lib/parts/handle';
import { DEFAULTS } from '../src/lib/settings';
import { offerFor, orderCost, SHOP } from '../src/lib/shop';

beforeAll(async () => { await loadKernel(); });

const bed = { width: 256, depth: 256 };
const binJob = (x: number, y: number, height: number, tab: boolean, quantity = 1): PrintJob => {
  const volume = (enabled: boolean) =>
    buildBin({ ...DEFAULTS.bin, unitsX: x, unitsY: y, height, tab: { ...DEFAULTS.bin.tab, enabled } }).volume;
  const tabVolume = tab ? volume(true) - volume(false) : 0;
  return pieceJob({ kind: 'bin', size: [x * 52, y * 52], height, volume: volume(tab), tabVolume, feet: false }, quantity, bed);
};
const insertJob = (unitsX: number, labelWidth: number, quantity = 1): PrintJob => {
  const p = { ...DEFAULTS.insert, unitsX, labelWidth };
  const { length, depth, height } = insertSize(p);
  return pieceJob({ kind: 'insert', size: [length, depth], height, volume: buildInsert(p).volume, feet: false }, quantity, bed);
};
const within = (value: number, target: number, share: number) => {
  expect(value).toBeGreaterThan(target * (1 - share));
  expect(value).toBeLessThan(target * (1 + share));
};

describe('estimate against Bambu Studio (P1S, 0.20 mm Standard, PLA Basic)', () => {
  it.each([
    ['1×1', () => binJob(1, 1, 60.4, false), 22.91, 36.5],
    ['nine 1×1', () => binJob(1, 1, 60.4, false, 9), 205.4, 240.9],
    ['low 1×1', () => binJob(1, 1, 32.2, false), 14.53, 26],
    ['2×1', () => binJob(2, 1, 60.4, false), 38.16, 49.3],
    ['2×1 with tab', () => binJob(2, 1, 60.4, true), 41.76, 56.5],
    ['2×2', () => binJob(2, 2, 60.4, false), 58.95, 70.3],
    ['4×2', () => binJob(4, 2, 60.4, false), 100.5, 110.4],
    ['4×4', () => binJob(4, 4, 60.4, false), 164.2, 176.8],
    ['handle', () => pieceJob({ kind: 'handle', size: [52, 52], height: 58, volume: buildHandle(DEFAULTS.handle).volume, feet: false }, 1, bed), 13.07, 37.5],
    ['glue-in tab 1', () => insertJob(1, 12), 2.89, 14.2],
    ['ten of them', () => insertJob(1, 12, 10), 28.06, 58.1],
    ['glue-in tab 2', () => insertJob(2, 12), 6.03, 17.3],
    ['glue-in tab 4, tall label', () => insertJob(4, 24), 17.75, 31.6],
  ] as [string, () => PrintJob, number, number][])('%s', (_, make, grams, minutes) => {
    const job = make();
    within(job.grams, grams, 0.05);
    within(job.minutes, minutes, 0.13);
  });

  it('a stack of five tiles', () => {
    const result = planDrawers(DEFAULTS.drawer);
    if (!result.ok) throw new Error(result.reason);
    const [group] = result.plan.groups;
    const { volume } = buildTilePrint(group, DEFAULTS.drawer, 1, DEFAULTS.stack).tiles;
    const job = drawerJob([{ ...group, quantity: 5 }], [volume], DEFAULTS.stack);
    expect(job.prints).toBe(1);
    within(job.grams, 148.3, 0.05);
    within(job.minutes, 366, 0.05);
    expect(drawerJob([{ ...group, quantity: 5 }], [volume], { ...DEFAULTS.stack, enabled: false }).prints).toBe(5);
    expect(piecesOf(result.plan).length).toBeGreaterThan(0);
  });
});

describe('costs', () => {
  it('adds up filament, power and wear', () => {
    const cost = printCost({ grams: 500, minutes: 600, prints: 1 }, { ...DEFAULTS.cost, filament: 20, electricity: 0.4, watts: 100, wear: 0.1 });
    expect(cost.filament).toBeCloseTo(10);
    expect(cost.kwh).toBeCloseTo(1);
    expect(cost.total).toBeCloseTo(10 + 0.4 + 1);
    expect(printCost({ grams: 1, minutes: 60, prints: 1 }, { ...DEFAULTS.cost, speed: 50 }).minutes).toBe(120);
  });

  it('fills the bed, and never plans less than one piece', () => {
    expect(piecesPerBed(52, 52, bed)).toBe(16);
    expect(piecesPerBed(400, 52, bed)).toBe(1);
    expect(binJob(1, 1, 60.4, false, 17).prints).toBe(2);
  });
});

describe('ordering', () => {
  it('finds the pallet price, however large the pallet', () => {
    const offer = offerFor({ unitsX: 1, unitsY: 1 })!;
    expect(orderingPaysFrom((n) => n * 0.37, (n) => orderCost(offer, n, 0).total)).toBe(11_550);
  });

  it('finds the original in either orientation, and only if it exists', () => {
    expect(offerFor({ unitsX: 3, unitsY: 2 })?.article).toBe('SB E 23');
    expect(offerFor({ unitsX: 2, unitsY: 3 })?.article).toBe('SB E 23');
    for (const [unitsX, unitsY] of [[0.5, 1], [4, 4], [2, 4]]) expect(offerFor({ unitsX, unitsY })).toBeNull();
  });

  it('adds shipping until the order is large enough, and the surcharge per piece', () => {
    const offer = offerFor({ unitsX: 1, unitsY: 1 })!;
    expect(orderCost(offer, 10, 0).total).toBeCloseTo(4.5 + SHOP.shipping);
    expect(orderCost(offer, 10, 0.1).total).toBeCloseTo(5.5 + SHOP.shipping);
    expect(orderCost(offer, 1000, 0)).toMatchObject({ shipping: 0, total: 450 });
    expect(orderCost(offer, offer.pallet.pieces, 0).unit).toBe(offer.pallet.price);
  });

  it('finds the quantity from which ordering stays cheaper', () => {
    expect(orderingPaysFrom((n) => n, (n) => 8.5 + n / 2)).toBe(18);
    expect(orderingPaysFrom((n) => n * 0.4, (n) => 8 + n * 0.45)).toBeNull();
  });
});
