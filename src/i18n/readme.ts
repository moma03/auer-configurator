import type { TFunction } from 'i18next';
import { isStrip, piecesOf, tileCount, type DrawerParams, type GridPlan, type PieceGroup } from '../lib/drawer/plan';
import { printsOf, type AnyShape, type StackParams } from '../lib/drawer/stack';
import type { NumberFormat } from './format';
import { drawerSize } from './plan';

/** "2 × 5 tiles, 1 × 2 tiles": how a group is printed. */
export function describePrints(t: TFunction, group: PieceGroup<AnyShape>, stack: StackParams): string {
  const counts = new Map<number, number>();
  for (const tiles of printsOf(group, stack)) counts.set(tiles, (counts.get(tiles) ?? 0) + 1);
  return [...counts]
    .map(([tiles, times]) => t('drawer.printEntry', { times, tiles: t(isStrip(group.shape) ? 'drawer.stripsCount' : 'drawer.tilesCount', { count: tiles }) }))
    .join(', ');
}

/** The layout of one drawer as a text map: back row first, one letter per tile, ' for turned ones. */
export function layoutMap(plan: GridPlan, drawer: number): string {
  const cell = new Map<string, string>();
  for (const group of plan.groups) {
    for (const at of group.placements) if (at.drawer === drawer) cell.set(`${at.column}:${at.row}`, group.label + (at.rotated ? "'" : ''));
  }
  const width = Math.max(...[...cell.values()].map((text) => text.length)) + 1;
  const lines: string[] = [];
  const { rows, columns } = plan.drawers[drawer];
  for (let row = rows - 1; row >= 0; row--) {
    let line = '';
    for (let column = 0; column < columns; column++) line += (cell.get(`${column}:${row}`) ?? '').padEnd(width);
    lines.push(line.trimEnd());
  }
  return lines.join('\n');
}

/** The printing notes inside the ZIP, in the page's language. */
export function drawerReadme(
  t: TFunction,
  fmt: NumberFormat,
  drawer: DrawerParams,
  plan: GridPlan,
  stack: StackParams,
): string {
  const stacked = stack.enabled && stack.maxTiles > 1;
  const gap = fmt(stack.gap, 2);
  const lines = [
    t('readme.title'),
    '',
    t('readme.summary', { tiles: tileCount(plan), different: plan.groups.length, play: fmt(drawer.play) }),
    '',
    t('readme.files'),
    `- ${t('readme.fileTile')}`,
    ...(stacked ? [`- ${t('readme.fileStack')}`] : []),
    ...(stacked && stack.separation === 'interface' ? [`- ${t('readme.fileInterface')}`] : []),
    ...(plan.strips.length ? [`- ${t('readme.fileStrip')}`, ''] : ['']),
    t('readme.tiles'),
    ...piecesOf(plan).map((group) =>
      `- ${t('readme.tileLine', {
        label: group.label,
        count: group.quantity,
        width: fmt(group.printWidth),
        depth: fmt(group.printDepth),
        list: describePrints(t, group, stack),
      })}`),
    '',
    t('readme.layout'),
    ...plan.drawers.flatMap(({ drawer: size, cellsX, cellsY }, i) => [
      '',
      `${drawerSize(t, fmt, size)} (${t('drawer.cells', { x: fmt(cellsX), y: fmt(cellsY) })})`,
      ...layoutMap(plan, i).split('\n').map((line) => `    ${line}`),
    ]),
    '',
    stacked ? t(stack.separation === 'gap' ? 'readme.stackGap' : 'readme.stackInterface', { gap }) : t('readme.single'),
    t('readme.noSupports'),
    ...(plan.strips.length ? [t('readme.strips')] : []),
    ...(drawer.screwMounts ? [t('readme.screws', { height: fmt(drawer.height) })] : []),
    t('readme.test'),
    '',
  ];
  return lines.join('\n');
}
