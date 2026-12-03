import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseContent } from '../shared/parse';

test('urls get the host and safety hints', () => {
  const p = parseContent('http://xn--pple-43d.com/login');
  assert.equal(p.kind, 'url');
  assert.equal(p.host, 'xn--pple-43d.com');
  assert.deepEqual(p.warnings, ['http', 'punycode']);
  assert.equal(parseContent('www.example.com').uri, 'https://www.example.com/');
  assert.deepEqual(parseContent('https://example.com').warnings, []);
  assert.deepEqual(parseContent('https://bit.ly/x').warnings, ['shortener']);
  assert.deepEqual(parseContent('https://paypal.com@evil.io').warnings, ['userinfo']);
  assert.deepEqual(parseContent('http://203.0.113.24/login').warnings, ['http', 'ip']);
});

test('wifi with escaped characters', () => {
  const p = parseContent('WIFI:T:WPA;S:My\\;Net;P:pa\\:ss;H:true;;');
  assert.equal(p.kind, 'wifi');
  assert.deepEqual(
    p.fields.map((f) => [f.key, f.value]),
    [['network', 'My;Net'], ['password', 'pa:ss'], ['security', 'WPA'], ['hidden', 'value.yes']],
  );
  assert.ok(p.fields[1].secret);
});

test('other kinds', () => {
  assert.equal(parseContent('mailto:a@b.com?subject=hi').kind, 'email');
  assert.equal(parseContent('tel:+8613800000000').kind, 'phone');
  assert.equal(parseContent('SMSTO:10086:CXLL').fields[1].value, 'CXLL');
  assert.equal(parseContent('geo:31.23,121.47').kind, 'geo');
  assert.equal(parseContent('MECARD:N:Zhu,Noah;TEL:123;;').fields[0].value, 'Noah Zhu');
  assert.equal(parseContent('BEGIN:VCARD\nVERSION:3.0\nFN:Noah\nTEL:1\nEND:VCARD').fields.length, 2);
  assert.equal(parseContent('otpauth://totp/GitHub:noah?secret=ABC&issuer=GitHub').kind, 'otp');
  assert.equal(parseContent('weixin://dl/business/?t=abc').kind, 'link');
  assert.equal(parseContent('javascript://alert(1)').kind, 'text');
  assert.equal(parseContent('hello world').kind, 'text');
});
