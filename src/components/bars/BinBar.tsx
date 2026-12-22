import { useTranslation } from 'react-i18next';
import type { Built } from '../../hooks/useParts';
import { useNumberFormat } from '../../i18n/format';
import { PITCH } from '../../lib/auer';
import { binFile } from '../../lib/export/files';
import type { PartMesh } from '../../lib/geometry/kernel';
import type { BinParams } from '../../lib/parts/bin';
import { pieceGrams } from '../../lib/cost';
import { PartBar } from './PartBar';

interface BinBarProps {
  bin: BinParams;
  mesh: Built<PartMesh> | null;
  tabVolume: number;
  stale: boolean;
}

export function BinBar({ bin, mesh, tabVolume, stale }: BinBarProps) {
  const { t } = useTranslation();
  const fmt = useNumberFormat();
  const size = t('facts.size', { width: fmt(bin.unitsX * PITCH), depth: fmt(bin.unitsY * PITCH), height: fmt(bin.height) });
  const grams = mesh?.ok ? ` · ${t('facts.grams', { value: fmt(pieceGrams({ kind: 'bin', volume: mesh.value.volume, tabVolume }), 0) })}` : '';
  const ready = mesh?.ok && !stale ? mesh.value : null;
  return (
    <PartBar
      summary={size + grams}
      label={t('download.bin')}
      make={ready ? () => binFile(bin, ready) : null}
      feet={bin.footHoles}
    />
  );
}
