import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

interface NoticeDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Where the dimensions come from, and whose project this is not. */
export function NoticeDialog({ open, onClose }: NoticeDialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open) dialog.current?.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      className="w-[calc(100%-2.5rem)] max-w-md rounded border border-edge bg-column p-5 text-ink backdrop:bg-black/60"
      onClose={onClose}
    >
      <h2 id={`${id}-title`} className="m-0 text-xl">{t('notice.title')}</h2>
      <p id={`${id}-text`} className="mb-5 mt-2 text-base">{t('notice.text')}</p>
      <button type="button" className="btn-primary w-full" onClick={onClose}>
        {t('notice.close')}
      </button>
    </dialog>
  );
}
