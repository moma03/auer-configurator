import { Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNumberFormat } from '../../i18n/format';
import { DRAWER_LIMITS, type DrawerSize } from '../../lib/drawer/plan';
import { NumberField } from '../fields/NumberField';
import { Stepper } from '../fields/Stepper';

interface DrawerSizesProps {
  drawers: DrawerSize[];
  onChange: (drawers: DrawerSize[]) => void;
}

/** The drawers to fill. A single one gets sliders; several are kept compact. */
export function DrawerSizes({ drawers, onChange }: DrawerSizesProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const several = drawers.length > 1;
  const { size, count: countLimits } = DRAWER_LIMITS;

  return (
    <>
      {drawers.map((drawer, i) => {
        const set = (patch: Partial<DrawerSize>) => onChange(drawers.map((d, j) => (j === i ? { ...d, ...patch } : d)));
        const name = t('drawer.numbered', { number: i + 1 });
        return (
          <div key={i} role="group" aria-label={name} className={several ? 'border-b border-rule pb-4' : undefined}>
            {several && (
              <div className="mb-1 flex items-center justify-between">
                <h3 className="m-0 font-display text-lg font-semibold">{name}</h3>
                <button
                  type="button"
                  className="flex h-11 w-11 items-center justify-center rounded hover:bg-field"
                  aria-label={t('drawer.remove', { name })}
                  onClick={() => onChange(drawers.filter((_, j) => j !== i))}
                >
                  <X size={18} aria-hidden />
                </button>
              </div>
            )}
            <div className={several ? 'grid grid-cols-2 gap-4' : 'flex flex-col gap-4'}>
              <NumberField label={t('drawer.width')} value={drawer.width} onChange={(width) => set({ width })} min={size.min} max={size.max} step={1} unit="mm" slider={!several} />
              <NumberField label={t('drawer.depth')} value={drawer.depth} onChange={(depth) => set({ depth })} min={size.min} max={size.max} step={1} unit="mm" slider={!several} />
            </div>
            <div className="mt-4">
              <Stepper
                label={t('drawer.count')}
                value={drawer.count}
                onChange={(count) => set({ count })}
                min={countLimits.min}
                max={countLimits.max}
                step={1}
                display={(value) => fmt(value, 0)}
              />
            </div>
          </div>
        );
      })}
      {drawers.length < DRAWER_LIMITS.drawers.max && (
        <button
          type="button"
          className="btn border border-edge hover:bg-field"
          onClick={() => onChange([...drawers, { ...drawers[drawers.length - 1], count: 1 }])}
        >
          <Plus size={18} aria-hidden />
          {t('drawer.add')}
        </button>
      )}
    </>
  );
}
