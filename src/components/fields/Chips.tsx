import { useId } from 'react';

export interface Chip {
  value: number;
  label: string;
  /** Spoken name, where the label alone is cryptic ("⅓"). */
  title?: string;
  disabled?: boolean;
}

interface ChipsProps {
  label: string;
  chips: readonly Chip[];
  value: number;
  onPick: (value: number) => void;
}

const same = (a: number, b: number) => Math.abs(a - b) < 0.005;

/** Quick values next to a field; a radio group, lit when the value matches. */
export function Chips({ label, chips, value, onPick }: ChipsProps) {
  const name = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {chips.map((chip) => (
          <label key={chip.value} className="relative" title={chip.title}>
            <input
              type="radio"
              name={name}
              className="peer sr-only"
              checked={same(chip.value, value)}
              disabled={chip.disabled}
              aria-label={chip.title ?? chip.label}
              onChange={() => onPick(chip.value)}
            />
            <span className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded border border-edge px-3 text-base hover:bg-field peer-checked:border-accent peer-checked:bg-accent peer-checked:font-semibold peer-checked:text-on-accent peer-disabled:cursor-not-allowed peer-disabled:opacity-40 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
              {chip.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
