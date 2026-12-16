import { useId } from 'react';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Keep the label for screen readers only. */
  hideLabel?: boolean;
  disabled?: boolean;
}

/** A radio group drawn as joined buttons; the native inputs stay for the keyboard. */
export function Segmented<T extends string>({ label, options, value, onChange, hideLabel, disabled }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0" disabled={disabled}>
      <legend className={hideLabel ? 'sr-only' : 'mb-1 block p-0 text-base font-medium'}>{label}</legend>
      <div className="flex overflow-hidden rounded border border-edge">
        {options.map((option, index) => (
          <label key={option.value} className={`relative flex-1 ${index > 0 ? 'border-l border-edge' : ''}`}>
            <input
              type="radio"
              name={name}
              className="peer sr-only"
              value={option.value}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            <span className="flex min-h-[44px] cursor-pointer items-center justify-center px-2 text-center text-base leading-tight peer-checked:bg-accent peer-checked:font-semibold peer-checked:text-on-accent peer-disabled:cursor-not-allowed peer-disabled:opacity-40 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-accent">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
