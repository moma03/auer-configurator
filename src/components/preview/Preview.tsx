import { useTranslation } from 'react-i18next';
import { Segmented } from '../fields/Segmented';
import { Stage } from '../stage/Stage';
import type { Scene } from '../stage/types';
import type { DrawerView } from '../../hooks/useParts';

interface PreviewProps {
  scene: Scene | null;
  /** Shown over the stage instead of the part: loading, an error. */
  message: string | null;
  /** The assembled / one print switch; only the drawer has one. */
  view?: { value: DrawerView; onChange: (value: DrawerView) => void } | null;
}

export function Preview({ scene, message, view }: PreviewProps) {
  const { t } = useTranslation();
  return (
    <Stage scene={scene} label={t('stage.label')} resetLabel={t('stage.reset')}>
      {view && (
        <div className="absolute right-3 top-3 w-60 max-w-[calc(100%-5rem)] rounded bg-column/80">
          <Segmented
            label={t('stage.view')}
            hideLabel
            value={view.value}
            onChange={view.onChange}
            options={[
              { value: 'assembled', label: t('stage.assembled') },
              { value: 'print', label: t('stage.onePrint') },
            ]}
          />
        </div>
      )}
      {message && (
        <p role="status" className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 px-8 text-center text-base text-muted">
          {message}
        </p>
      )}
    </Stage>
  );
}
