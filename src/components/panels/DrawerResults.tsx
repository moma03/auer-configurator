import { useTranslation } from 'react-i18next';
import { describePrints } from '../../i18n/readme';
import { useNumberFormat } from '../../i18n/format';
import type { PlanResult } from '../../lib/drawer/plan';
import type { StackParams } from '../../lib/drawer/stack';
import { Facts } from '../Facts';

interface DrawerResultsProps {
  plan: PlanResult | null;
  stack: StackParams;
}

/** What the plan came to: cells, leftover space, the tiles to print, or why it failed. */
export function DrawerResults({ plan, stack }: DrawerResultsProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  if (!plan) return null;
  if (!plan.ok) {
    return (
      <p role="alert" className="m-0 text-base text-warn">
        {plan.reason === 'drawer-too-small' ? t('drawer.tooSmall') : t('drawer.bedTooSmall')}
      </p>
    );
  }
  const { plan: p } = plan;
  return (
    <div className="flex flex-col gap-4">
      <Facts
        rows={[
          { label: t('drawer.cells', { x: fmt(p.cellsX), y: fmt(p.cellsY) }), value: t('drawer.tilesCount', { count: p.groups.reduce((n, g) => n + g.placements.length, 0) }) },
        ]}
      />
      <p className="m-0 flex gap-2 text-sm text-muted">
        {Object.values(p.margins).some((margin) => margin > 0) && (
          <span aria-hidden className="mt-1 h-3 w-3 shrink-0 rounded-sm bg-lost" />
        )}
        {t('drawer.margins', {
          left: fmt(p.margins.left),
          right: fmt(p.margins.right),
          front: fmt(p.margins.front),
          back: fmt(p.margins.back),
        })}
      </p>
      <div>
        <h3 className="m-0 mb-2 font-display text-lg font-semibold">{t('drawer.tiles')}</h3>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {p.groups.map((group) => (
            <li key={group.label} className="flex gap-3">
              <span className="w-6 shrink-0 font-display text-lg font-semibold leading-snug text-accent">{group.label}</span>
              <span className="min-w-0 text-base">
                {t('drawer.tileLine', { count: group.placements.length, width: fmt(group.printWidth), depth: fmt(group.printDepth) })}
                <span className="block text-sm text-muted">
                  {t('drawer.prints', { list: describePrints(t, group.placements.length, stack) })}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {p.turnedOnBed && (
        <p role="note" className="m-0 text-sm text-warn">
          {t('drawer.turned')}
        </p>
      )}
    </div>
  );
}
