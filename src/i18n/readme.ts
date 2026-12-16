import type { TFunction } from 'i18next';
import type { DrawerParams, DrawerPlan } from '../lib/drawer/plan';
import { printsFor, type StackParams } from '../lib/drawer/stack';
import type { NumberFormat } from './format';

/** "2 × 5 tiles, 1 × 2 tiles": how a group is printed. */
export function describePrints(t: TFunction, quantity: number, stack: StackParams): string {
  const counts = new Map<number, number>();
  for (const tiles of printsFor(quantity, stack)) counts.set(tiles, (counts.get(tiles) ?? 0) + 1);
  return [...counts]
    .map(([tiles, times]) => t('drawer.printEntry', { times, tiles: t('drawer.tilesCount', { count: tiles }) }))
    .join(', ');
}

/** The layout as a text map: back row first, one letter per tile, ' for turned ones. */
export function layoutMap(plan: DrawerPlan): string {
  const cell = new Map<string, string>();
  for (const group of plan.groups) {
    for (const at of group.placements) cell.set(`${at.column}:${at.row}`, group.label + (at.rotated ? "'" : ''));
  }
  const width = Math.max(...[...cell.values()].map((text) => text.length)) + 1;
  const lines: string[] = [];
  for (let row = plan.rows - 1; row >= 0; row--) {
    let line = '';
    for (let column = 0; column < plan.columns; column++) line += (cell.get(`${column}:${row}`) ?? '').padEnd(width);
    lines.push(line.trimEnd());
  }
  return lines.join('\n');
}

/** The printing notes inside the ZIP, in the page's language. */
export function drawerReadme(
  t: TFunction,
  fmt: NumberFormat,
  drawer: DrawerParams,
  plan: DrawerPlan,
  stack: StackParams,
): string {
  const stacked = stack.enabled && stack.maxTiles > 1;
  const tiles = plan.groups.reduce((sum, group) => sum + group.placements.length, 0);
  const gap = fmt(stack.gap, 2);
  const lines = [
    t('readme.title', { width: fmt(drawer.width), depth: fmt(drawer.depth) }),
    '',
    t('readme.summary', { x: fmt(plan.cellsX), y: fmt(plan.cellsY), tiles, play: fmt(drawer.play) }),
    '',
    t('readme.files'),
    `- ${t('readme.fileTile')}`,
    ...(stacked ? [`- ${t('readme.fileStack')}`] : []),
    ...(stacked && stack.separation === 'interface' ? [`- ${t('readme.fileInterface')}`] : []),
    '',
    t('readme.tiles'),
    ...plan.groups.map((group) =>
      `- ${t('readme.tileLine', {
        label: group.label,
        count: group.placements.length,
        width: fmt(group.printWidth),
        depth: fmt(group.printDepth),
        list: describePrints(t, group.placements.length, stack),
      })}`),
    '',
    t('readme.layout'),
    '',
    ...layoutMap(plan).split('\n').map((line) => `    ${line}`),
    '',
    stacked ? t(stack.separation === 'gap' ? 'readme.stackGap' : 'readme.stackInterface', { gap }) : t('readme.single'),
    t('readme.noSupports'),
    ...(drawer.screwMounts ? [t('readme.screws', { height: fmt(drawer.height) })] : []),
    t('readme.test'),
    '',
  ];
  return lines.join('\n');
}
