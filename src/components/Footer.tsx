import { useTranslation } from 'react-i18next';

const SOURCE = 'https://github.com/moma03/auer-configurator';
const AUTHOR = 'https://moritz-manegold.de';

export function Footer() {
  const { t } = useTranslation();
  const link = 'underline underline-offset-2 hover:text-ink';
  return (
    <footer className="border-t border-rule px-5 py-5 text-sm text-muted">
      <p className="m-0">{t('footer.disclaimer')}</p>
      <p className="m-0 mt-2 flex flex-wrap gap-x-4">
        <a className={link} href={SOURCE} rel="noopener">
          {t('footer.source')}
        </a>
        <a className={link} href={AUTHOR} rel="noopener">
          {t('footer.author')}
        </a>
      </p>
    </footer>
  );
}
