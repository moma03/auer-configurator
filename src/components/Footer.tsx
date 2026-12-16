import { useTranslation } from 'react-i18next';

const SOURCE = 'https://github.com/moma03/auer-configurator';
const AUTHOR = 'https://moritz-manegold.de';

interface FooterProps {
  onNotice: () => void;
}

export function Footer({ onNotice }: FooterProps) {
  const { t } = useTranslation();
  const link = 'underline underline-offset-2 hover:text-ink';
  return (
    <footer className="border-t border-rule px-5 py-5 text-sm text-muted">
      <p className="m-0 flex flex-wrap gap-x-4">
        <button type="button" className={`${link} border-0 bg-transparent p-0 text-muted`} onClick={onNotice}>
          {t('notice.title')}
        </button>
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
