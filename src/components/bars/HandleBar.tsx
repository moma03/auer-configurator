import { useTranslation } from 'react-i18next';
import type { Built } from '../../hooks/useParts';
import { useNumberFormat } from '../../i18n/format';
import { handleFile } from '../../lib/export/files';
import type { PartMesh } from '../../lib/geometry/kernel';
import type { HandleParams } from '../../lib/parts/handle';
import { pieceGrams } from '../../lib/cost';
import { PartBar } from './PartBar';

interface HandleBarProps {
  handle: HandleParams;
  mesh: Built<PartMesh> | null;
  stale: boolean;
}

export function HandleBar({ handle, mesh, stale }: HandleBarProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const built = mesh?.ok ? mesh.value : null;
  // Measured: the base is narrower than its cell, unlike the rim of a bin.
  const [width, depth, height] = built ? built.max.map((max, axis) => fmt(max - built.min[axis])) : [];
  const summary = built
    ? `${t('facts.size', { width, depth, height })} · ${t('facts.grams', { value: fmt(pieceGrams({ kind: 'handle', volume: built.volume }), 0) })}`
    : '';
  const ready = stale ? null : built;
  return (
    <PartBar
      summary={summary}
      label={t('download.handle')}
      make={ready ? () => handleFile(handle, ready) : null}
      feet={handle.footHoles}
    />
  );
}
