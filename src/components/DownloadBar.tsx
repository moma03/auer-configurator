import { Download } from 'lucide-react';

interface DownloadAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

interface DownloadBarProps {
  /** One line of key facts. */
  summary: string;
  primary: DownloadAction;
  secondary?: DownloadAction | null;
  busy: boolean;
  busyLabel: string;
  error?: string | null;
}

/** Sticks to the bottom of the controls: what you get, and the way to take it. */
export function DownloadBar({ summary, primary, secondary, busy, busyLabel, error }: DownloadBarProps) {
  return (
    <div className="sticky bottom-0 z-10 mt-auto border-t border-rule bg-column px-5 py-3">
      <p className="m-0 mb-2 text-base font-medium" aria-live="polite">
        {summary}
      </p>
      {error && (
        <p role="alert" className="m-0 mb-2 text-sm text-warn">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary flex-1" disabled={primary.disabled || busy} onClick={primary.onClick} aria-busy={busy}>
          <Download size={18} aria-hidden />
          {busy ? busyLabel : primary.label}
        </button>
        {secondary && (
          <button type="button" className="btn-secondary flex-1" disabled={secondary.disabled || busy} onClick={secondary.onClick}>
            {secondary.label}
          </button>
        )}
      </div>
    </div>
  );
}
