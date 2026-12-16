import { AlertTriangle } from 'lucide-react';

interface FactsProps {
  rows: readonly { label: string; value: string }[];
  warnings?: readonly string[];
}

/** Measured values as a plain list, with warnings under it. */
export function Facts({ rows, warnings = [] }: FactsProps) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-muted">{row.label}</dt>
            <dd className="m-0 text-right font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>
      {warnings.map((warning) => (
        <p key={warning} role="note" className="m-0 flex gap-2 text-sm text-warn">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden />
          <span>{warning}</span>
        </p>
      ))}
    </div>
  );
}
