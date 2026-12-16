import { useCallback, useState } from 'react';
import { download, type ExportFile } from '../lib/export/files';

/** Runs a file build with a busy flag, after letting the browser paint it. */
export function useDownload() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (make: () => ExportFile) => {
    setBusy(true);
    setError(null);
    // Building can block the page for a second: show the busy state first.
    await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    try {
      download(make());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, run };
}
