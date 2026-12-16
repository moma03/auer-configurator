import { useMemo } from 'react';
import { planDrawer, type PlanResult } from '../lib/drawer/plan';
import { buildTilePrint, printsFor, type TilePrint } from '../lib/drawer/stack';
import type { PartMesh } from '../lib/geometry/kernel';
import { buildBin } from '../lib/parts/bin';
import { buildHandle } from '../lib/parts/handle';
import type { Settings } from '../lib/settings';

/** A build that may have thrown: the message is shown in the preview instead. */
export type Built<T> = { ok: true; value: T } | { ok: false; message: string };

function attempt<T>(make: () => T): Built<T> {
  try {
    return { ok: true, value: make() };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

export type DrawerView = 'assembled' | 'print';

/** Count 1 builds use neither, so a stack change must not rebuild the tiles. */
const SINGLE = { gap: 0.2, separation: 'gap' } as const;

export interface Parts {
  bin: Built<PartMesh> | null;
  handle: Built<PartMesh> | null;
  plan: PlanResult | null;
  /** One mesh per tile group, in plan order. */
  tiles: Built<PartMesh[]> | null;
  /** The largest stack of the first group. */
  print: Built<TilePrint> | null;
}

/** Builds only the part on show, from the given settings. Cheap parts first. */
export function useParts(settings: Settings, ready: boolean, view: DrawerView): Parts {
  const { part, bin, drawer, stack, handle } = settings;
  const { height, screwMounts } = drawer;

  const binMesh = useMemo(
    () => (ready && part === 'bin' ? attempt(() => buildBin(bin)) : null),
    [ready, part, bin],
  );
  const handleMesh = useMemo(
    () => (ready && part === 'handle' ? attempt(() => buildHandle(handle)) : null),
    [ready, part, handle],
  );
  const plan = useMemo(() => (part === 'drawer' ? planDrawer(drawer) : null), [part, drawer]);

  const tiles = useMemo(
    () =>
      ready && plan?.ok
        ? attempt(() => plan.plan.groups.map((group) => buildTilePrint(group, { height, screwMounts }, 1, SINGLE).tiles))
        : null,
    [ready, plan, height, screwMounts],
  );
  const print = useMemo(() => {
    if (!ready || !plan?.ok || view !== 'print') return null;
    const group = plan.plan.groups[0];
    const count = printsFor(group.placements.length, stack)[0] ?? 1;
    return attempt(() => buildTilePrint(group, { height, screwMounts }, count, stack));
  }, [ready, plan, view, height, screwMounts, stack]);

  return { bin: binMesh, handle: handleMesh, plan, tiles, print };
}
