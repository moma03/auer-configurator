import type { DrawerView, Parts } from '../../hooks/useParts';
import type { Settings } from '../../lib/settings';
import type { Palette } from './palette';
import { centredScene, drawerScene, insertScene, printScene } from './scenes';
import type { Scene } from '../stage/types';

/** The scene for whatever part is on show, or null while it cannot be drawn. */
export function sceneFor(settings: Settings, parts: Parts, view: DrawerView, palette: Palette): Scene | null {
  switch (settings.part) {
    case 'bin':
      return parts.bin?.ok ? centredScene('bin', parts.bin.value, [settings.bin.unitsX, settings.bin.unitsY], palette) : null;
    case 'insert':
      return parts.insert?.ok ? insertScene(parts.insert.value, settings.insert.unitsX, palette) : null;
    case 'handle':
      return parts.handle?.ok ? centredScene('handle', parts.handle.value, [settings.handle.unitsX, 1], palette) : null;
    case 'drawer': {
      if (!parts.plan?.ok) return null;
      if (view === 'print') return parts.print?.ok ? printScene(parts.print.value, parts.plan.plan, palette) : null;
      return parts.tiles?.ok ? drawerScene(parts.plan.plan, settings.drawer, parts.tiles.value, palette) : null;
    }
  }
}

/** Why there is nothing to see, in words: from the build that failed, or what is still loading. */
export function failureOf(settings: Settings, parts: Parts, view: DrawerView): string | null {
  const built = {
    bin: parts.bin,
    insert: parts.insert,
    handle: parts.handle,
    drawer: view === 'print' ? (parts.print ?? parts.tiles) : parts.tiles,
  }[settings.part];
  return built && !built.ok ? built.message : null;
}
