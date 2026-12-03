import { shell } from 'electron';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseContent } from '../shared/parse';

/** vCard text escaping (RFC 6350): backslash, comma, semicolon and line breaks. */
const esc = (v: string) => v.replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** A vCard for a scanned contact: the code's own vCard, or one built from a MECARD. */
export function toVCard(text: string): string | null {
  const p = parseContent(text);
  if (p.kind !== 'contact') return null;
  if (/^begin:vcard/i.test(text.trim())) return text.trim().replace(/\r?\n/g, '\r\n') + '\r\n';
  const get = (k: string) => p.fields.filter((f) => f.key === k).map((f) => f.value);
  const name = get('name')[0] ?? '';
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${esc(name)}`, `N:${esc(name)};;;;`];
  for (const v of get('phone')) lines.push(`TEL:${esc(v)}`);
  for (const v of get('email')) lines.push(`EMAIL:${esc(v)}`);
  for (const v of get('company')) lines.push(`ORG:${esc(v)}`);
  for (const v of get('jobTitle')) lines.push(`TITLE:${esc(v)}`);
  for (const v of get('website')) lines.push(`URL:${esc(v)}`);
  for (const v of get('address')) lines.push(`ADR:;;${esc(v)};;;;`);
  lines.push('END:VCARD');
  return lines.join('\r\n') + '\r\n';
}

/** Opens the card in Contacts, which shows it and asks before adding it. */
export async function addContact(text: string): Promise<void> {
  const card = toVCard(text);
  if (!card) return;
  const dir = join(tmpdir(), 'SnapQR');
  mkdirSync(dir, { recursive: true });
  const name = (parseContent(text).fields.find((f) => f.key === 'name')?.value || 'Contact').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 60) || 'Contact';
  const file = join(dir, `${name}.vcf`);
  writeFileSync(file, card);
  await shell.openPath(file);
}
