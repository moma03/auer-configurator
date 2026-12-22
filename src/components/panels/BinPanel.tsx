import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNumberFormat } from '../../i18n/format';
import type { Built } from '../../hooks/useParts';
import { heightForStorey, PITCH } from '../../lib/auer';
import type { PartMesh } from '../../lib/geometry/kernel';
import { BIN_LIMITS, binInterior, labelWidthRange, maxTabLength, type BinParams, type TabSpan } from '../../lib/parts/bin';
import { pieceGrams, pieceJob, type CostParams, type Piece } from '../../lib/cost';
import { clamp } from '../../lib/settings';
import { Chips } from '../fields/Chips';
import { NumberField } from '../fields/NumberField';
import { Section } from '../fields/Section';
import { Segmented } from '../fields/Segmented';
import { Stepper } from '../fields/Stepper';
import { Toggle } from '../fields/Toggle';
import { Facts } from '../Facts';
import { CostSection } from './CostSection';
import { fitsBed } from './fits';

interface BinPanelProps {
  bin: BinParams;
  onChange: (bin: BinParams) => void;
  mesh: Built<PartMesh> | null;
  tabVolume: number;
  bed: { width: number; depth: number };
  /** The bin `mesh` was built from; `bin` runs a moment ahead of it. */
  built: BinParams;
  cost: CostParams;
  onCost: (cost: CostParams) => void;
}

const STOREYS = [
  { fraction: 1 / 3, label: '⅓' },
  { fraction: 1 / 2, label: '½' },
  { fraction: 1, label: '1' },
  { fraction: 3 / 2, label: '1½' },
  { fraction: 2, label: '2' },
];
const LABEL_WIDTHS = [9, 12, 18, 24];
const SPANS: TabSpan[] = ['full', 'left', 'centre', 'right'];

export function BinPanel({ bin, onChange, mesh, tabVolume, bed, built, cost, onCost }: BinPanelProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const set = (patch: Partial<BinParams>) => onChange({ ...bin, ...patch });
  const setTab = (patch: Partial<BinParams['tab']>) => onChange({ ...bin, tab: { ...bin.tab, ...patch } });

  const range = labelWidthRange(bin);
  const inside = binInterior(bin);
  const width = bin.unitsX * PITCH;
  const depth = bin.unitsY * PITCH;
  const grams = mesh?.ok ? fmt(pieceGrams({ kind: 'bin', volume: mesh.value.volume, tabVolume }), 0) : '–';
  const jobFor = useMemo(() => {
    if (!mesh?.ok) return null;
    const piece = {
      kind: 'bin', size: [built.unitsX * PITCH, built.unitsY * PITCH], height: built.height,
      volume: mesh.value.volume, tabVolume, feet: built.footHoles,
    } satisfies Piece;
    return (quantity: number) => pieceJob(piece, quantity, bed);
  }, [mesh, tabVolume, built, bed]);
  const warnings = fitsBed(width, depth, bed) ? [] : [t('bed.warning', { width: fmt(bed.width), depth: fmt(bed.depth) })];
  const tabOn = bin.tab.enabled && range !== null;

  const stepper = (key: 'unitsX' | 'unitsY', label: string, mm: number) => (
    <Stepper
      label={label}
      value={bin[key]}
      onChange={(value) => set({ [key]: value })}
      min={BIN_LIMITS.units.min}
      max={BIN_LIMITS.units.max}
      step={BIN_LIMITS.units.step}
      display={(value) => fmt(value, 1)}
      sub={t('bin.mm', { value: fmt(mm) })}
    />
  );

  return (
    <>
      <Section title={t('section.size')} hint={t('bin.sizeHint')}>
        <div className="grid grid-cols-2 gap-4">
          {stepper('unitsX', t('bin.width'), width)}
          {stepper('unitsY', t('bin.depth'), depth)}
        </div>
        <NumberField
          label={t('bin.height')}
          value={bin.height}
          onChange={(height) => set({ height })}
          min={BIN_LIMITS.height.min}
          max={BIN_LIMITS.height.max}
          step={0.1}
          unit="mm"
          slider
        />
        <Chips
          label={t('bin.heightQuick')}
          value={bin.height}
          onPick={(height) => set({ height })}
          chips={STOREYS.map(({ fraction, label }) => ({
            value: heightForStorey(fraction),
            label,
            title: t('bin.storey', { fraction: label }),
          }))}
        />
      </Section>

      <Section title={t('section.feet')}>
        <Toggle
          label={t('bin.footHoles')}
          hint={t('bin.footHolesHint')}
          checked={bin.footHoles}
          onChange={(footHoles) => set({ footHoles })}
        />
      </Section>

      <Section title={t('bin.tab')}>
        <Toggle
          label={t('bin.tab')}
          hint={range ? t('bin.tabHint') : t('bin.tabUnavailable')}
          checked={tabOn}
          disabled={!range}
          onChange={(enabled) => setTab({ enabled })}
        />
        {tabOn && range && (
          <>
            <div className="flex flex-col gap-3">
              <NumberField
                label={t('bin.labelWidth')}
                value={clamp(bin.tab.labelWidth, range)}
                onChange={(labelWidth) => setTab({ labelWidth })}
                min={range.min}
                max={range.max}
                step={0.5}
                unit="mm"
                slider
              />
              <Chips
                label={t('bin.labelWidth')}
                value={clamp(bin.tab.labelWidth, range)}
                onPick={(labelWidth) => setTab({ labelWidth })}
                chips={LABEL_WIDTHS.map((value) => ({
                  value,
                  label: String(value),
                  disabled: value < range.min || value > range.max,
                }))}
              />
            </div>
            <Segmented
              label={t('bin.position')}
              value={bin.tab.span}
              onChange={(span) => setTab({ span })}
              options={SPANS.map((value) => ({ value, label: t(`bin.span.${value}`) }))}
            />
            {bin.tab.span !== 'full' && (
              <NumberField
                label={t('bin.tabLength')}
                value={Math.min(bin.tab.length, Math.max(BIN_LIMITS.tabLength.min, maxTabLength(bin.unitsX)))}
                onChange={(length) => setTab({ length })}
                min={BIN_LIMITS.tabLength.min}
                max={Math.max(BIN_LIMITS.tabLength.min, maxTabLength(bin.unitsX))}
                step={1}
                unit="mm"
                slider
              />
            )}
          </>
        )}
      </Section>

      <Section title={t('facts.title')}>
        <Facts
          warnings={warnings}
          rows={[
            { label: t('facts.outside'), value: t('facts.size', { width: fmt(width), depth: fmt(depth), height: fmt(bin.height) }) },
            { label: t('facts.inside'), value: t('facts.size', { width: fmt(inside.width), depth: fmt(inside.depth), height: fmt(inside.height) }) },
            { label: t('facts.weight'), value: t('facts.grams', { value: grams }) },
          ]}
        />
      </Section>

      <CostSection cost={cost} onChange={onCost} jobFor={jobFor} bin={built} />
    </>
  );
}
