import { describe, expect, it } from 'vitest';
import { DRAWER_LIMITS } from '../src/lib/drawer/plan';
import { BIN_LIMITS, maxTabLength } from '../src/lib/parts/bin';
import { parseCount, parseNumber } from '../src/components/fields/parseNumber';
import { cloneSettings, DEFAULTS, fromQuery, toQuery, type Settings } from '../src/lib/settings';

const changed = (): Settings => {
  const s = cloneSettings(DEFAULTS);
  s.part = 'drawer';
  s.bin = { unitsX: 3.5, unitsY: 2, height: 41.6, footHoles: false,
    tab: { enabled: true, labelWidth: 18, span: 'right', length: 30 } };
  s.insert = { unitsX: 3, labelWidth: 18, full: false, length: 60 };
  s.drawer = { drawers: [{ width: 612.5, depth: 400, count: 1 }, { width: 300, depth: 450, count: 3 }], play: 2, halfCells: true, looseEdge: true, alignX: 'left', alignY: 'back',
    height: 4.4, screwMounts: true, bed: { width: 180, depth: 180 } };
  s.stack = { enabled: false, separation: 'interface', gap: 0.25, maxTiles: 8 };
  s.handle = { unitsX: 2, height: 50, gripDepth: 18, footHoles: false };
  s.cost = { quantity: 40, filament: 19.5, electricity: 0.29, watts: 80, speed: 90, wear: 0.2, surcharge: 0.05 };
  return s;
};

describe('settings link', () => {
  it('leaves the address bar empty for the defaults', () => {
    expect(toQuery(DEFAULTS)).toBe('');
    expect(fromQuery('')).toEqual(DEFAULTS);
  });

  it('writes only what differs', () => {
    const s = cloneSettings(DEFAULTS);
    s.bin.unitsX = 3;
    expect(toQuery(s)).toBe('?bw=3');
  });

  it('round-trips every setting', () => {
    const s = changed();
    expect(fromQuery(toQuery(s))).toEqual(s);
  });

  it('does not write into the defaults', () => {
    fromQuery('?bw=5&bf=0');
    expect(DEFAULTS.bin.unitsX).toBe(2);
    expect(DEFAULTS.bin.footHoles).toBe(true);
  });

  it('clamps numbers into their limits and onto their steps', () => {
    const s = fromQuery('?bw=99&bd=0&bh=1&ds=5x400_junk_1x2x3x4&pw=99999&sm=1000&sg=0.33&hw=2.4&dr=3.5');
    expect(s.bin.unitsX).toBe(BIN_LIMITS.units.max);
    expect(s.bin.unitsY).toBe(BIN_LIMITS.units.min);
    expect(s.bin.height).toBe(BIN_LIMITS.height.min);
    expect(s.drawer.drawers).toEqual([{ width: DRAWER_LIMITS.size.min, depth: 400, count: 1 }]);
    expect(s.drawer.bed.width).toBe(DRAWER_LIMITS.bed.max);
    expect(s.stack.maxTiles).toBe(30);
    expect(s.stack.gap).toBe(0.35);
    expect(s.handle.unitsX).toBe(2);
    expect(s.drawer.height).toBe(3.6);
  });

  it('keeps the tab shorter than the width of the bin', () => {
    const s = fromQuery('?bw=1&tl=500');
    expect(s.bin.tab.length).toBe(maxTabLength(1));
  });

  it('ignores junk and keeps the rest', () => {
    const s = fromQuery('?part=toaster&bw=abc&bd=&bf=maybe&bs=up&ax=north&zzz=1&bh=Infinity&dh=1&&=&%E0%A4%A');
    expect(s.part).toBe('bin');
    expect(s.bin).toEqual(DEFAULTS.bin);
    expect(s.drawer.alignX).toBe('centre');
    expect(s.drawer.halfCells).toBe(true);
  });

  it('accepts a link with or without the question mark', () => {
    expect(fromQuery('part=handle').part).toBe('handle');
    expect(fromQuery('?part=handle').part).toBe('handle');
  });
});

describe('parseNumber', () => {
  it('reads both decimal separators', () => {
    expect(parseNumber('12,5')).toBe(12.5);
    expect(parseNumber(' 12.5 ')).toBe(12.5);
    expect(parseNumber('-3')).toBe(-3);
  });

  it('rejects anything else', () => {
    for (const text of ['', ' ', 'abc', '1,2,3', '1e5', '--1', '.']) expect(parseNumber(text)).toBeNull();
  });
});

describe('parseCount', () => {
  it('takes thousands separators', () => {
    const cases: [string, number][] = [['11.550', 11550], ['11,550', 11550], ['11 550', 11550], ['11550', 11550], ['1.000.000', 1e6], ['2 * 2.970', 5940], ['100', 100], ['2,6', 3]];
    for (const [text, value] of cases) expect(parseCount(text), text).toBe(value);
    expect(parseCount('abc')).toBeNull();
  });
});

describe('calculations in number fields', () => {
  it('follows the usual order and converts units', () => {
    const cases: [string, number][] = [
      ['60,4 + 2cm', 80.4], ['60.4+2 CM', 80.4], ['2 + 3 * 4', 14], ['(56 - 2) / 3', 18],
      ['3 × 5,2 cm', 156], ['0,5m - 1 in', 474.6], ['-(2 - 5)', 3], ['10 - 2 - 3', 5], ['(1cm + 2) * 2', 24],
    ];
    for (const [text, value] of cases) expect(parseNumber(text, true), text).toBeCloseTo(value, 9);
  });
  it('rejects unfinished or meaningless input', () => {
    for (const text of ['60,4 +', '(2 + 3', '2)', '2 3', '1/0', '2cm * 2cm', '4 / 2cm', 'cm', '2 cm mm', '()', '2 km'])
      expect(parseNumber(text, true), text).toBeNull();
  });
  it('takes no units where the value is a count', () => {
    expect(parseNumber('2 + 3')).toBe(5);
    expect(parseNumber('2 cm')).toBeNull();
  });
});
