import type { Translate } from '../../shared/i18n';
import type { ContentKind, ScanResult } from '../../shared/types';

export function badgeColors(kind: ContentKind): { background: string; color: string } {
  if (kind === 'url' || kind === 'link') return { background: 'var(--b-url)', color: 'var(--b-url-fg)' };
  if (kind === 'wifi') return { background: 'var(--b-wifi)', color: 'var(--b-wifi-fg)' };
  return { background: 'var(--b-other)', color: 'var(--b-other-fg)' };
}

export function timeAgo(t: Translate, at: number): string {
  const m = Math.floor((Date.now() - at) / 60000);
  if (m < 1) return t('now');
  if (m < 60) return t('mins', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('hours', { n: h });
  return t('days', { n: Math.floor(h / 24) });
}

/** One line describing a result, for history rows. */
export function shortText(r: ScanResult): string {
  const p = r.parsed;
  if (p.kind === 'url') return r.text.replace(/^https?:\/\//i, '');
  const first = p.fields.find((f) => !f.secret && !f.translate);
  return first?.value || r.text;
}

/** "https://", "example.com", "/path?q" so the real host can be shown in bold. */
export function splitUrl(text: string, host: string): [string, string, string] {
  const i = text.toLowerCase().indexOf(host.toLowerCase());
  if (i < 0) return ['', text, ''];
  return [text.slice(0, i), text.slice(i, i + host.length), text.slice(i + host.length)];
}
