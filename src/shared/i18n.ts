import en from './locales/en.json';
import zh from './locales/zh.json';
import zhHant from './locales/zh-Hant.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import de from './locales/de.json';
import it from './locales/it.json';
import ptBR from './locales/pt-BR.json';
import ru from './locales/ru.json';
import tr from './locales/tr.json';
import pl from './locales/pl.json';
import nl from './locales/nl.json';
import id from './locales/id.json';
import vi from './locales/vi.json';
import th from './locales/th.json';
import ar from './locales/ar.json';
import hi from './locales/hi.json';
import uk from './locales/uk.json';

export type StringKey = keyof typeof en;
type Dict = Partial<Record<StringKey, string>>;

/** Supported UI languages with their own names, in menu order. */
export const LANGUAGES = [
  ['en', 'English'], ['zh', '简体中文'], ['zh-Hant', '繁體中文'], ['ja', '日本語'], ['ko', '한국어'], ['es', 'Español'], ['fr', 'Français'],
  ['de', 'Deutsch'], ['it', 'Italiano'], ['pt-BR', 'Português (Brasil)'], ['ru', 'Русский'], ['tr', 'Türkçe'], ['pl', 'Polski'],
  ['nl', 'Nederlands'], ['id', 'Bahasa Indonesia'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'], ['ar', 'العربية'], ['hi', 'हिन्दी'], ['uk', 'Українська'],
] as const;

export type Lang = (typeof LANGUAGES)[number][0];
export type LangSetting = Lang | 'system';

const DICTS: Record<Lang, Dict> = {
  en, zh, 'zh-Hant': zhHant, ja, ko, es, fr, de, it, 'pt-BR': ptBR, ru, tr, pl, nl, id, vi, th, ar, hi, uk,
};

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && v in DICTS;
}

export function languageName(lang: Lang): string {
  return LANGUAGES.find(([c]) => c === lang)?.[1] ?? lang;
}

/**
 * Picks the UI language from the system's preferred languages (BCP 47 tags, most preferred first).
 * Traditional Chinese is matched by script or region; anything unsupported falls back to English.
 */
export function matchSystemLanguage(preferred: readonly string[]): Lang {
  for (const tag of preferred) {
    const lower = tag.toLowerCase();
    const [base] = lower.split(/[-_]/);
    if (base === 'zh') {
      if (/hant|-tw|-hk|-mo/.test(lower)) return 'zh-Hant';
      return 'zh';
    }
    if (base === 'pt') return 'pt-BR';
    if (base === 'nb' || base === 'no') continue;
    if (base === 'in') return 'id';
    if (isLang(base)) return base;
  }
  return 'en';
}

export type Translate = (key: StringKey, params?: Record<string, string | number>) => string;

/** A translator for one language; missing strings fall back to English. */
export function translator(lang: Lang): Translate {
  const dict = DICTS[lang];
  return (key, params) => {
    let s = dict[key] ?? en[key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}
