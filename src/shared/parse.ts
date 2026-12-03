import type { ContentKind, Field, ParsedContent, WarningKey } from './types';

const SHORTENERS = new Set([
  'bit.ly', 't.co', 'tinyurl.com', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly', 'cutt.ly',
  'shorturl.at', 't.cn', 'dwz.cn', 'url.cn', 'suo.im', 'u.nu', 'reurl.cc', 's.id', 'tiny.cc', 'v.gd',
]);

function make(kind: ContentKind, extra: Partial<ParsedContent> = {}): ParsedContent {
  return { kind, fields: [], warnings: [], ...extra };
}

/** Splits "K:v;K2:v2;" honouring backslash escapes, as used by WIFI: and MECARD:. */
function splitEscaped(body: string): [string, string][] {
  const out: [string, string][] = [];
  let cur = '';
  let esc = false;
  const parts: string[] = [];
  for (const ch of body) {
    if (esc) {
      cur += ch;
      esc = false;
    } else if (ch === '\\') esc = true;
    else if (ch === ';') {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) parts.push(cur);
  for (const p of parts) {
    const i = p.indexOf(':');
    if (i > 0) out.push([p.slice(0, i).toUpperCase(), p.slice(i + 1)]);
  }
  return out;
}

export function urlWarnings(u: URL): WarningKey[] {
  const w: WarningKey[] = [];
  const host = u.hostname.toLowerCase();
  if (u.protocol === 'http:') w.push('http');
  if (u.username || u.password) w.push('userinfo');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) w.push('ip');
  if (host.split('.').some((l) => l.startsWith('xn--'))) w.push('punycode');
  if (SHORTENERS.has(host)) w.push('shortener');
  return w;
}

function parseUrl(text: string): ParsedContent | null {
  let candidate = text;
  if (/^www\.[^\s]+\.[^\s]+$/i.test(candidate)) candidate = `https://${candidate}`;
  if (!/^https?:\/\/\S+$/i.test(candidate)) return null;
  try {
    const u = new URL(candidate);
    return make('url', { uri: u.href, host: u.hostname, warnings: urlWarnings(u) });
  } catch {
    return null;
  }
}

function parseWifi(text: string): ParsedContent {
  const kv = new Map(splitEscaped(text.slice(5)));
  const fields: Field[] = [{ key: 'network', value: kv.get('S') ?? '' }];
  const type = kv.get('T') ?? '';
  if (kv.get('P')) fields.push({ key: 'password', value: kv.get('P')!, secret: true });
  fields.push(type ? { key: 'security', value: type } : { key: 'security', value: 'value.none', translate: true });
  if (kv.get('H') === 'true') fields.push({ key: 'hidden', value: 'value.yes', translate: true });
  return make('wifi', { fields });
}

function parseVCard(text: string): ParsedContent {
  const fields: Field[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const i = raw.indexOf(':');
    if (i < 0) continue;
    const key = raw.slice(0, i).split(';')[0].toUpperCase();
    const value = raw.slice(i + 1).trim();
    if (!value) continue;
    if (key === 'FN') fields.push({ key: 'name', value });
    else if (key === 'N' && !fields.some((f) => f.key === 'name')) fields.push({ key: 'name', value: value.split(';').filter(Boolean).reverse().join(' ') });
    else if (key === 'TEL') fields.push({ key: 'phone', value });
    else if (key === 'EMAIL') fields.push({ key: 'email', value });
    else if (key === 'ORG') fields.push({ key: 'company', value: value.replace(/;/g, ' ') });
    else if (key === 'TITLE') fields.push({ key: 'jobTitle', value });
    else if (key === 'URL') fields.push({ key: 'website', value });
  }
  return make('contact', { fields });
}

function parseMecard(text: string): ParsedContent {
  const fields: Field[] = [];
  for (const [k, v] of splitEscaped(text.slice(7))) {
    if (!v) continue;
    if (k === 'N') fields.push({ key: 'name', value: v.split(',').reverse().join(' ').trim() });
    else if (k === 'TEL') fields.push({ key: 'phone', value: v });
    else if (k === 'EMAIL') fields.push({ key: 'email', value: v });
    else if (k === 'ORG') fields.push({ key: 'company', value: v });
    else if (k === 'URL') fields.push({ key: 'website', value: v });
    else if (k === 'ADR') fields.push({ key: 'address', value: v.replace(/,/g, ' ') });
  }
  return make('contact', { fields });
}

function parseOtp(text: string): ParsedContent {
  const fields: Field[] = [];
  try {
    const u = new URL(text);
    const label = decodeURIComponent(u.pathname.replace(/^\/+/, ''));
    const issuer = u.searchParams.get('issuer');
    if (issuer) fields.push({ key: 'service', value: issuer });
    if (label) fields.push({ key: 'account', value: label });
    const secret = u.searchParams.get('secret');
    if (secret) fields.push({ key: 'secret', value: secret, secret: true });
  } catch {
    /* keep empty fields */
  }
  return make('otp', { fields, warnings: ['otp'] });
}

/** Works out what a decoded string is, so the UI can offer the right actions. */
export function parseContent(raw: string): ParsedContent {
  const text = raw.trim();
  const lower = text.toLowerCase();

  const url = parseUrl(text);
  if (url) return url;

  if (lower.startsWith('wifi:')) return parseWifi(text);
  if (lower.startsWith('begin:vcard')) return parseVCard(text);
  if (lower.startsWith('mecard:')) return parseMecard(text);
  if (lower.startsWith('otpauth://')) return parseOtp(text);

  if (lower.startsWith('mailto:')) {
    const addr = decodeURIComponent(text.slice(7).split('?')[0]);
    return make('email', { uri: text, fields: [{ key: 'to', value: addr }] });
  }
  if (lower.startsWith('matmsg:')) {
    const kv = new Map(splitEscaped(text.slice(7)));
    const to = kv.get('TO') ?? '';
    const q = new URLSearchParams();
    if (kv.get('SUB')) q.set('subject', kv.get('SUB')!);
    if (kv.get('BODY')) q.set('body', kv.get('BODY')!);
    const qs = q.toString().replace(/\+/g, '%20');
    return make('email', { uri: `mailto:${to}${qs ? `?${qs}` : ''}`, fields: [{ key: 'to', value: to }] });
  }
  if (lower.startsWith('tel:')) {
    return make('phone', { uri: text, fields: [{ key: 'number', value: text.slice(4) }] });
  }
  if (lower.startsWith('smsto:') || lower.startsWith('sms:')) {
    const body = text.slice(text.indexOf(':') + 1);
    const [num, ...msg] = body.split(':');
    const fields: Field[] = [{ key: 'number', value: num.split('?')[0] }];
    if (msg.length) fields.push({ key: 'message', value: msg.join(':') });
    return make('sms', { uri: `sms:${num}`, fields });
  }
  if (lower.startsWith('geo:')) {
    const [lat, lng] = text.slice(4).split(/[,?;]/);
    return make('geo', {
      uri: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`,
      fields: [{ key: 'coords', value: `${lat}, ${lng}` }],
    });
  }
  // Other app links such as weixin://, alipays://, mailto variants...
  if (/^[a-z][a-z0-9+.-]{1,30}:\/\/\S+$/i.test(text) && !lower.startsWith('javascript:') && !lower.startsWith('file:')) {
    return make('link', { uri: text });
  }
  return make('text');
}
