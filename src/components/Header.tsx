import { useTranslation } from 'react-i18next';
import { saveLanguage, SUPPORTED_LANGUAGES, type Language } from '../i18n';
import { Segmented } from './fields/Segmented';

export function Header() {
  const { t, i18n } = useTranslation();
  const choose = (language: Language) => {
    saveLanguage(language);
    void i18n.changeLanguage(language);
  };
  return (
    <header className="flex items-start justify-between gap-4">
      <h1 className="m-0 text-3xl leading-tight">{t('app.title')}</h1>
      <div className="w-28 shrink-0">
        <Segmented
          label={t('app.language')}
          hideLabel
          value={(i18n.resolvedLanguage ?? 'en') as Language}
          onChange={choose}
          options={SUPPORTED_LANGUAGES.map(({ code, label }) => ({ value: code, label }))}
        />
      </div>
    </header>
  );
}
