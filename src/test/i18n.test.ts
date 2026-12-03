import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANGUAGES, matchSystemLanguage, translator } from '../shared/i18n';

test('system language matching', () => {
  assert.equal(matchSystemLanguage(['zh-Hans-CN']), 'zh');
  assert.equal(matchSystemLanguage(['zh-CN']), 'zh');
  assert.equal(matchSystemLanguage(['zh-Hant-TW']), 'zh-Hant');
  assert.equal(matchSystemLanguage(['zh-HK']), 'zh-Hant');
  assert.equal(matchSystemLanguage(['pt-PT']), 'pt-BR');
  assert.equal(matchSystemLanguage(['fr-CA']), 'fr');
  assert.equal(matchSystemLanguage(['sv-SE', 'de-DE']), 'de');
  assert.equal(matchSystemLanguage(['sv-SE']), 'en');
  assert.equal(matchSystemLanguage([]), 'en');
});

test('translator fills placeholders and falls back to English', () => {
  assert.equal(translator('en')('searchCodes', { n: 3 }), 'Search 3 codes');
  const zh = JSON.parse(readFileSync(join(process.cwd(), 'src/shared/locales/zh.json'), 'utf8')) as Record<string, string>;
  assert.equal(translator('zh')('openIn', { x: 'Chrome' }), zh.openIn.replace('{x}', 'Chrome'));
});

test('every locale has every string with the same placeholders', () => {
  // Locale files are next to the sources; tests run from dist/test.
  const dir = join(process.cwd(), 'src/shared/locales');
  const en = JSON.parse(readFileSync(join(dir, 'en.json'), 'utf8')) as Record<string, string>;
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert.equal(files.length, LANGUAGES.length);
  const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const f of files) {
    const dict = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Record<string, string>;
    assert.deepEqual(Object.keys(dict), Object.keys(en), f);
    for (const k of Object.keys(en)) assert.equal(holes(dict[k]), holes(en[k]), `${f} ${k}`);
    assert.equal(dict.blurLevels.split('|').length, 5, `${f} blurLevels`);
  }
});
