import { Minus, Plus } from 'lucide-react';
import { useId } from 'react';
import { round } from '../../lib/settings';

interface StepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  /** How the value is shown, e.g. localised with a unit. */
  display?: (value: number) => string;
  /** A second line under the value, such as the size in mm. */
  sub?: string;
  decreaseLabel?: string;
  increaseLabel?: string;
}

/** − value +, for small counts where a slider is overkill. */
export function Stepper({ label, value, onChange, min, max, step, display, sub, decreaseLabel, increaseLabel }: StepperProps) {
  const id = useId();
  const go = (direction: -1 | 1) => onChange(Math.min(max, Math.max(min, round(value + direction * step, 3))));
  const button = 'flex h-11 w-11 shrink-0 items-center justify-center rounded border border-edge hover:bg-field disabled:opacity-40';

  return (
    <div role="group" aria-labelledby={id} className="min-w-0">
      <span id={id} className="mb-1 block text-base font-medium">
        {label}
      </span>
      <div className="flex items-center gap-2">
        <button type="button" className={button} aria-label={decreaseLabel ?? `−${step}`} disabled={value <= min} onClick={() => go(-1)}>
          <Minus size={18} aria-hidden />
        </button>
        <div className="min-w-[4.5rem] text-center" aria-live="polite">
          <div className="text-lg font-semibold leading-tight">{display ? display(value) : value}</div>
          {sub && <div className="text-sm leading-tight text-muted">{sub}</div>}
        </div>
        <button type="button" className={button} aria-label={increaseLabel ?? `+${step}`} disabled={value >= max} onClick={() => go(1)}>
          <Plus size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}
