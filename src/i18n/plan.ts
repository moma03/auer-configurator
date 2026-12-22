import type { TFunction } from 'i18next';
import { tileCount, type DrawerParams, type GridPlan, type PlanResult } from '../lib/drawer/plan';
import type { NumberFormat } from './format';

/** "560 × 430 mm", with "2 × " in front if there are several. */
export const drawerSize = (t: TFunction, fmt: NumberFormat, { width, depth, count }: DrawerParams['drawers'][number]) =>
  t(count > 1 ? 'drawer.sizeTimes' : 'drawer.size', { count, width: fmt(width), depth: fmt(depth) });

/** One line on what the plan came to. */
export function planSummary(t: TFunction, fmt: NumberFormat, plan: GridPlan): string {
  const strips = plan.strips.reduce((sum, group) => sum + group.quantity, 0);
  const tiles = t('drawer.tilesCount', { count: tileCount(plan) }) + (strips ? ` + ${t('drawer.stripsCount', { count: strips })}` : '');
  if (plan.drawers.length === 1 && plan.drawers[0].count === 1) {
    return `${t('drawer.cells', { x: fmt(plan.drawers[0].cellsX), y: fmt(plan.drawers[0].cellsY) })} · ${tiles}`;
  }
  const drawers = t('drawer.drawersCount', { count: plan.drawers.reduce((sum, d) => sum + d.count, 0) });
  return `${drawers} · ${tiles} · ${t('drawer.differentCount', { count: plan.groups.length })}`;
}

/** Why there is no plan, naming the drawer if there are several. */
export function planProblem(t: TFunction, plan: Extract<PlanResult, { ok: false }>, drawers: number): string {
  const reason = t(plan.reason === 'drawer-too-small' ? 'drawer.tooSmall' : 'drawer.bedTooSmall');
  return drawers > 1 ? `${t('drawer.numbered', { number: plan.drawer + 1 })}: ${reason}` : reason;
}
