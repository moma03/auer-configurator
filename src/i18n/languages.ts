export const SUPPORTED_LANGUAGES = [
  { code: 'de', label: 'DE', name: 'Deutsch' },
  { code: 'en', label: 'EN', name: 'English' },
] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export const isLanguage = (value: unknown): value is Language =>
  SUPPORTED_LANGUAGES.some(({ code }) => code === value);

const STORAGE_KEY = 'auer-language';

/** The saved choice, else the browser's first supported language, else English. */
export function detectLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    // Blocked storage: fall through to the browser's language.
  }
  const preferred = typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]);
  for (const tag of preferred) {
    const code = tag.toLowerCase().split('-')[0];
    if (isLanguage(code)) return code;
  }
  return 'en';
}

export function saveLanguage(language: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // The choice just will not persist.
  }
}
