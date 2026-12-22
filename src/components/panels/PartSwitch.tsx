import { useTranslation } from 'react-i18next';
import type { PartKind } from '../../lib/settings';
import { Segmented } from '../fields/Segmented';

interface PartSwitchProps {
  value: PartKind;
  onChange: (value: PartKind) => void;
}

export function PartSwitch({ value, onChange }: PartSwitchProps) {
  const { t } = useTranslation();
  return (
    <Segmented
      label={t('part.label')}
      hideLabel
      value={value}
      onChange={onChange}
      options={[
        { value: 'bin', label: t('part.bin') },
        { value: 'insert', label: t('part.insert') },
        { value: 'drawer', label: t('part.drawer') },
        { value: 'handle', label: t('part.handle') },
      ]}
    />
  );
}
