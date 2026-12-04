import { app, nativeTheme, type WebContents } from 'electron';
import { matchSystemLanguage, translator, type Lang, type Translate } from '../shared/i18n';
import type { AppState } from '../shared/types';
import { primaryLabel } from './open';
import { watchPage } from './recover';
import { shortcutLabel } from '../shared/shortcuts';
import { isShortcutTaken, onShortcutsTaken } from './shortcuts';
import { getSettings, onSettingsChange } from './store';
import { updateState } from './update';

export function systemLanguage(): Lang {
  return matchSystemLanguage(app.getPreferredSystemLanguages());
}

export function currentLanguage(): Lang {
  const l = getSettings().language;
  return l === 'system' ? systemLanguage() : l;
}

/** Translator for strings the main process shows (menus, dialogs). */
export function t(...args: Parameters<Translate>): string {
  return translator(currentLanguage())(...args);
}

export async function appState(): Promise<AppState> {
  const keys = getSettings().shortcuts;
  return {
    settings: getSettings(),
    lang: currentLanguage(),
    systemLang: systemLanguage(),
    dark: nativeTheme.shouldUseDarkColors,
    version: app.getVersion(),
    shortcuts: {
      region: { label: shortcutLabel(keys.region), taken: isShortcutTaken('region') },
      screen: { label: shortcutLabel(keys.screen), taken: isShortcutTaken('screen') },
    },
    openLabel: await primaryLabel(),
    update: updateState(),
  };
}

/** SnapQR's own pages; web pages shown in the device window are never added. */
const uiPages = new Set<WebContents>();

export function registerUi(wc: WebContents): void {
  uiPages.add(wc);
  watchPage(wc);
  wc.once('destroyed', () => uiPages.delete(wc));
}

export async function broadcastState(): Promise<void> {
  const state = await appState();
  for (const wc of uiPages) if (!wc.isDestroyed()) wc.send('app-state', state);
}

export function watchState(): void {
  nativeTheme.themeSource = getSettings().appearance;
  nativeTheme.on('updated', () => void broadcastState());
  onSettingsChange((s, prev) => {
    if (s.appearance !== prev.appearance) nativeTheme.themeSource = s.appearance;
    void broadcastState();
  });
  onShortcutsTaken(() => void broadcastState());
}

export function isUi(wc: WebContents): boolean {
  return uiPages.has(wc);
}
