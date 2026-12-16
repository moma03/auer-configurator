import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DRAWER_LIMITS } from '../../lib/drawer/plan';
import { NumberField } from '../fields/NumberField';
import { SelectField } from '../fields/SelectField';

type Bed = { width: number; depth: number };

const PRINTERS = [
  { id: 'bambu', bed: { width: 256, depth: 256 } },
  { id: 'a1mini', bed: { width: 180, depth: 180 } },
  // The H2D and H2C reach further with both nozzles together; a tile is printed with one.
  { id: 'h2s', bed: { width: 340, depth: 320 } },
  { id: 'a2l', bed: { width: 330, depth: 320 } },
  { id: 'h2d', bed: { width: 325, depth: 320 } },
  { id: 'h2c', bed: { width: 305, depth: 320 } },
  { id: 'mk4', bed: { width: 250, depth: 210 } },
  { id: 'coreone', bed: { width: 250, depth: 220 } },
  { id: 'generic220', bed: { width: 220, depth: 220 } },
] as const;

type PrinterId = (typeof PRINTERS)[number]['id'] | 'custom';

const presetFor = (bed: Bed): PrinterId =>
  PRINTERS.find((p) => p.bed.width === bed.width && p.bed.depth === bed.depth)?.id ?? 'custom';

interface PrinterSelectProps {
  bed: Bed;
  onChange: (bed: Bed) => void;
}

/** Common printers, or a bed of your own. The shared bed also limits bins and handles. */
export function PrinterSelect({ bed, onChange }: PrinterSelectProps) {
  const { t } = useTranslation();
  // Typing a custom size that equals a preset must not flip the choice under the cursor.
  const [custom, setCustom] = useState(() => presetFor(bed) === 'custom');
  const selected: PrinterId = custom ? 'custom' : presetFor(bed);

  const choose = (id: PrinterId) => {
    setCustom(id === 'custom');
    const preset = PRINTERS.find((p) => p.id === id);
    if (preset) onChange({ ...preset.bed });
  };

  return (
    <>
      <SelectField
        label={t('drawer.printer')}
        value={selected}
        onChange={choose}
        options={[...PRINTERS.map((p) => p.id), 'custom' as const].map((id) => ({ value: id, label: t(`drawer.printers.${id}`) }))}
      />
      {selected === 'custom' && (
        <div className="grid grid-cols-2 gap-4">
          <NumberField
            label={t('drawer.bedWidth')}
            value={bed.width}
            onChange={(width) => onChange({ ...bed, width })}
            min={DRAWER_LIMITS.bed.min}
            max={DRAWER_LIMITS.bed.max}
            unit="mm"
          />
          <NumberField
            label={t('drawer.bedDepth')}
            value={bed.depth}
            onChange={(depth) => onChange({ ...bed, depth })}
            min={DRAWER_LIMITS.bed.min}
            max={DRAWER_LIMITS.bed.max}
            unit="mm"
          />
        </div>
      )}
    </>
  );
}
