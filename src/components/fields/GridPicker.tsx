import { useId } from 'react';
import type { AlignX, AlignY } from '../../lib/drawer/plan';

interface GridPickerProps {
  label: string;
  x: AlignX;
  y: AlignY;
  onChange: (x: AlignX, y: AlignY) => void;
  /** Spoken name of one cell, e.g. "back, left". */
  cellLabel: (x: AlignX, y: AlignY) => string;
  backLabel: string;
  frontLabel: string;
}

const COLUMNS: readonly AlignX[] = ['left', 'centre', 'right'];
const ROWS: readonly AlignY[] = ['back', 'centre', 'front'];

/** Nine radio buttons laid out like the drawer seen from above. */
export function GridPicker({ label, x, y, onChange, cellLabel, backLabel, frontLabel }: GridPickerProps) {
  const name = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1 block p-0 text-base font-medium">{label}</legend>
      <div className="w-fit">
        <p className="mb-1 text-center text-sm text-muted">{backLabel}</p>
        <div className="grid grid-cols-3 gap-1 rounded border border-edge p-1">
          {ROWS.flatMap((row) =>
            COLUMNS.map((column) => (
              <label key={`${row}${column}`} className="relative">
                <input
                  type="radio"
                  name={name}
                  className="peer sr-only"
                  aria-label={cellLabel(column, row)}
                  checked={x === column && y === row}
                  onChange={() => onChange(column, row)}
                />
                <span className="flex h-11 w-14 cursor-pointer items-center justify-center rounded bg-field peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-accent">
                  <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${x === column && y === row ? 'bg-on-accent' : 'bg-edge'}`} />
                </span>
              </label>
            )),
          )}
        </div>
        <p className="mt-1 text-center text-sm text-muted">{frontLabel}</p>
      </div>
    </fieldset>
  );
}
