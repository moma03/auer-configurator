import { useMemo } from 'react';
import { mostPrinted, piecesOf, planDrawers, type PlanResult } from '../lib/drawer/plan';
import { buildTilePrint, printsOf, type TilePrint } from '../lib/drawer/stack';
import type { PartMesh } from '../lib/geometry/kernel';
import { buildBin } from '../lib/parts/bin';
import { buildInsert, buildInstalledInsert, originalFor } from '../lib/parts/insert';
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

/** The glue-in tab as printed, and at its place in the bin it is made for. */
export interface InsertMeshes {
  printed: PartMesh;
  installed: PartMesh;
  bin: PartMesh;
}

export interface Parts {
  bin: Built<PartMesh> | null;
  /** The bin's share that is pull tab, in mm³: it prints with sparse infill. */
  tabVolume: number;
  insert: Built<InsertMeshes> | null;
  handle: Built<PartMesh> | null;
  plan: PlanResult | null;
  /** One mesh per group of tiles and strips, in the order of `piecesOf`. */
  tiles: Built<PartMesh[]> | null;
  /** The largest stack of the tile printed most often. */
  print: Built<TilePrint> | null;
}

/** Builds only the part on show, from the given settings. Cheap parts first. */
export function useParts(settings: Settings, ready: boolean, view: DrawerView): Parts {
  const { part, bin, insert, drawer, stack, handle } = settings;
  const { height, screwMounts } = drawer;

  const binMesh = useMemo(
    () => (ready && part === 'bin' ? attempt(() => buildBin(bin)) : null),
    [ready, part, bin],
  );
  const tabVolume = useMemo(
    () => (binMesh?.ok && bin.tab.enabled
      ? binMesh.value.volume - buildBin({ ...bin, tab: { ...bin.tab, enabled: false } }).volume
      : 0),
    [binMesh, bin],
  );
  const insertMeshes = useMemo(
    () => (ready && part === 'insert'
      ? attempt(() => ({ printed: buildInsert(insert), installed: buildInstalledInsert(insert), bin: buildBin(originalFor(insert)) }))
      : null),
    [ready, part, insert],
  );
  const handleMesh = useMemo(
    () => (ready && part === 'handle' ? attempt(() => buildHandle(handle)) : null),
    [ready, part, handle],
  );
  const plan = useMemo(() => (part === 'drawer' ? planDrawers(drawer) : null), [part, drawer]);

  const tiles = useMemo(
    () =>
      ready && plan?.ok
        ? attempt(() => piecesOf(plan.plan).map((group) => buildTilePrint(group, { height, screwMounts }, 1, SINGLE).tiles))
        : null,
    [ready, plan, height, screwMounts],
  );
  const print = useMemo(() => {
    if (!ready || !plan?.ok || view !== 'print') return null;
    const group = mostPrinted(plan.plan);
    const count = printsOf(group, stack)[0] ?? 1;
    return attempt(() => buildTilePrint(group, { height, screwMounts }, count, stack));
  }, [ready, plan, view, height, screwMounts, stack]);

  return { bin: binMesh, tabVolume, insert: insertMeshes, handle: handleMesh, plan, tiles, print };
}
