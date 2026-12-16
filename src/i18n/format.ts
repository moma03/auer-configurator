import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

/** Formats numbers for the current language: 60,4 in German, 60.4 in English. */
export function useNumberFormat() {
  const { i18n } = useTranslation();
  const language = i18n.language;
  return useCallback(
    (value: number, maxDigits = 1) =>
      new Intl.NumberFormat(language, { maximumFractionDigits: maxDigits, useGrouping: false }).format(value),
    [language],
  );
}

export type NumberFormat = ReturnType<typeof useNumberFormat>;
