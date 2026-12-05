/**
 * Whole-page translation with Google's website translate widget.
 *
 * The page always renders its English source and Google translates it, so a
 * translated page is consistent end to end.
 *
 * Nothing loads for English visitors: the Google script is fetched the first
 * time a non-English language is actually needed.
 *
 * Scope (see siteTranslateScope.ts): the choice made in the header menu is
 * saved and applies to public pages only; every signed-in surface is left
 * alone (the driver portal has its own hand-written Khmer, services/i18n).
 */
import { installTranslateGuard } from './siteTranslateGuard';
import {
  googtransClearCookies,
  googtransValue,
  parseSavedSiteLanguage,
  resolveSiteLanguage,
} from './siteTranslateScope';
import {
  SITE_LANGUAGE_CODES,
  SITE_SOURCE_LANGUAGE,
  isRtlLanguage,
  isSiteLanguage,
  type SiteLanguageCode,
} from './siteTranslateLanguages';
import { SITE_TRANSLATE_ATTRIBUTE } from './siteTranslateState';

const STORAGE_KEY = 'routeit_site_language';
const CHANGE_EVENT = 'routeit:site-language-change';
/** Fired when translation switches on or off, so credits and selectors can follow. */
export const SITE_TRANSLATE_STATE_EVENT = 'routeit:site-translate-state';
/** Fired once the original English text is back, so the sentence-case pass can tidy late content. */
export const SITE_TRANSLATE_RESTORED_EVENT = 'routeit:site-translate-restored';
/** Fired when Google could not be reached, so the menu can say so. */
export const SITE_TRANSLATE_FAILED_EVENT = 'routeit:site-translate-failed';

const SCRIPT_URL = 'https://translate.google.com/translate_a/element.js';
const INIT_CALLBACK = '__routeitGoogleTranslateInit';
const HOST_ID = 'routeit-google-translate';

// Text that must reach the reader exactly as written: user-entered values the
// app already marks for the sentence-case pass, and code-like elements.
//
// Long-form writing (legal pages, Help Center articles) is also kept out of
// the sentence-case pass, because it is prose, not a label, but it must still
// be translated: it opts back in with data-translate="yes".
const DO_NOT_TRANSLATE_SELECTOR =
  '[data-no-sentence-case="true"]:not([data-translate="yes"]), code, pre, kbd, samp, [data-notranslate]';

interface GoogleTranslateGlobal {
  translate?: {
    TranslateElement?: new (options: Record<string, unknown>, elementId: string) => unknown;
  };
}

let applied: SiteLanguageCode = SITE_SOURCE_LANGUAGE;
let widgetPromise: Promise<HTMLSelectElement> | null = null;
let markObserver: MutationObserver | null = null;
let retranslateTimers: number[] = [];

const emit = (name: string) => window.dispatchEvent(new CustomEvent(name));

/* ------------------------------------------------------------------ */
/* The saved choice (public pages)                                      */
/* ------------------------------------------------------------------ */

export const getSiteLanguage = (): SiteLanguageCode => {
  try {
    return parseSavedSiteLanguage(localStorage.getItem(STORAGE_KEY));
  } catch {
    return SITE_SOURCE_LANGUAGE;
  }
};

export const subscribeSiteLanguage = (listener: () => void): (() => void) => {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener(SITE_TRANSLATE_STATE_EVENT, listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener(SITE_TRANSLATE_STATE_EVENT, listener);
  };
};

/** True while the page on screen is (or is about to be) translated. */
export const isSiteTranslating = (): boolean => document.documentElement.hasAttribute(SITE_TRANSLATE_ATTRIBUTE);

/** Saves the visitor's choice and translates the page they are on, if the scope allows it. */
export const setSiteLanguage = (code: string): void => {
  if (!isSiteLanguage(code)) return;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* storage unavailable: the choice still applies to this visit */
  }
  emit(CHANGE_EVENT);
  applySiteLanguage();
};

/* ------------------------------------------------------------------ */
/* Do-not-translate marks                                               */
/* ------------------------------------------------------------------ */

const markElement = (element: Element) => {
  if (element.getAttribute('translate') !== 'no') element.setAttribute('translate', 'no');
  element.classList.add('notranslate');
};

const markDoNotTranslate = (root: Element | Document) => {
  if (root instanceof Element && root.matches(DO_NOT_TRANSLATE_SELECTOR)) markElement(root);
  root.querySelectorAll(DO_NOT_TRANSLATE_SELECTOR).forEach(markElement);
};

// Every element the app marks with data-no-sentence-case (names, addresses,
// order numbers, codes...) is also kept out of translation, so hundreds of
// components need no edit. React rewrites `class`, but never `translate`, so
// the attribute is what actually protects the text.
const startMarkingObserver = () => {
  if (markObserver) return;
  markDoNotTranslate(document);
  markObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'attributes') {
        if (mutation.target instanceof Element) markDoNotTranslate(mutation.target);
        continue;
      }
      mutation.addedNodes.forEach((node) => {
        if (node instanceof Element) markDoNotTranslate(node);
      });
    }
  });
  markObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-no-sentence-case'],
  });
};

/* ------------------------------------------------------------------ */
/* The Google widget                                                    */
/* ------------------------------------------------------------------ */

const clearCookie = () => {
  googtransClearCookies(window.location.hostname).forEach((cookie) => {
    document.cookie = cookie;
  });
};

const writeCookie = (target: SiteLanguageCode) => {
  document.cookie = `googtrans=${googtransValue(target)}; path=/`;
};

const findCombo = (): HTMLSelectElement | null =>
  document.querySelector<HTMLSelectElement>(`#${HOST_ID} select.goog-te-combo`);

const loadWidget = (): Promise<HTMLSelectElement> => {
  if (widgetPromise) return widgetPromise;
  widgetPromise = new Promise<HTMLSelectElement>((resolve, reject) => {
    let host = document.getElementById(HOST_ID);
    if (!host) {
      host = document.createElement('div');
      host.id = HOST_ID;
      host.className = 'notranslate';
      host.setAttribute('translate', 'no');
      host.setAttribute('aria-hidden', 'true');
      document.body.appendChild(host);
    }

    const fail = (reason: string) => {
      widgetPromise = null;
      reject(new Error(reason));
    };

    (window as unknown as Record<string, unknown>)[INIT_CALLBACK] = () => {
      const google = (window as unknown as { google?: GoogleTranslateGlobal }).google;
      const TranslateElement = google?.translate?.TranslateElement;
      if (!TranslateElement) {
        fail('Google translate widget missing');
        return;
      }
      // autoDisplay off: no banner on load. The page is driven by the hidden
      // language <select> the widget draws, not by Google's own UI.
      new TranslateElement(
        { pageLanguage: SITE_SOURCE_LANGUAGE, includedLanguages: SITE_LANGUAGE_CODES.join(','), autoDisplay: false },
        HOST_ID,
      );
      // The <select> appears a moment after the constructor returns, and its
      // language options a moment after that. A choice sent before the options
      // exist is silently dropped, so wait for them.
      let tries = 0;
      const poll = window.setInterval(() => {
        const combo = findCombo();
        if (combo && combo.options.length > 1) {
          window.clearInterval(poll);
          resolve(combo);
        } else if (++tries > 80) {
          window.clearInterval(poll);
          fail('Google translate widget did not render');
        }
      }, 100);
    };

    const script = document.createElement('script');
    script.src = `${SCRIPT_URL}?cb=${INIT_CALLBACK}`;
    script.async = true;
    script.onerror = () => {
      script.remove();
      fail('Google translate script blocked or offline');
    };
    document.head.appendChild(script);
  });
  return widgetPromise;
};

const chooseInCombo = (combo: HTMLSelectElement, code: string) => {
  combo.value = code;
  combo.dispatchEvent(new Event('change'));
};

/** Arabic reads right to left: mirror the page while it is shown, and undo it after. */
const setPageDirection = (target: SiteLanguageCode) => {
  const root = document.documentElement;
  if (isRtlLanguage(target)) root.setAttribute('dir', 'rtl');
  else root.removeAttribute('dir');
};

const clearRetranslation = () => {
  retranslateTimers.forEach((timer) => window.clearTimeout(timer));
  retranslateTimers = [];
};

/**
 * Content React renders after a navigation is new to Google. The widget watches
 * the page itself, but it can lag behind a lazy-loaded route, so the choice is
 * sent again a few times while the new view settles. (Not on every DOM change:
 * Google's own rewrites would feed that and loop.)
 */
const scheduleRetranslation = () => {
  clearRetranslation();
  [600, 2000, 4500].forEach((delay) => {
    retranslateTimers.push(
      window.setTimeout(() => {
        const combo = findCombo();
        if (combo && applied !== SITE_SOURCE_LANGUAGE) chooseInCombo(combo, applied);
      }, delay),
    );
  });
};

const finishRestore = () => {
  // Google writes its cookie again as it restores the page; drop that too.
  clearCookie();
  document.documentElement.removeAttribute(SITE_TRANSLATE_ATTRIBUTE);
  setPageDirection(SITE_SOURCE_LANGUAGE);
  emit(SITE_TRANSLATE_STATE_EVENT);
  emit(SITE_TRANSLATE_RESTORED_EVENT);
};

const restoreEnglish = () => {
  clearRetranslation();
  clearCookie();
  const combo = findCombo();
  if (!combo) {
    finishRestore();
    return;
  }
  chooseInCombo(combo, SITE_SOURCE_LANGUAGE);
  // Google drops its translated-* class once the originals are back. If it has
  // not, the page is stuck translated: a reload is the one sure way out.
  window.setTimeout(() => {
    if (applied !== SITE_SOURCE_LANGUAGE) return;
    const root = document.documentElement;
    if (root.classList.contains('translated-ltr') || root.classList.contains('translated-rtl')) {
      window.location.reload();
      return;
    }
    finishRestore();
  }, 1500);
};

const translateTo = (target: SiteLanguageCode) => {
  installTranslateGuard();
  startMarkingObserver();
  writeCookie(target);
  document.documentElement.setAttribute(SITE_TRANSLATE_ATTRIBUTE, target);
  setPageDirection(target);
  emit(SITE_TRANSLATE_STATE_EVENT);
  loadWidget()
    .then((combo) => {
      if (applied !== target) return; // the choice changed while the script loaded
      chooseInCombo(combo, target);
    })
    .catch((error: Error) => {
      console.warn(`[siteTranslate] ${error.message}`);
      if (applied !== target) return;
      // No translation happened: show the English page as it is, and put the
      // menu back on English so it never names a language the page is not in.
      applied = SITE_SOURCE_LANGUAGE;
      clearCookie();
      if (getSiteLanguage() === target) {
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* storage unavailable */
        }
        emit(CHANGE_EVENT);
      }
      finishRestore();
      emit(SITE_TRANSLATE_FAILED_EVENT);
    });
};

/* ------------------------------------------------------------------ */
/* Applying the right language for the page on screen                   */
/* ------------------------------------------------------------------ */

/**
 * Brings the page in line with the language its scope calls for. Safe to call
 * as often as needed: it does nothing when the page is already right.
 * `navigated` re-sends the language so the newly rendered route is translated.
 */
export const applySiteLanguage = (
  pathname: string = window.location.pathname,
  options: { navigated?: boolean } = {},
): void => {
  const target = resolveSiteLanguage(pathname, getSiteLanguage());

  if (target === applied) {
    if (options.navigated && target !== SITE_SOURCE_LANGUAGE) scheduleRetranslation();
    return;
  }

  const previous = applied;
  applied = target;
  if (target === SITE_SOURCE_LANGUAGE) {
    // Nothing was ever translated this visit: nothing to undo.
    if (previous !== SITE_SOURCE_LANGUAGE) restoreEnglish();
    return;
  }
  translateTo(target);
  if (options.navigated) scheduleRetranslation();
};
