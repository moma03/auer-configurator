import { useTranslation } from 'react-i18next';
import { describePrints } from '../../i18n/readme';
import { useNumberFormat } from '../../i18n/format';
import { drawerSize, planProblem } from '../../i18n/plan';
import { piecesOf, type DrawerParams, type PlanResult } from '../../lib/drawer/plan';
import type { StackParams } from '../../lib/drawer/stack';
import { Facts } from '../Facts';

interface DrawerResultsProps {
  drawer: DrawerParams;
  plan: PlanResult | null;
  stack: StackParams;
}

/** What the plan came to: cells and lost space per drawer, the tiles to print, or why it failed. */
export function DrawerResults({ drawer, plan, stack }: DrawerResultsProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  if (!plan) return null;
  if (!plan.ok) {
    return (
      <p role="alert" className="m-0 text-base text-warn">
        {planProblem(t, plan, drawer.drawers.length)}
      </p>
    );
  }
  const { drawers } = plan.plan;
  const groups = piecesOf(plan.plan);
  const several = drawers.length > 1;
  const turned = groups.filter((group) => group.turnedOnBed).map((group) => group.label);
  return (
    <div className="flex flex-col gap-4">
      {drawers.map(({ drawer: size, cellsX, cellsY, margins }, i) => (
        <div key={i}>
          <Facts
            rows={[{
              label: several ? `#${i + 1} · ${drawerSize(t, fmt, size)}` : t('drawer.gridSize'),
              value: t('drawer.cells', { x: fmt(cellsX), y: fmt(cellsY) }),
            }]}
          />
          <p className="m-0 mt-1 flex gap-2 text-sm text-muted">
            {Object.values(margins).some((margin) => margin > 0) && (
              <span aria-hidden className="mt-1 h-3 w-3 shrink-0 rounded-sm bg-lost" />
            )}
            {t('drawer.margins', {
              left: fmt(margins.left),
              right: fmt(margins.right),
              front: fmt(margins.front),
              back: fmt(margins.back),
            })}
          </p>
        </div>
      ))}
      <div>
        <h3 className="m-0 mb-2 font-display text-lg font-semibold">{t('drawer.tiles')}</h3>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {groups.map((group) => (
            <li key={group.label} className="flex gap-3">
              <span className="w-6 shrink-0 font-display text-lg font-semibold leading-snug text-accent">{group.label}</span>
              <span className="min-w-0 text-base">
                {t('drawer.tileLine', { count: group.quantity, width: fmt(group.printWidth), depth: fmt(group.printDepth) })}
                <span className="block text-sm text-muted">
                  {t('drawer.prints', { list: describePrints(t, group, stack) })}
                  {several && ` · ${t('drawer.usedIn', { list: [...new Set(group.placements.map((at) => `#${at.drawer + 1}`))].join(', ') })}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {turned.length > 0 && (
        <p role="note" className="m-0 text-sm text-warn">
          {t('drawer.turned', { list: turned.join(', ') })}
        </p>
      )}
    </div>
  );
}
