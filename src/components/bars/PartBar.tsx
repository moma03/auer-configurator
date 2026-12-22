import { useTranslation } from 'react-i18next';
import { useDownload } from '../../hooks/useDownload';
import { buildFeet } from '../../lib/parts/foot';
import { feetFile, type ExportFile } from '../../lib/export/files';
import { DownloadBar } from '../DownloadBar';

interface PartBarProps {
  summary: string;
  label: string;
  /** Builds the main file; null while nothing can be downloaded yet. */
  make: (() => ExportFile) | null;
  /** Offer the four press-in feet as a second download. */
  feet?: boolean;
  /** Any other second download. */
  extra?: { label: string; make: () => ExportFile } | null;
}

const FEET_PER_PART = 4;

/** Download bar for a single STL part, with the feet as an optional second file. */
export function PartBar({ summary, label, make, feet, extra }: PartBarProps) {
  const { t } = useTranslation();
  const { busy, error, run } = useDownload();
  return (
    <DownloadBar
      summary={summary}
      busy={busy}
      busyLabel={t('download.busy')}
      error={error ? t('download.failed', { message: error }) : null}
      primary={{ label, disabled: !make, onClick: () => make && void run(make) }}
      secondary={
        feet
          ? {
              label: t('download.feet', { count: FEET_PER_PART }),
              onClick: () => void run(() => feetFile(buildFeet(1), FEET_PER_PART)),
            }
          : extra ? { label: extra.label, onClick: () => void run(extra.make) } : null
      }
    />
  );
}
