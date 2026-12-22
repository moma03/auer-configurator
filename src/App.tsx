import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useKernel } from './hooks/useKernel';
import { useNotice } from './hooks/useNotice';
import { useParts, type DrawerView } from './hooks/useParts';
import { BinBar } from './components/bars/BinBar';
import { DrawerBar } from './components/bars/DrawerBar';
import { HandleBar } from './components/bars/HandleBar';
import { InsertBar } from './components/bars/InsertBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { NoticeDialog } from './components/NoticeDialog';
import { BinPanel } from './components/panels/BinPanel';
import { DrawerPanel } from './components/panels/DrawerPanel';
import { HandlePanel } from './components/panels/HandlePanel';
import { InsertPanel } from './components/panels/InsertPanel';
import { PartSwitch } from './components/panels/PartSwitch';
import { usePalette } from './components/preview/palette';
import { Preview } from './components/preview/Preview';
import { failureOf, sceneFor } from './components/preview/sceneFor';
import { fromQuery, toQuery, type Settings } from './lib/settings';

/** Keeps the address bar a link to exactly these settings. */
function useSettingsInUrl(settings: Settings) {
  useEffect(() => {
    const next = `${window.location.pathname}${toQuery(settings)}${window.location.hash}`;
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(null, '', next);
    }
  }, [settings]);
}

/** Keeps <html lang> and the tab title in step with the language. */
function useDocumentLanguage() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? 'en';
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t('app.title');
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('app.description'));
  }, [language, t]);
}

export default function App() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<Settings>(() => fromQuery(window.location.search));
  const [view, setView] = useState<DrawerView>('assembled');
  useSettingsInUrl(settings);
  useDocumentLanguage();

  // The controls follow the pointer; the geometry follows when it can.
  const shown = useDeferredValue(settings);
  const stale = shown !== settings;
  const kernel = useKernel();
  const parts = useParts(shown, kernel.status === 'ready', view);
  const palette = usePalette();

  const scene = useMemo(() => sceneFor(shown, parts, view, palette), [shown, parts, view, palette]);
  const failure = failureOf(shown, parts, view);
  const message =
    kernel.status === 'error'
      ? t('stage.kernelFailed', { message: kernel.message })
      : kernel.status === 'loading'
        ? t('stage.loading')
        : failure
          ? t('stage.failed', { message: failure })
          : null;

  const update = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));
  const bed = shown.drawer.bed;
  const notice = useNotice();
  const costs = { cost: settings.cost, onCost: (cost: Settings['cost']) => update({ cost }) };

  return (
    <div className="wide:flex wide:h-dvh">
      <NoticeDialog open={notice.open} onClose={notice.close} />
      <div className="sticky top-0 z-20 h-[45dvh] wide:static wide:h-full wide:w-[60%]">
        <Preview
          scene={scene}
          message={message}
          view={settings.part === 'drawer' && parts.plan?.ok ? { value: view, onChange: setView } : null}
        />
      </div>

      <div className="flex min-h-[55dvh] min-w-0 flex-col wide:h-full wide:w-[40%] wide:overflow-y-auto">
        <div className="flex flex-col gap-5 px-5 pb-5 pt-5">
          <Header />
          <PartSwitch value={settings.part} onChange={(part) => update({ part })} />
          <div>
            {settings.part === 'bin' && (
              <BinPanel bin={settings.bin} onChange={(bin) => update({ bin })} mesh={parts.bin} tabVolume={parts.tabVolume} built={shown.bin} bed={bed} {...costs} />
            )}
            {settings.part === 'insert' && (
              <InsertPanel insert={settings.insert} onChange={(insert) => update({ insert })} meshes={parts.insert} bed={bed} {...costs} />
            )}
            {settings.part === 'drawer' && (
              <DrawerPanel
                drawer={settings.drawer}
                stack={settings.stack}
                plan={parts.plan}
                tiles={parts.tiles}
                {...costs}
                onDrawer={(drawer) => update({ drawer })}
                onStack={(stack) => update({ stack })}
              />
            )}
            {settings.part === 'handle' && (
              <HandlePanel handle={settings.handle} onChange={(handle) => update({ handle })} mesh={parts.handle} bed={bed} {...costs} />
            )}
          </div>
        </div>
        <Footer onNotice={notice.show} />
        {settings.part === 'bin' && <BinBar bin={shown.bin} mesh={parts.bin} tabVolume={parts.tabVolume} stale={stale} />}
        {settings.part === 'insert' && <InsertBar insert={shown.insert} meshes={parts.insert} stale={stale} />}
        {settings.part === 'drawer' && <DrawerBar drawer={shown.drawer} stack={shown.stack} plan={parts.plan} disabled={stale} />}
        {settings.part === 'handle' && <HandleBar handle={shown.handle} mesh={parts.handle} stale={stale} />}
      </div>
    </div>
  );
}
