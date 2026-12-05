/**
 * The languages the website translator can offer, in one place. Adding a
 * language later is one line here: the header menu, the widget's allowed list
 * and the saved-choice check all read these constants.
 *
 * `code` is the Google Translate language code, `name` the English name (for
 * screen readers) and `native` the language written in itself, which is what
 * the menu shows. `rtl` marks a language read right to left.
 */
export const SITE_LANGUAGES = [
  { code: 'en', name: 'English', native: 'English', rtl: false },
  { code: 'es', name: 'Spanish', native: 'Español', rtl: false },
  { code: 'fr', name: 'French', native: 'Français', rtl: false },
  { code: 'zh-CN', name: 'Chinese (Simplified)', native: '中文 (简体)', rtl: false },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', rtl: false },
  { code: 'ar', name: 'Arabic', native: 'العربية', rtl: true },
] as const;

/** A language a visitor can pick in the header menu. */
export type SiteLanguageCode = (typeof SITE_LANGUAGES)[number]['code'];

/** The language every page is written in; choosing it switches translation off. */
export const SITE_SOURCE_LANGUAGE = 'en' satisfies SiteLanguageCode;

export const isSiteLanguage = (value: unknown): value is SiteLanguageCode =>
  typeof value === 'string' && SITE_LANGUAGES.some((language) => language.code === value);

export const isRtlLanguage = (code: string): boolean =>
  SITE_LANGUAGES.some((language) => language.code === code && language.rtl);

/** Codes Google is allowed to translate into (and back to, for the restore). */
export const SITE_LANGUAGE_CODES: string[] = SITE_LANGUAGES.map((language) => language.code);
