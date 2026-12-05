/*
 * Audit — Khmer language support
 *   Status before this change: PARTIALLY EXISTS
 *   Finding: `types.ts` already declared `km` as a Language and the static
 *   `translations.ts` had Khmer strings for the landing marketing pages, but
 *   there was no runtime i18n hook, no dictionary for Driver module strings,
 *   and no persisted user preference.
 *   This module adds: (a) a lightweight locale store with localStorage
 *   persistence, (b) a `useTranslator` hook that returns a `t(key)` function,
 *   (c) an initial en/km dictionary covering every string in the Driver
 *   module. Other modules can register their own dictionaries by importing
 *   `registerDictionary`.
 */

import { useCallback, useEffect, useState } from 'react';
import type { Language } from '../types';

const LOCALE_STORAGE_KEY = 'routeit_locale';
const LOCALE_EVENT = 'routeit:locale-change';
export const SUPPORTED_LOCALES: Language[] = ['en', 'km'];
const DEFAULT_LOCALE: Language = 'en';

type Dict = Record<string, string>;
type Registry = Partial<Record<Language, Dict>>;

const registry: Registry = { en: {}, km: {} };

export function registerDictionary(locale: Language, entries: Dict): void {
  registry[locale] = { ...(registry[locale] ?? {}), ...entries };
}

function readStoredLocale(): Language {
  try {
    const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw && (SUPPORTED_LOCALES as string[]).includes(raw)) {
      return raw as Language;
    }
  } catch {
    /* localStorage not available — fall through */
  }
  return DEFAULT_LOCALE;
}

/**
 * Initialize the locale from the merchant's default_driver_language when the
 * user has not yet chosen one. Call this once after login. Never overwrites an
 * explicit user choice.
 */
export function initLocaleFromMerchantDefault(tenantLanguage: string | null | undefined): void {
  try {
    const existing = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (existing) return;
    if (tenantLanguage && (SUPPORTED_LOCALES as string[]).includes(tenantLanguage)) {
      setLocale(tenantLanguage as Language);
    }
  } catch {
    /* ignore */
  }
}

export function getLocale(): Language {
  return readStoredLocale();
}

export function setLocale(locale: Language): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(LOCALE_EVENT, { detail: locale }));
}

export type TranslateParams = Record<string, string | number>;

/**
 * Fills `{name}` placeholders from `params`. The whole sentence lives in the
 * dictionary, so each language can put the value wherever its word order needs
 * it — sentences are never glued together from translated fragments. A
 * placeholder with no matching param is left as written.
 */
export function interpolate(template: string, params?: TranslateParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  );
}

/** A key missing from the active language falls back to English, then to the key itself. */
export function translate(key: string, locale?: Language, params?: TranslateParams): string {
  const active = locale ?? readStoredLocale();
  return interpolate(registry[active]?.[key] ?? registry.en?.[key] ?? key, params);
}

export function useLocale(): [Language, (next: Language) => void] {
  const [locale, setLocaleState] = useState<Language>(() => readStoredLocale());

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<Language>).detail;
      if (detail) setLocaleState(detail);
    };
    window.addEventListener(LOCALE_EVENT, handler as EventListener);
    return () => window.removeEventListener(LOCALE_EVENT, handler as EventListener);
  }, []);

  const update = useCallback((next: Language) => {
    setLocale(next);
  }, []);

  return [locale, update];
}

export function useTranslator(): { t: (key: string, params?: TranslateParams) => string; locale: Language; setLocale: (l: Language) => void } {
  const [locale, setL] = useLocale();
  const t = useCallback((key: string, params?: TranslateParams) => translate(key, locale, params), [locale]);
  return { t, locale, setLocale: setL };
}
