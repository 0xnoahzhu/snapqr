import { useEffect } from 'react';
import { create } from 'zustand';
import { translator, type Translate } from '../../shared/i18n';
import type { AppState, Settings } from '../../shared/types';
import { api } from './api';

interface AppStore {
  app: AppState | null;
  t: Translate;
  setApp: (app: AppState) => void;
  /** Saves a settings change; the main process broadcasts the result back to every page. */
  setSettings: (patch: Partial<Settings>) => void;
}

/** Settings, language and appearance, mirrored from the main process. */
export const useApp = create<AppStore>((set, get) => ({
  app: null,
  t: translator('en'),
  setApp: (app) => {
    const prev = get().app;
    set({ app, t: prev?.lang === app.lang ? get().t : translator(app.lang) });
    document.documentElement.lang = app.lang;
    document.documentElement.className = app.dark ? 'dark' : 'light';
  },
  setSettings: (patch) => {
    const app = get().app;
    // Show the change right away (sliders), then let the main process confirm it.
    if (app) set({ app: { ...app, settings: { ...app.settings, ...patch } } });
    void api.invoke('settings:set', patch);
  },
}));

/** Loads the app state once and keeps it in sync. Call from each page's root component. */
export function useAppSync(): AppState | null {
  const app = useApp((s) => s.app);
  useEffect(() => {
    const { setApp } = useApp.getState();
    const off = api.on('app-state', setApp);
    void api.invoke('app:state').then(setApp);
    return off;
  }, []);
  return app;
}

export const useT = (): Translate => useApp((s) => s.t);
