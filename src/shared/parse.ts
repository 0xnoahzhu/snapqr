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
    const digits = Number(u.searchParams.get('digits')) || 6;
    if (u.hostname === 'hotp') fields.push({ key: 'type', value: 'value.hotp', translate: true, params: { d: digits } });
    else fields.push({ key: 'type', value: 'value.totp', translate: true, params: { d: digits, p: Number(u.searchParams.get('period')) || 30 } });
  } catch {
    /* keep empty fields */
  }
  return make('otp', { fields, warnings: ['otp'] });
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function email(uri: string, to: string, subject: string, body: string): ParsedContent {
  const fields: Field[] = [{ key: 'to', value: to }];
  if (subject) fields.push({ key: 'subject', value: subject });
  if (body) fields.push({ key: 'message', value: body });
  return make('email', { uri, fields });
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
    const [addr, query = ''] = text.slice(7).split('?');
    const q = new URLSearchParams(query);
    return email(text, safeDecode(addr), q.get('subject') ?? '', q.get('body') ?? '');
  }
  if (lower.startsWith('matmsg:')) {
    const kv = new Map(splitEscaped(text.slice(7)));
    const to = kv.get('TO') ?? '';
    const q = new URLSearchParams();
    if (kv.get('SUB')) q.set('subject', kv.get('SUB')!);
    if (kv.get('BODY')) q.set('body', kv.get('BODY')!);
    const qs = q.toString().replace(/\+/g, '%20');
    return email(`mailto:${to}${qs ? `?${qs}` : ''}`, to, kv.get('SUB') ?? '', kv.get('BODY') ?? '');
  }
  if (lower.startsWith('tel:')) {
    return make('phone', { uri: text, fields: [{ key: 'number', value: text.slice(4) }] });
  }
  if (lower.startsWith('smsto:') || lower.startsWith('sms:')) {
    const body = text.slice(text.indexOf(':') + 1);
    const [num, ...msg] = body.split(':');
    const number = num.split('?')[0];
    const message = msg.join(':') || new URLSearchParams(num.split('?')[1] ?? '').get('body') || '';
    const fields: Field[] = [{ key: 'number', value: number }];
    if (message) fields.push({ key: 'message', value: message });
    // Messages fills in the text too, so the message isn't lost; nothing is sent until the user sends it.
    return make('sms', { uri: `sms:${number}${message ? `&body=${encodeURIComponent(message)}` : ''}`, fields });
  }
  if (lower.startsWith('geo:')) {
    const [lat, lng] = text.slice(4).split(/[,?;]/).map((v) => Number(v));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return make('text');
    // Apple Maps: the Maps app on a Mac, the web map elsewhere.
    return make('geo', {
      uri: `https://maps.apple.com/?ll=${lat},${lng}&q=${lat},${lng}`,
      fields: [{ key: 'latitude', value: String(lat) }, { key: 'longitude', value: String(lng) }],
    });
  }
  // Other app links such as weixin://, alipays://, mailto variants...
  if (/^[a-z][a-z0-9+.-]{1,30}:\/\/\S+$/i.test(text) && !lower.startsWith('javascript:') && !lower.startsWith('file:')) {
    return make('link', { uri: text });
  }
  return make('text');
}
