import { create } from 'zustand';
import type { CodeQuery, Message, ResultsPayload, ScanResult, StatusPayload } from '../../shared/types';
import { api } from '../ui/api';

export type View = 'list' | 'detail' | 'busy' | 'empty' | 'status';
export type Range = 'all' | 'today' | 'week' | 'month' | 'custom';

/** Codes are fetched from the main process a page at a time as the list scrolls. */
export const PAGE = 60;
const DAY = 86_400_000;

export const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

interface Toast {
  message: Message;
  undo?: () => void;
}

interface PanelStore {
  view: View;
  /** The codes loaded so far for the current search and dates, newest first. */
  items: ScanResult[];
  /** How many codes match; more than items.length means there is more to load. */
  total: number;
  /** How many codes are saved in all. */
  all: number;
  /** Local days with codes ("2026-12-03"), for the calendar. */
  days: Set<string>;
  loading: boolean;
  query: string;
  range: Range;
  /** Custom range: the first and second day picked (start-of-day times). */
  calA: number | null;
  calB: number | null;
  calOpen: boolean;
  /** The month the calendar shows (its first day). */
  calMonth: number;
  /** The code whose details are open. */
  detail: ScanResult | null;
  /** Codes from the scan that just happened, marked NEW. */
  fresh: Set<string>;
  empty: Message | null;
  status: StatusPayload | null;
  /** Shown secrets ("<id>:<field>"). */
  revealed: Record<string, boolean>;
  toast: Toast | null;
  /** The update banner put away (status and version), until the update moves on. */
  hiddenUpdate: string | null;
  /** Bumped when the list should scroll back to the top. */
  scrollKey: number;

  reset: () => void;
  load: (keep?: boolean) => Promise<void>;
  loadMore: () => Promise<void>;
  setQuery: (q: string) => void;
  setRange: (r: Range) => void;
  toggleCalendar: () => void;
  pickDay: (day: number) => void;
  setCalMonth: (first: number) => void;
  open: (r: ScanResult) => void;
  back: () => void;
  step: (dir: 1 | -1) => Promise<void>;
  remove: (r: ScanResult) => Promise<void>;
  showResults: (p: ResultsPayload) => void;
  setBusy: (busy: boolean) => void;
  setStatus: (s: StatusPayload) => void;
  toggleReveal: (key: string) => void;
  flash: (m: Message, undo?: () => void) => void;
  hideUpdate: (key: string) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let queryTimer: ReturnType<typeof setTimeout> | undefined;
/** Answers to an older query are dropped. */
let requestId = 0;

const thisMonth = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
};

/** The scan-time window for the date filter. */
function timeWindow(s: Pick<PanelStore, 'range' | 'calA' | 'calB'>): Pick<CodeQuery, 'from' | 'to'> {
  const today = startOfDay(Date.now());
  if (s.range === 'today') return { from: today };
  if (s.range === 'week') return { from: today - 6 * DAY };
  if (s.range === 'month') return { from: today - 29 * DAY };
  if (s.range === 'custom' && s.calA !== null) {
    const b = s.calB ?? s.calA;
    return { from: Math.min(s.calA, b), to: Math.max(s.calA, b) + DAY - 1 };
  }
  return {};
}

const initial = () => ({
  view: 'list' as View,
  query: '',
  range: 'all' as Range,
  calA: null,
  calB: null,
  calOpen: false,
  calMonth: thisMonth(),
  detail: null,
  revealed: {},
});

export const usePanel = create<PanelStore>((set, get) => ({
  ...initial(),
  items: [],
  total: 0,
  all: 0,
  days: new Set(),
  // Until the first page arrives, so the first-run screen does not flash.
  loading: true,
  fresh: new Set(),
  empty: null,
  status: null,
  toast: null,
  hiddenUpdate: null,
  scrollKey: 0,

  // The panel hid: next time it opens on the list, with no search and no filter.
  reset: () => {
    set({ ...initial(), fresh: new Set(), scrollKey: get().scrollKey + 1 });
    void get().load();
  },

  /** Loads the first page again; with keep, as many codes as are loaded now (after a change, to stay in place). */
  load: async (keep = false) => {
    const s = get();
    const id = ++requestId;
    set({ loading: true });
    const limit = keep ? Math.max(PAGE, s.items.length) : PAGE;
    const page = await api.invoke('history:query', { q: s.query, ...timeWindow(s), offset: 0, limit });
    if (id !== requestId) return;
    set({ items: page.items, total: page.total, all: page.all, days: new Set(page.days), loading: false });
  },

  loadMore: async () => {
    const s = get();
    if (s.loading || s.items.length >= s.total) return;
    const id = ++requestId;
    set({ loading: true });
    const page = await api.invoke('history:query', { q: s.query, ...timeWindow(s), offset: s.items.length, limit: PAGE });
    if (id !== requestId) return;
    const have = new Set(s.items.map((r) => r.id));
    set({ items: [...s.items, ...page.items.filter((r) => !have.has(r.id))], total: page.total, all: page.all, days: new Set(page.days), loading: false });
  },

  setQuery: (query) => {
    set({ query, scrollKey: get().scrollKey + 1 });
    clearTimeout(queryTimer);
    queryTimer = setTimeout(() => void get().load(), 120);
  },

  setRange: (range) => {
    set({ range, calA: null, calB: null, calOpen: false, scrollKey: get().scrollKey + 1 });
    void get().load();
  },

  toggleCalendar: () => {
    const s = get();
    if (s.range !== 'custom') set({ range: 'custom', calOpen: true });
    else set({ calOpen: !s.calOpen });
  },

  // The first click picks a day, the second makes a range with it; a third starts over.
  pickDay: (day) => {
    const s = get();
    if (s.calA === null || s.calB !== null) set({ calA: day, calB: null, range: 'custom' });
    else set({ calB: day, range: 'custom' });
    set({ scrollKey: get().scrollKey + 1 });
    void get().load();
  },

  setCalMonth: (calMonth) => set({ calMonth }),

  open: (detail) => set({ detail, view: 'detail' }),
  back: () => set({ detail: null, view: 'list' }),

  /** Next older (1) or newer (-1) code in the list, loading more when needed. */
  step: async (dir) => {
    const s = get();
    if (!s.detail) return;
    let i = s.items.findIndex((r) => r.id === s.detail!.id);
    if (i < 0) return;
    if (dir === 1 && i === s.items.length - 1) {
      await get().loadMore();
      i = get().items.findIndex((r) => r.id === s.detail!.id);
    }
    const next = get().items[i + dir];
    if (next) set({ detail: next });
  },

  remove: async (r) => {
    const removed = await api.invoke('history:remove', r.id);
    if (get().detail?.id === r.id) set({ detail: null, view: 'list' });
    if (removed) get().flash({ key: 'removed' }, () => void api.invoke('history:restore', removed.item, removed.index));
  },

  // A scan finished: one code opens on its own; several show in the list, marked NEW.
  showResults: (p) => {
    if (!p.results.length) {
      set({ empty: p.empty ?? null, view: 'empty' });
      return;
    }
    set({ ...initial(), fresh: new Set(p.results.map((r) => r.id)), scrollKey: get().scrollKey + 1 });
    if (p.results.length === 1) set({ detail: p.results[0], view: 'detail' });
    void get().load();
    if (p.autoCopied) get().flash({ key: 'autoCopied' });
  },

  setBusy: (busy) => {
    if (busy) set({ view: 'busy' });
    else if (get().view === 'busy') set({ view: 'list' });
  },
  setStatus: (status) => set({ status, view: 'status' }),
  toggleReveal: (key) => set((s) => ({ revealed: { ...s.revealed, [key]: !s.revealed[key] } })),
  flash: (message, undo) => {
    set({ toast: { message, undo } });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: null }), undo ? 4000 : 1600);
  },
  hideUpdate: (hiddenUpdate) => set({ hiddenUpdate }),
}));
