// What a saved code looks like in the list and on its details page, per kind (see the "10 种内容" board in the
// prototype canvas). Pure: actions are named here and carried out by the views.
import type { StringKey, Translate } from '../../shared/i18n';
import type { ContentKind, Field, ScanResult } from '../../shared/types';
import type { IconName } from '../ui/Icon';

export const KIND_STYLE: Record<ContentKind, { color: string; icon: IconName }> = {
  url: { color: '#2f7cf6', icon: 'link' },
  link: { color: '#8c5ae6', icon: 'open' },
  wifi: { color: '#0aa5a0', icon: 'wifi' },
  email: { color: '#f08a24', icon: 'mail' },
  phone: { color: '#2fb55a', icon: 'call' },
  sms: { color: '#e0499a', icon: 'message' },
  geo: { color: '#e5484d', icon: 'pin' },
  contact: { color: '#a07a52', icon: 'person' },
  otp: { color: '#c99a06', icon: 'lock' },
  text: { color: '#8e8e93', icon: 'text' },
};

/** The main button on a code's details page. */
export type Primary =
  | { kind: 'open-url'; uri: string }
  | { kind: 'open-uri'; uri: string; label: string }
  | { kind: 'copy'; value: string; label: string }
  | { kind: 'contact'; label: string }
  | { kind: 'search'; label: string };

export interface Described {
  label: string;
  color: string;
  icon: IconName;
  title: string;
  /** Second line under the title on the details page. */
  sub: string;
  /** Second line of the list row: the kind and a detail, or the first warning. */
  line2: string;
  warned: boolean;
  /** Hover copy on the row; none for 2FA, so a secret key isn't copied by accident. */
  quick: { label: string; value: string } | null;
  /** The copy icon beside the main button; none where the main button copies already. */
  copy: { label: string; value: string } | null;
  primary: Primary | null;
  /** The raw link, shown in monospace (links, app links). */
  mono: string;
  /** The whole text (text codes). */
  prose: string;
  map: { lat: number; lng: number } | null;
  /** Initials for a contact's avatar. */
  avatar: string;
  note: string;
}

const field = (r: ScanResult, key: Field['key']) => r.parsed.fields.find((f) => f.key === key)?.value ?? '';

/** Groups a phone number the common way for the two formats SnapQR sees most; others stay as they are. */
export function formatPhone(n: string): string {
  const d = n.replace(/[^\d+]/g, '');
  let m = d.match(/^\+?1(\d{3})(\d{3})(\d{4})$/);
  if (m && d.startsWith('+')) return `+1 ${m[1]} ${m[2]}-${m[3]}`;
  m = d.match(/^\+86(1\d{2})(\d{4})(\d{4})$/);
  if (m) return `+86 ${m[1]} ${m[2]} ${m[3]}`;
  return n;
}

export function describe(r: ScanResult, t: Translate, appName = ''): Described {
  const p = r.parsed;
  const { color, icon } = KIND_STYLE[p.kind];
  const d: Described = {
    label: t(`kind.${p.kind}` as StringKey), color, icon, title: r.text, sub: '', line2: '', warned: false,
    quick: null, copy: null, primary: null, mono: '', prose: '', map: null, avatar: '', note: '',
  };
  let extra = '';
  switch (p.kind) {
    case 'url': {
      const host = p.host ?? '';
      const at = r.text.toLowerCase().indexOf(host.toLowerCase());
      const rest = at >= 0 ? r.text.slice(at + host.length) : '';
      d.title = host || r.text;
      d.sub = rest === '/' ? '' : rest;
      d.mono = r.text;
      d.quick = d.copy = { label: t('copyLink'), value: r.text };
      d.primary = { kind: 'open-url', uri: p.uri ?? r.text };
      extra = d.sub;
      break;
    }
    case 'link': {
      const scheme = r.text.split(':')[0].toLowerCase();
      d.title = appName || `${scheme}:`;
      d.mono = r.text;
      d.note = appName ? t('noteLink', { x: appName }) : t('noteLinkNone', { x: `${scheme}:` });
      d.quick = d.copy = { label: t('copyLink'), value: r.text };
      d.primary = appName ? { kind: 'open-uri', uri: p.uri ?? r.text, label: t('openIn', { x: appName }) } : null;
      extra = r.text.replace(/^[^:]+:\/*/, '');
      break;
    }
    case 'wifi': {
      const name = field(r, 'network');
      const pass = field(r, 'password');
      const sec = p.fields.find((f) => f.key === 'security');
      d.title = name;
      d.sub = pass ? (sec && !sec.translate ? sec.value : '') : t('openNetwork');
      d.note = t('noteWifi', { x: name });
      d.primary = pass ? { kind: 'copy', value: pass, label: t('copyPassword') } : { kind: 'copy', value: name, label: t('copyNetworkName') };
      d.quick = { label: d.primary.label, value: d.primary.value };
      extra = d.sub;
      break;
    }
    case 'email': {
      const to = field(r, 'to');
      d.title = to;
      d.sub = field(r, 'subject');
      if (d.sub || field(r, 'message')) d.note = t('noteEmail');
      d.quick = d.copy = { label: t('copyAddress'), value: to };
      d.primary = { kind: 'open-uri', uri: p.uri ?? r.text, label: t('writeEmail') };
      extra = d.sub;
      break;
    }
    case 'phone': {
      const n = field(r, 'number');
      d.title = formatPhone(n);
      d.note = t('notePhone');
      d.quick = d.copy = { label: t('copyNumber'), value: n };
      d.primary = { kind: 'open-uri', uri: p.uri ?? r.text, label: t('call') };
      break;
    }
    case 'sms': {
      const n = field(r, 'number');
      const msg = field(r, 'message');
      d.title = formatPhone(n);
      d.sub = msg ? `“${msg}”` : '';
      d.note = t('noteSms');
      d.quick = d.copy = { label: t('copyNumber'), value: n };
      d.primary = { kind: 'open-uri', uri: p.uri ?? r.text, label: t('sendMessage') };
      extra = d.sub;
      break;
    }
    case 'geo': {
      const lat = Number(field(r, 'latitude'));
      const lng = Number(field(r, 'longitude'));
      const deg = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;
      d.title = `${deg(lat, 'N', 'S')}, ${deg(lng, 'E', 'W')}`;
      d.map = { lat, lng };
      d.quick = d.copy = { label: t('copyCoordinates'), value: `${lat}, ${lng}` };
      d.primary = { kind: 'open-uri', uri: p.uri ?? r.text, label: t('openInMaps') };
      break;
    }
    case 'contact': {
      const name = field(r, 'name');
      d.title = name || t('kind.contact');
      d.sub = [field(r, 'jobTitle'), field(r, 'company')].filter(Boolean).join(' · ');
      d.avatar = name.split(/\s+/).filter(Boolean).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase();
      d.note = t('noteContact');
      const card = p.fields.filter((f) => !f.secret).map((f) => f.value).join('\n');
      d.quick = d.copy = { label: t('copyContact'), value: card };
      d.primary = { kind: 'contact', label: t('addToContacts') };
      extra = d.sub;
      break;
    }
    case 'otp': {
      d.title = field(r, 'service') || t('kind.otp');
      d.sub = field(r, 'account');
      const secret = field(r, 'secret');
      d.primary = secret ? { kind: 'copy', value: secret, label: t('copySecret') } : null;
      break;
    }
    default: {
      const lines = r.text.split(/\r?\n/).filter((l) => l.trim());
      d.title = lines[0] ?? r.text;
      d.prose = r.text;
      d.note = t('chars', { n: [...r.text].length });
      d.quick = d.copy = { label: t('copyText'), value: r.text };
      d.primary = { kind: 'search', label: t('searchWeb') };
      extra = lines[1] ?? '';
    }
  }
  const warn = p.warnings[0];
  d.warned = !!warn;
  d.line2 = warn ? p.warnings.map((w) => t(`warnShort.${w}` as StringKey)).join(' · ') : extra ? `${d.label} · ${extra}` : d.label;
  return d;
}

/** Translated value of a field (Yes, None, "Time-based · 6 digits · every 30 s"). */
export function fieldValue(f: Field, t: Translate): string {
  return f.translate ? t(f.value as StringKey, f.params) : f.value;
}
