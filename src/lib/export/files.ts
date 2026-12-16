import { strToU8, zipSync } from 'fflate';
import type { DrawerParams, DrawerPlan } from '../drawer/plan';
import { buildTilePrint, printsFor, type StackParams } from '../drawer/stack';
import type { PartMesh } from '../geometry/kernel';
import type { BinParams } from '../parts/bin';
import type { HandleParams } from '../parts/handle';
import { toStl } from './stl';

export interface ExportFile {
  name: string;
  data: Uint8Array<ArrayBuffer>;
  type: string;
}

const stlFile = (name: string, mesh: PartMesh): ExportFile =>
  ({ name: `${name}.stl`, data: toStl(mesh), type: 'model/stl' });

/** 1.5 → "1.5", 60.40 → "60.4": short and safe in file names. */
const num = (value: number) => String(Math.round(value * 100) / 100);

export const binFile = (p: BinParams, mesh: PartMesh) =>
  stlFile(`auer-bin-${num(p.unitsX)}x${num(p.unitsY)}-h${num(p.height)}${p.tab.enabled ? `-tab${num(p.tab.labelWidth)}` : ''}`, mesh);

export const handleFile = (p: HandleParams, mesh: PartMesh) =>
  stlFile(`auer-handle-${num(p.unitsX)}x1-h${num(p.height)}`, mesh);

export const feetFile = (mesh: PartMesh, count: number) => stlFile(`auer-feet-x${count}`, mesh);

/**
 * Everything needed to print one drawer: an STL per distinct print plus
 * `readme`, the caller's (translated) printing notes. Equal prints are listed
 * once, with the number of times to print them in the file name.
 */
export function drawerZip(p: DrawerParams, plan: DrawerPlan, stack: StackParams, readme: string): ExportFile {
  const entries: Record<string, Uint8Array> = { 'README.txt': strToU8(readme) };
  for (const group of plan.groups) {
    const counts = new Map<number, number>();
    for (const tiles of printsFor(group.placements.length, stack)) counts.set(tiles, (counts.get(tiles) ?? 0) + 1);
    for (const [tiles, times] of counts) {
      const print = buildTilePrint(group, p.height, tiles, stack);
      const name = `tile-${group.label}${tiles > 1 ? `-stack${tiles}` : ''}-print${times}x`;
      entries[`${name}.stl`] = toStl(print.tiles);
      if (print.interface) entries[`${name}-interface.stl`] = toStl(print.interface);
    }
  }
  return {
    name: `auer-drawer-${num(p.width)}x${num(p.depth)}.zip`,
    data: new Uint8Array(zipSync(entries, { level: 6 })),
    type: 'application/zip',
  };
}

export function download(file: ExportFile) {
  const url = URL.createObjectURL(new Blob([file.data], { type: file.type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // Give the browser time to start reading the blob before it is released.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
