import { useTranslation } from 'react-i18next';
import { useDownload } from '../../hooks/useDownload';
import { useNumberFormat } from '../../i18n/format';
import { planProblem, planSummary } from '../../i18n/plan';
import { drawerReadme } from '../../i18n/readme';
import type { DrawerParams, PlanResult } from '../../lib/drawer/plan';
import type { StackParams } from '../../lib/drawer/stack';
import { drawerZip } from '../../lib/export/files';
import { DownloadBar } from '../DownloadBar';

interface DrawerBarProps {
  drawer: DrawerParams;
  stack: StackParams;
  plan: PlanResult | null;
  disabled: boolean;
}

export function DrawerBar({ drawer, stack, plan, disabled }: DrawerBarProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const { busy, error, run } = useDownload();

  const ok = plan?.ok ? plan.plan : null;
  const summary = !plan ? '' : plan.ok ? planSummary(t, fmt, plan.plan) : planProblem(t, plan, drawer.drawers.length);

  return (
    <DownloadBar
      summary={summary}
      busy={busy}
      busyLabel={t('download.busy')}
      error={error ? t('download.failed', { message: error }) : null}
      primary={{
        label: t('download.drawer'),
        disabled: !ok || disabled,
        onClick: () => ok && void run(() => drawerZip(drawer, ok, stack, drawerReadme(t, fmt, drawer, ok, stack))),
      }}
    />
  );
}
