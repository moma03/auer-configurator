import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Built, InsertMeshes } from '../../hooks/useParts';
import { useNumberFormat } from '../../i18n/format';
import { PITCH } from '../../lib/auer';
import { pieceGrams, pieceJob, type CostParams, type Piece } from '../../lib/cost';
import { INSERT_LIMITS, insertSize, maxInsertLength, type InsertParams } from '../../lib/parts/insert';
import { Chips } from '../fields/Chips';
import { NumberField } from '../fields/NumberField';
import { Section } from '../fields/Section';
import { Stepper } from '../fields/Stepper';
import { Toggle } from '../fields/Toggle';
import { Facts } from '../Facts';
import { CostSection } from './CostSection';
import { fitsBed } from './fits';

interface InsertPanelProps {
  insert: InsertParams;
  onChange: (insert: InsertParams) => void;
  meshes: Built<InsertMeshes> | null;
  bed: { width: number; depth: number };
  cost: CostParams;
  onCost: (cost: CostParams) => void;
}

const LABEL_WIDTHS = [9, 12, 18, 24];

/** A pull tab to glue into a bin that was bought. */
export function InsertPanel({ insert, onChange, meshes, bed, cost, onCost }: InsertPanelProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const set = (patch: Partial<InsertParams>) => onChange({ ...insert, ...patch });

  const { length, depth, height } = insertSize(insert);
  const longest = maxInsertLength(insert.unitsX);
  const mesh = meshes?.ok ? meshes.value.printed : null;
  const jobFor = useMemo(() => {
    if (!mesh) return null;
    const piece = {
      kind: 'insert', size: [mesh.max[0] - mesh.min[0], mesh.max[1] - mesh.min[1]],
      height: mesh.max[2] - mesh.min[2], volume: mesh.volume, feet: false,
    } satisfies Piece;
    return (quantity: number) => pieceJob(piece, quantity, bed);
  }, [mesh, bed]);
  const warnings = fitsBed(length, depth, bed) ? [] : [t('bed.warning', { width: fmt(bed.width), depth: fmt(bed.depth) })];

  return (
    <>
      <Section title={t('section.size')} hint={t('insert.hint')}>
        <Stepper
          label={t('insert.width')}
          value={insert.unitsX}
          onChange={(unitsX) => set({ unitsX, length: Math.min(insert.length, maxInsertLength(unitsX)) })}
          min={INSERT_LIMITS.unitsX.min}
          max={INSERT_LIMITS.unitsX.max}
          step={INSERT_LIMITS.unitsX.step}
          display={(value) => fmt(value, 1)}
          sub={t('bin.mm', { value: fmt(insert.unitsX * PITCH) })}
        />
        <NumberField
          label={t('bin.labelWidth')}
          value={insert.labelWidth}
          onChange={(labelWidth) => set({ labelWidth })}
          min={INSERT_LIMITS.labelWidth.min}
          max={INSERT_LIMITS.labelWidth.max}
          step={0.5}
          unit="mm"
          slider
        />
        <Chips
          label={t('bin.labelWidth')}
          chips={LABEL_WIDTHS.map((width) => ({ value: width, label: `${width} mm` }))}
          value={insert.labelWidth}
          onPick={(labelWidth) => set({ labelWidth })}
        />
        <Toggle label={t('insert.full')} checked={insert.full} onChange={(full) => set({ full })} />
        {!insert.full && (
          <NumberField
            label={t('bin.tabLength')}
            value={insert.length}
            onChange={(value) => set({ length: value })}
            min={INSERT_LIMITS.length.min}
            max={longest}
            step={0.5}
            unit="mm"
            slider
          />
        )}
      </Section>

      <Section title={t('insert.mounting')}>
        <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-base">
          <li>{t('insert.stepPrint')}</li>
          <li>{t('insert.stepGauge')}</li>
          <li>{t('insert.stepGlue')}</li>
          <li>{t('insert.stepTest')}</li>
        </ol>
      </Section>

      <Section title={t('facts.title')}>
        <Facts
          warnings={warnings}
          rows={[
            { label: t('insert.size'), value: t('facts.size', { width: fmt(length), depth: fmt(depth), height: fmt(height) }) },
            { label: t('facts.weight'), value: t('facts.grams', { value: mesh ? fmt(pieceGrams({ kind: 'insert', volume: mesh.volume }), 0) : '–' }) },
          ]}
        />
      </Section>

      <CostSection cost={cost} onChange={onCost} jobFor={jobFor} />
    </>
  );
}
