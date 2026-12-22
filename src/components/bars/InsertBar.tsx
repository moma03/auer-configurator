import { useTranslation } from 'react-i18next';
import type { Built, InsertMeshes } from '../../hooks/useParts';
import { useNumberFormat } from '../../i18n/format';
import { pieceGrams } from '../../lib/cost';
import { gaugesFile, insertFile } from '../../lib/export/files';
import { buildGauges, insertSize, type InsertParams } from '../../lib/parts/insert';
import { PartBar } from './PartBar';

interface InsertBarProps {
  insert: InsertParams;
  meshes: Built<InsertMeshes> | null;
  stale: boolean;
}

export function InsertBar({ insert, meshes, stale }: InsertBarProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const mesh = meshes?.ok ? meshes.value.printed : null;
  const { length, depth, height } = insertSize(insert);
  const summary = mesh
    ? `${t('facts.size', { width: fmt(length), depth: fmt(depth), height: fmt(height) })} · ${t('facts.grams', { value: fmt(pieceGrams({ kind: 'insert', volume: mesh.volume }), 0) })}`
    : '';
  return (
    <PartBar
      summary={summary}
      label={t('download.insert')}
      make={mesh && !stale ? () => insertFile(insert, mesh) : null}
      extra={mesh ? { label: t('download.gauges'), make: () => gaugesFile(buildGauges()) } : null}
    />
  );
}
