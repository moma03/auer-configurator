import { useCallback, useState } from 'react';

const STORAGE_KEY = 'auer-notice-seen';

// Storage can be blocked; the notice then simply shows on every visit.
function wasSeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function rememberSeen() {
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // See above.
  }
}

/** The notice opens by itself until it has been closed once in this browser. */
export function useNotice() {
  const [open, setOpen] = useState(() => !wasSeen());
  const show = useCallback(() => setOpen(true), []);
  const close = useCallback(() => {
    rememberSeen();
    setOpen(false);
  }, []);
  return { open, show, close };
}
