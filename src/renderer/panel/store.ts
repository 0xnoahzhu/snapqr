import { create } from 'zustand';
import type { Message, ResultsPayload, ScanResult, StatusPayload } from '../../shared/types';
import { api } from '../ui/api';

export type View = 'home' | 'busy' | 'results' | 'empty' | 'history' | 'settings' | 'status';

interface PanelStore {
  view: View;
  results: ScanResult[];
  empty: Message | null;
  status: StatusPayload | null;
  history: ScanResult[];
  /** Ids of results whose secrets (Wi-Fi password, 2FA key) are shown. */
  revealed: Record<string, boolean>;
  toast: Message | null;
  /** The update banner put away (status and version), until the update moves on. */
  hiddenUpdate: string | null;
  go: (view: View) => void;
  showResults: (p: ResultsPayload) => void;
  showOne: (r: ScanResult) => void;
  setBusy: (busy: boolean) => void;
  setStatus: (s: StatusPayload) => void;
  toggleReveal: (id: string) => void;
  flash: (m: Message) => void;
  loadHistory: () => Promise<void>;
  clearHistory: () => Promise<void>;
  hideUpdate: (key: string) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const usePanel = create<PanelStore>((set, get) => ({
  view: 'home',
  results: [],
  empty: null,
  status: null,
  history: [],
  revealed: {},
  toast: null,
  hiddenUpdate: null,
  go: (view) => {
    set({ view });
    if (view === 'home' || view === 'history') void get().loadHistory();
  },
  showResults: (p) => {
    set({ results: p.results, empty: p.empty ?? null, view: p.results.length ? 'results' : 'empty', revealed: {} });
    if (p.autoCopied) get().flash({ key: 'autoCopied' });
    void get().loadHistory();
  },
  showOne: (r) => set({ results: [r], empty: null, view: 'results', revealed: {} }),
  setBusy: (busy) => {
    if (busy) set({ view: 'busy' });
    else if (get().view === 'busy') set({ view: 'home' });
  },
  setStatus: (status) => set({ status, view: 'status' }),
  toggleReveal: (id) => set((s) => ({ revealed: { ...s.revealed, [id]: !s.revealed[id] } })),
  flash: (toast) => {
    set({ toast });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: null }), 1600);
  },
  loadHistory: async () => set({ history: await api.invoke('history:get') }),
  clearHistory: async () => {
    await api.invoke('history:clear');
    set({ history: [] });
  },
  hideUpdate: (hiddenUpdate) => set({ hiddenUpdate }),
}));
