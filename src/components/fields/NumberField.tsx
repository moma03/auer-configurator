import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNumberFormat } from '../../i18n/format';
import { clamp, round } from '../../lib/settings';
import { parseCount, parseNumber } from './parseNumber';

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Step of the slider and of the value, if it should snap. */
  step?: number;
  unit?: string;
  /** Show a slider beside the number. */
  slider?: boolean;
  /** A whole number, which may be typed with thousands separators. */
  count?: boolean;
  hint?: string;
  disabled?: boolean;
}

/**
 * A number with an optional slider, which also takes calculations. While typing, only valid in-range values
 * are passed on, so a half-typed "1" in a field that needs 60 does not shrink
 * the part; on blur the text is clamped and tidied.
 */
export function NumberField({ label, value, onChange, min, max, step, unit, slider, count, hint, disabled }: NumberFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const { t } = useTranslation();
  const format = useNumberFormat();
  const [draft, setDraft] = useState<string | null>(null);

  const parse = (text: string) => (count ? parseCount(text) : parseNumber(text, unit === 'mm'));

  const type = (text: string) => {
    setDraft(text);
    const parsed = parse(text);
    if (parsed !== null && parsed >= min && parsed <= max) onChange(round(parsed, 3));
  };

  const commit = () => {
    if (draft === null) return;
    const parsed = parse(draft);
    setDraft(null);
    if (parsed === null) return;
    const next = clamp(parsed, { min, max });
    if (next !== value) onChange(next);
  };

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-base font-medium">
        {label}
      </label>
      <div className="flex items-center gap-3">
        {slider && (
          <input
            type="range"
            className="slider min-w-0 flex-1"
            aria-label={label}
            min={min}
            max={max}
            step={step ?? 'any'}
            value={Math.min(max, Math.max(min, value))}
            disabled={disabled}
            onChange={(event) => {
              setDraft(null);
              onChange(round(Number(event.target.value), 3));
            }}
          />
        )}
        <div className={`flex items-center gap-2 ${slider ? 'w-32 shrink-0' : 'w-full'}`}>
          <input
            id={id}
            type="text"
            inputMode="decimal"
            className="field-box min-w-0 text-right"
            value={draft ?? format(value, 2)}
            title={t(unit === 'mm' ? 'field.calculateLength' : 'field.calculate')}
            disabled={disabled}
            aria-describedby={hint ? hintId : undefined}
            onChange={(event) => type(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => event.key === 'Enter' && commit()}
          />
          {unit && <span className="w-7 shrink-0 text-muted">{unit}</span>}
        </div>
      </div>
      {hint && (
        <p id={hintId} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
