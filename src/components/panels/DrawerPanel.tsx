import { useTranslation } from 'react-i18next';
import type { DrawerParams, PlanResult } from '../../lib/drawer/plan';
import { DRAWER_LIMITS } from '../../lib/drawer/plan';
import type { StackParams } from '../../lib/drawer/stack';
import { GridPicker } from '../fields/GridPicker';
import { NumberField } from '../fields/NumberField';
import { Section } from '../fields/Section';
import { Toggle } from '../fields/Toggle';
import { DrawerResults } from './DrawerResults';
import { PrinterSelect } from './PrinterSelect';
import { StackControls } from './StackControls';

interface DrawerPanelProps {
  drawer: DrawerParams;
  stack: StackParams;
  plan: PlanResult | null;
  onDrawer: (drawer: DrawerParams) => void;
  onStack: (stack: StackParams) => void;
}

export function DrawerPanel({ drawer, stack, plan, onDrawer, onStack }: DrawerPanelProps) {
  const { t } = useTranslation();
  const set = (patch: Partial<DrawerParams>) => onDrawer({ ...drawer, ...patch });

  return (
    <>
      <Section title={t('section.size')}>
        <NumberField
          label={t('drawer.width')}
          value={drawer.width}
          onChange={(width) => set({ width })}
          min={DRAWER_LIMITS.size.min}
          max={DRAWER_LIMITS.size.max}
          step={1}
          unit="mm"
          slider
        />
        <NumberField
          label={t('drawer.depth')}
          value={drawer.depth}
          onChange={(depth) => set({ depth })}
          min={DRAWER_LIMITS.size.min}
          max={DRAWER_LIMITS.size.max}
          step={1}
          unit="mm"
          slider
        />
        <Toggle label={t('drawer.halfCells')} hint={t('drawer.halfCellsHint')} checked={drawer.halfCells} onChange={(halfCells) => set({ halfCells })} />
        <div>
          <GridPicker
            label={t('drawer.align')}
            x={drawer.alignX}
            y={drawer.alignY}
            onChange={(alignX, alignY) => set({ alignX, alignY })}
            cellLabel={(x, y) => t('drawer.position', { x: t(`drawer.x.${x}`), y: t(`drawer.y.${y}`) })}
            backLabel={t('drawer.back')}
            frontLabel={t('drawer.front')}
          />
          <p className="m-0 mt-2 text-sm text-muted">{t('drawer.alignHint')}</p>
        </div>
      </Section>

      <Section title={t('drawer.mounting')}>
        <Toggle label={t('drawer.screwMounts')} hint={t('drawer.screwMountsHint')} checked={drawer.screwMounts} onChange={(screwMounts) => set({ screwMounts })} />
      </Section>

      <Section title={t('drawer.printer')}>
        <PrinterSelect bed={drawer.bed} onChange={(bed) => set({ bed })} />
      </Section>

      <Section title={t('drawer.stack')}>
        <StackControls stack={stack} onChange={onStack} />
      </Section>

      <details className="border-t border-rule py-4">
        <summary className="min-h-[44px] py-2 font-display text-xl font-semibold">{t('drawer.fine')}</summary>
        <div className="mt-2 flex flex-col gap-4">
          <NumberField
            label={t('drawer.play')}
            hint={t('drawer.playHint')}
            value={drawer.play}
            onChange={(play) => set({ play })}
            min={DRAWER_LIMITS.play.min}
            max={DRAWER_LIMITS.play.max}
            step={0.1}
            unit="mm"
            slider
          />
          <NumberField
            label={t('drawer.ribHeight')}
            value={drawer.height}
            onChange={(height) => set({ height })}
            min={DRAWER_LIMITS.height.min}
            max={DRAWER_LIMITS.height.max}
            step={DRAWER_LIMITS.height.step}
            unit="mm"
            slider
          />
        </div>
      </details>

      <Section title={t('drawer.result')}>
        <DrawerResults plan={plan} stack={stack} />
      </Section>
    </>
  );
}
