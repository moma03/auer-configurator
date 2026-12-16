import { useMemo, useSyncExternalStore } from 'react';

/** Colours for the 3D scene, read from the same CSS variables as the page. */
export interface Palette {
  accent: string;
  grid: string;
  outline: string;
  interface: string;
  /** Space no bin can use. */
  lost: string;
  /** Accent tints for groups of tiles: equal tiles look equal. */
  tints: string[];
}

type Rgb = [number, number, number];

const channels = (name: string): Rgb => {
  const parts = getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).map(Number);
  return parts.length === 3 && parts.every(Number.isFinite) ? (parts as Rgb) : [128, 128, 128];
};

const mix = (a: Rgb, b: Rgb, amount: number): Rgb => a.map((v, i) => v + (b[i] - v) * amount) as Rgb;
const hex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

const TINTS = [0, 0.45, 0.7, 0.2, 0.85, 0.58];

const query = '(prefers-color-scheme: dark)';
const subscribe = (notify: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};
const snapshot = () => window.matchMedia(query).matches;

export function usePalette(): Palette {
  const dark = useSyncExternalStore(subscribe, snapshot, () => false);
  // `dark` is only the trigger: the colours themselves come from the CSS.
  return useMemo(() => {
    void dark;
    const accent = channels('--accent');
    const grey = channels('--edge');
    const ink = channels('--ink');
    const stage = channels('--stage');
    return {
      accent: hex(accent),
      grid: hex(channels('--grid')),
      outline: hex(mix(ink, stage, 0.35)),
      interface: hex(mix(ink, stage, 0.25)),
      lost: hex(channels('--lost')),
      tints: TINTS.map((amount) => hex(mix(accent, grey, amount))),
    };
  }, [dark]);
}
