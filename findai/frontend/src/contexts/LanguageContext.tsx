import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { dictionaries, en, type Lang, type TKey } from '../i18n/translations';

/**
 * English ⇄ Urdu language state for the citizen portal.
 *
 * The provider only owns the preference; it deliberately does NOT touch
 * `<html lang/dir>` itself. That is done by `useHtmlLanguage()`, which the
 * public header calls — so the RTL switch follows the citizen pages and the
 * staff/ops tool keeps rendering LTR even if Urdu was chosen earlier on the
 * same browser.
 */

const STORAGE_KEY = 'findai.lang';

export interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  isUrdu: boolean;
  /** Base direction that matches the active language. */
  dir: 'rtl' | 'ltr';
  /** Direction of the *other* language — used for bilingual helper lines. */
  altDir: 'rtl' | 'ltr';
  /** Translate a key, filling `{token}` placeholders from `params`. */
  t: (key: TKey, params?: Record<string, string | number>) => string;
  /** Localised date/time; always Latin digits so IDs and timestamps stay readable. */
  fmtDate: (value: string | number | Date | null | undefined) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function detectInitial(): Lang {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ur') return saved;
  } catch {
    /* private-mode storage — fall through to the browser language */
  }
  return window.navigator.language?.toLowerCase().startsWith('ur') ? 'ur' : 'en';
}

/** `{token}` interpolation without regex escaping worries. */
function interpolate(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  let out = text;
  for (const [k, v] of Object.entries(params)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectInitial);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* preference simply will not persist */
    }
  }, []);

  const value = useMemo<LanguageContextValue>(() => {
    const dict = dictionaries[lang];
    return {
      lang,
      setLang,
      isUrdu: lang === 'ur',
      dir: lang === 'ur' ? 'rtl' : 'ltr',
      altDir: lang === 'ur' ? 'ltr' : 'rtl',
      t: (key, params) => {
        const raw = dict[key] ?? en[key] ?? String(key);
        return interpolate(raw, params);
      },
      fmtDate: (v) => {
        if (v === null || v === undefined || v === '') return '—';
        const d = new Date(v);
        if (Number.isNaN(d.getTime())) return '—';
        // `-u-nu-latn` keeps Western digits inside the Urdu locale; older
        // engines reject the extension, so fall back to a plain locale.
        const locales = lang === 'ur' ? ['ur-PK-u-nu-latn', 'ur-PK', 'en-GB'] : ['en-GB'];
        for (const loc of locales) {
          try {
            return d.toLocaleString(loc);
          } catch {
            /* try the next one */
          }
        }
        return d.toLocaleString();
      },
    };
  }, [lang, setLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside <LanguageProvider>');
  return ctx;
}

/**
 * Mirrors the active language onto `<html>` (lang + dir) for as long as the
 * calling component is mounted, then restores the LTR English default.
 * Call from a citizen-page surface only (PublicHeader).
 */
export function useHtmlLanguage() {
  const { lang, dir } = useLanguage();
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = dir;
    return () => {
      root.lang = 'en';
      root.dir = 'ltr';
    };
  }, [lang, dir]);
}
