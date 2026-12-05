// The panel's main view: every scanned code, newest first, with search and a date filter.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Translate } from '../../shared/i18n';
import type { ScanResult } from '../../shared/types';
import { api } from '../ui/api';
import { useApp, useT } from '../ui/appStore';
import { AppIcon, Icon } from '../ui/Icon';
import { describe } from './describe';
import { useAppName } from './links';
import { startOfDay, usePanel, type Range } from './store';
import { UpdateBanner } from './Update';

const DAY = 86_400_000;
const HEAD = 30;
const ROW = 47;
/** Rows drawn above and below the visible part, so fast scrolling doesn't show gaps. */
const OVERSCAN = 400;

const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function dayLabel(t: Translate, lang: string, time: number): string {
  const today = startOfDay(Date.now());
  const day = startOfDay(time);
  if (day === today) return t('today');
  if (day === today - DAY) return t('yesterday');
  const sameYear = new Date(day).getFullYear() === new Date(today).getFullYear();
  return new Date(day).toLocaleDateString(lang, { weekday: 'short', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

export const timeLabel = (lang: string, time: number) => new Date(time).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });

/** The window's top bar: room for the traffic lights, then the three ways to scan in one toolbar group. */
function ScanBar() {
  const t = useT();
  const app = useApp((s) => s.app)!;
  const tip = (label: string, keys: string) => (keys ? `${label}  ${keys}` : label);
  return (
    <div className="wbar">
      <span style={{ flex: 1 }} />
      <span className="glass">
        <button aria-label={t('snapArea')} title={tip(t('snapArea'), app.shortcuts.region.label)} onClick={() => void api.invoke('scan:region')}>
          <Icon name="region" size={18} />
        </button>
        <button aria-label={t('fullScreen')} title={tip(t('fullScreen'), app.shortcuts.screen.label)} onClick={() => void api.invoke('scan:screen')}>
          <Icon name="screen" size={18} />
        </button>
        <button aria-label={t('openImage')} title={tip(t('openImage'), '⌘O')} onClick={() => void api.invoke('scan:pick-file')}>
          <Icon name="image" size={18} />
        </button>
      </span>
    </div>
  );
}

function Search() {
  const t = useT();
  const lang = useApp((s) => s.app?.lang ?? 'en');
  const query = usePanel((s) => s.query);
  const all = usePanel((s) => s.all);
  const setQuery = usePanel((s) => s.setQuery);
  const ref = useRef<HTMLInputElement>(null);
  // Typing goes straight to the search when the panel opens.
  useEffect(() => {
    const focus = () => usePanel.getState().view === 'list' && ref.current?.focus({ preventScroll: true });
    addEventListener('focus', focus);
    return () => removeEventListener('focus', focus);
  }, []);
  return (
    <div className="searchbox">
      <Icon name="search" size={15} />
      <input
        ref={ref}
        className="search"
        type="search"
        aria-label={t('search')}
        placeholder={all === 1 ? t('searchOneCode') : t('searchCodes', { n: all.toLocaleString(lang) })}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        // The search has focus when the panel opens, so ⌘V lands here: an image is scanned, text is searched for.
        onPaste={(e) => {
          const d = e.clipboardData;
          if (!d.types.includes('text/plain') && [...d.items].some((i) => i.type.startsWith('image/'))) {
            e.preventDefault();
            void api.invoke('scan:clipboard');
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && query) {
            e.stopPropagation();
            setQuery('');
          }
        }}
      />
    </div>
  );
}

function rangeLabel(lang: string, a: number, b: number | null): string {
  const f = new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric' });
  if (b === null || a === b) return f.format(a);
  return f.formatRange(Math.min(a, b), Math.max(a, b));
}

function Chips() {
  const t = useT();
  const lang = useApp((s) => s.app?.lang ?? 'en');
  const { range, calA, calB, calOpen, setRange, toggleCalendar } = usePanel();
  const picked = range === 'custom' && calA !== null;
  const presets: [Range, string][] = [['all', t('rangeAll')], ['today', t('today')], ['week', t('last7')], ['month', t('last30')]];
  const shown = picked ? presets.slice(0, 1) : presets;
  const label = picked ? rangeLabel(lang, calA, calB) : '';
  return (
    <div className="seg chips" role="radiogroup" aria-label={t('pickDates')}>
      {shown.map(([id, text]) => (
        <button key={id} role="radio" aria-checked={range === id} className={range === id ? 'on' : ''} onClick={() => setRange(id)}>
          {text}
        </button>
      ))}
      <button
        role="radio"
        aria-checked={range === 'custom'}
        aria-expanded={calOpen}
        className={`cal-seg${picked ? ' range' : ''}${range === 'custom' ? ' on' : ''}`}
        aria-label={picked ? t('datesX', { x: label }) : t('pickDates')}
        title={picked ? t('datesX', { x: label }) : t('pickDates')}
        onClick={toggleCalendar}
      >
        <Icon name="calendar" size={16} />
        {picked && <span>{label}</span>}
      </button>
    </div>
  );
}

function Calendar() {
  const t = useT();
  const lang = useApp((s) => s.app?.lang ?? 'en');
  const { calMonth, calA, calB, days, pickDay, setCalMonth, toggleCalendar } = usePanel();
  const first = new Date(calMonth);
  // Weeks start on the locale's first day (Sunday in the US, Monday in most of Europe).
  const loc = new Intl.Locale(lang) as Intl.Locale & { getWeekInfo?: () => { firstDay: number } };
  const firstDay = (loc.getWeekInfo?.().firstDay ?? 1) % 7;
  const lead = (first.getDay() - firstDay + 7) % 7;
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const today = startOfDay(Date.now());
  const thisMonth = new Date(new Date(today).getFullYear(), new Date(today).getMonth(), 1).getTime();
  const lo = calA === null ? null : Math.min(calA, calB ?? calA);
  const hi = calA === null ? null : Math.max(calA, calB ?? calA);
  const weekday = new Intl.DateTimeFormat(lang, { weekday: 'narrow' });
  const names = Array.from({ length: 7 }, (_, i) => weekday.format(new Date(2024, 0, 7 + ((firstDay + i) % 7))));
  const fmt = new Intl.DateTimeFormat(lang, { dateStyle: 'medium' });
  const month = (n: number) => new Date(first.getFullYear(), first.getMonth() + n, 1).getTime();
  return (
    <div className="cal">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
        <button className="icon-btn" aria-label={t('prevMonth')} title={t('prevMonth')} onClick={() => setCalMonth(month(-1))}>
          <Icon name="back" size={14} />
        </button>
        <span style={{ fontWeight: 600 }}>{first.toLocaleDateString(lang, { month: 'long', year: 'numeric' })}</span>
        <button className="icon-btn" aria-label={t('nextMonth')} title={t('nextMonth')} disabled={calMonth >= thisMonth} style={{ opacity: calMonth >= thisMonth ? 0.3 : 1 }} onClick={() => setCalMonth(month(1))}>
          <Icon name="forward" size={14} />
        </button>
      </div>
      <div className="cal-grid" style={{ fontSize: 11, color: 'var(--fg3)', marginBottom: 2 }}>
        {names.map((n, i) => (
          <span key={i}>{n}</span>
        ))}
      </div>
      <div className="cal-grid">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = new Date(first.getFullYear(), first.getMonth(), i + 1).getTime();
          const end = day === lo || day === hi;
          const mid = lo !== null && hi !== null && day > lo && day < hi;
          return (
            <button key={i} className={`day${end ? ' end' : mid ? ' mid' : ''}`} disabled={day > today} aria-label={fmt.format(day)} aria-pressed={end || mid} style={{ fontWeight: day === today ? 700 : 400 }} onClick={() => pickDay(day)}>
              <span>{i + 1}</span>
              <i className={days.has(dayKey(day)) ? 'dot' : ''} />
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: 'var(--fg2)' }}>
        <span>{calA === null ? t('calPickHint') : calB === null ? t('calEndHint') : rangeLabel(lang, calA, calB)}</span>
        <button className="pill" style={{ height: 24 }} onClick={toggleCalendar}>
          {t('done')}
        </button>
      </div>
    </div>
  );
}

function Row({ r, top, last }: { r: ScanResult; top: number; last: boolean }) {
  const t = useT();
  const lang = useApp((s) => s.app?.lang ?? 'en');
  const fresh = usePanel((s) => s.fresh.has(r.id));
  const open = usePanel((s) => s.open);
  const flash = usePanel((s) => s.flash);
  const appName = useAppName(r);
  const d = describe(r, t, appName);
  return (
    <div className={`krow${fresh ? ' fresh' : ''}${last ? ' last' : ''}`} style={{ top }}>
      <button className="main" onClick={() => open(r)}>
        <span className="kt" style={{ width: 28, height: 28, borderRadius: 7, backgroundColor: d.color }}>
          <Icon name={d.icon} size={17} weight="semibold" />
        </span>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <span className="ell" style={{ fontWeight: 500 }}>
            {d.title}
          </span>
          <span className="ell" style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, letterSpacing: 0.06, color: d.warned ? 'var(--warn-fg)' : 'var(--fg2)' }}>
            {d.warned && <Icon name="warn" size={12} />}
            <span className="ell">{d.line2}</span>
          </span>
        </span>
        {fresh && <span className="mark-new">{t('newMark')}</span>}
        <span style={{ flex: 'none', fontSize: 11, color: 'var(--fg2)', fontVariantNumeric: 'tabular-nums' }}>{timeLabel(lang, r.time)}</span>
      </button>
      {d.quick && (
        <button className="icon-btn qc" aria-label={d.quick.label} title={d.quick.label} onClick={() => void api.invoke('copy', d.quick!.value).then(() => flash({ key: 'copied' }))}>
          <Icon name="copy" size={14} />
        </button>
      )}
    </div>
  );
}

type Entry = { kind: 'head'; key: string; label: string } | { kind: 'row'; r: ScanResult };

/** Draws only the rows in view, plus OVERSCAN pixels of rows above and below; asks for more codes near the end. */
function VirtualList() {
  const t = useT();
  const lang = useApp((s) => s.app?.lang ?? 'en');
  const items = usePanel((s) => s.items);
  const total = usePanel((s) => s.total);
  const scrollKey = usePanel((s) => s.scrollKey);
  const loadMore = usePanel((s) => s.loadMore);
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(400);

  const { entries, offsets } = useMemo(() => {
    const entries: Entry[] = [];
    let last = '';
    for (const r of items) {
      const key = dayKey(r.time);
      if (key !== last) entries.push({ kind: 'head', key, label: dayLabel(t, lang, r.time) });
      last = key;
      entries.push({ kind: 'row', r });
    }
    const offsets = [0];
    for (const e of entries) offsets.push(offsets[offsets.length - 1] + (e.kind === 'head' ? HEAD : ROW));
    return { entries, offsets };
  }, [items, t, lang]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
    setTop(0);
  }, [scrollKey]);

  // First entry that ends below the top of the drawn band, by binary search.
  const from = Math.max(0, top - OVERSCAN);
  const to = top + height + OVERSCAN;
  let lo = 0;
  let hi = entries.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (offsets[mid + 1] <= from) lo = mid + 1;
    else hi = mid;
  }
  const visible: number[] = [];
  for (let i = lo; i < entries.length && offsets[i] < to; i++) visible.push(i);
  const last = visible.length ? visible[visible.length - 1] : -1;

  useEffect(() => {
    if (items.length < total && last >= entries.length - 12) void loadMore();
  }, [last, entries.length, items.length, total, loadMore]);

  const more = items.length < total;
  return (
    <div ref={ref} className="list" onScroll={(e) => setTop(e.currentTarget.scrollTop)}>
      <div style={{ position: 'relative', height: offsets[entries.length] + (more ? ROW : 0) + 8 }}>
        {visible.map((i) => {
          const e = entries[i];
          return e.kind === 'head' ? (
            <div key={`h${e.key}`} className="day-head" style={{ top: offsets[i] }}>
              {e.label}
            </div>
          ) : (
            <Row key={e.r.id} r={e.r} top={offsets[i]} last={entries[i + 1]?.kind !== 'row'} />
          );
        })}
      </div>
    </div>
  );
}

function FirstRun() {
  const t = useT();
  const app = useApp((s) => s.app)!;
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '0 30px 30px', textAlign: 'center' }}>
      <AppIcon size={44} />
      <span style={{ fontWeight: 600, fontSize: 14 }}>{t('noScansYet')}</span>
      <span style={{ color: 'var(--fg2)', fontSize: 12.5 }}>{t('noScansHint')}</span>
      <button className="pill primary" onClick={() => void api.invoke('scan:region')}>
        <Icon name="region" size={14} />
        {t('snapArea')}
        {app.shortcuts.region.label && <span style={{ opacity: 0.8 }}>{app.shortcuts.region.label}</span>}
      </button>
    </div>
  );
}

function NoMatch() {
  const t = useT();
  const { query, setQuery, setRange } = usePanel();
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '48px 24px', textAlign: 'center', color: 'var(--fg2)' }}>
      <span>{query.trim() ? t('noMatch', { x: query.trim() }) : t('noCodesInDates')}</span>
      <button
        className="pill"
        onClick={() => {
          setQuery('');
          setRange('all');
        }}
      >
        {t('showAllDates')}
      </button>
    </div>
  );
}

export function ListView() {
  const { all, total, items, loading, calOpen } = usePanel();
  return (
    <div className="view">
      <div className="top">
        <ScanBar />
        <Search />
        <UpdateBanner />
        <Chips />
      </div>
      <div className="below">
        {all === 0 && !loading ? <FirstRun /> : total === 0 && !loading ? <NoMatch /> : items.length > 0 ? <VirtualList /> : <div style={{ flex: 1 }} />}
        {calOpen && <Calendar />}
      </div>
    </div>
  );
}
