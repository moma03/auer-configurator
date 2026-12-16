import { useTranslation } from 'react-i18next';
import { useNumberFormat } from '../../i18n/format';
import { STACK_LIMITS, type Separation, type StackParams } from '../../lib/drawer/stack';
import { NumberField } from '../fields/NumberField';
import { Segmented } from '../fields/Segmented';
import { Stepper } from '../fields/Stepper';
import { Toggle } from '../fields/Toggle';

interface StackControlsProps {
  stack: StackParams;
  onChange: (stack: StackParams) => void;
}

const SEPARATIONS: Separation[] = ['gap', 'interface'];

/** Stacked printing: tiles on top of each other, snapped apart afterwards. */
export function StackControls({ stack, onChange }: StackControlsProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const set = (patch: Partial<StackParams>) => onChange({ ...stack, ...patch });

  return (
    <>
      <Toggle label={t('drawer.stack')} hint={t('drawer.stackHint')} checked={stack.enabled} onChange={(enabled) => set({ enabled })} />
      {stack.enabled && (
        <>
          <Segmented
            label={t('drawer.separation')}
            value={stack.separation}
            onChange={(separation) => set({ separation })}
            options={SEPARATIONS.map((value) => ({ value, label: t(`drawer.separations.${value}`) }))}
          />
          <p className="m-0 -mt-2 text-sm text-muted">
            {stack.separation === 'gap' ? t('drawer.gapHint') : t('drawer.interfaceHint')}
          </p>
          <NumberField
            label={t('drawer.gap')}
            value={stack.gap}
            onChange={(gap) => set({ gap })}
            min={STACK_LIMITS.gap.min}
            max={STACK_LIMITS.gap.max}
            step={STACK_LIMITS.gap.step}
            unit="mm"
            slider
          />
          <Stepper
            label={t('drawer.maxTiles')}
            value={stack.maxTiles}
            onChange={(maxTiles) => set({ maxTiles })}
            min={STACK_LIMITS.maxTiles.min}
            max={STACK_LIMITS.maxTiles.max}
            step={1}
            display={(value) => fmt(value, 0)}
          />
        </>
      )}
    </>
  );
}
