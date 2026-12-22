import { useTranslation } from 'react-i18next';
import { useNumberFormat } from '../../i18n/format';
import type { Built } from '../../hooks/useParts';
import { PITCH } from '../../lib/auer';
import { pieceGrams, pieceJob, type CostParams } from '../../lib/cost';
import type { PartMesh } from '../../lib/geometry/kernel';
import { HANDLE_LIMITS, handleOpening, type HandleParams } from '../../lib/parts/handle';
import { NumberField } from '../fields/NumberField';
import { Section } from '../fields/Section';
import { Stepper } from '../fields/Stepper';
import { Toggle } from '../fields/Toggle';
import { Facts } from '../Facts';
import { CostSection } from './CostSection';
import { fitsBed } from './fits';

interface HandlePanelProps {
  handle: HandleParams;
  onChange: (handle: HandleParams) => void;
  mesh: Built<PartMesh> | null;
  bed: { width: number; depth: number };
  cost: CostParams;
  onCost: (cost: CostParams) => void;
}

export function HandlePanel({ handle, onChange, mesh, bed, cost, onCost }: HandlePanelProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const set = (patch: Partial<HandleParams>) => onChange({ ...handle, ...patch });

  const opening = handleOpening(handle);
  const width = handle.unitsX * PITCH;
  const grams = mesh?.ok ? fmt(pieceGrams({ kind: 'handle', volume: mesh.value.volume }), 0) : '–';
  const volume = mesh?.ok ? mesh.value.volume : null;
  const jobFor = volume === null ? null : (quantity: number) =>
    pieceJob({ kind: 'handle', size: [width, PITCH], height: handle.height, volume, feet: handle.footHoles }, quantity, bed);
  const warnings = fitsBed(width, PITCH, bed) ? [] : [t('bed.warning', { width: fmt(bed.width), depth: fmt(bed.depth) })];

  return (
    <>
      <Section title={t('section.size')} hint={t('handle.hint')}>
        <Stepper
          label={t('handle.width')}
          value={handle.unitsX}
          onChange={(unitsX) => set({ unitsX })}
          min={HANDLE_LIMITS.unitsX.min}
          max={HANDLE_LIMITS.unitsX.max}
          step={HANDLE_LIMITS.unitsX.step}
          display={(value) => fmt(value, 1)}
          sub={t('bin.mm', { value: fmt(width) })}
        />
        <NumberField
          label={t('handle.height')}
          value={handle.height}
          onChange={(height) => set({ height })}
          min={HANDLE_LIMITS.height.min}
          max={HANDLE_LIMITS.height.max}
          step={0.5}
          unit="mm"
          slider
        />
        <NumberField
          label={t('handle.gripDepth')}
          value={handle.gripDepth}
          onChange={(gripDepth) => set({ gripDepth })}
          min={HANDLE_LIMITS.gripDepth.min}
          max={HANDLE_LIMITS.gripDepth.max}
          step={0.5}
          unit="mm"
          slider
        />
      </Section>

      <Section title={t('section.feet')}>
        <Toggle
          label={t('handle.footHoles')}
          hint={t('handle.footHolesHint')}
          checked={handle.footHoles}
          onChange={(footHoles) => set({ footHoles })}
        />
      </Section>

      <Section title={t('facts.title')}>
        <Facts
          warnings={warnings}
          rows={[
            { label: t('facts.opening'), value: t('facts.size2', { width: fmt(opening.width), height: fmt(opening.height) }) },
            { label: t('facts.weight'), value: t('facts.grams', { value: grams }) },
          ]}
        />
      </Section>

      <CostSection cost={cost} onChange={onCost} jobFor={jobFor} />
    </>
  );
}
