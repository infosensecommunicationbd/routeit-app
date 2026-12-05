import React, { useEffect, useRef, useState } from 'react';
import { SITE_LANGUAGES } from '../../services/siteTranslateLanguages';
import { SITE_TRANSLATE_FAILED_EVENT } from '../../services/siteTranslate';
import { useSiteLanguage } from '../../utils/useSiteLanguage';

/**
 * The site language menu: a globe button that names the current language and
 * opens the list of offered languages, each written in itself. Choosing one
 * saves it and translates the public pages (services/siteTranslate.ts).
 *
 * The whole control is marked do-not-translate, so the language names stay
 * readable whatever the page is translated into.
 */
const SiteLanguageMenu: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { language, setLanguage } = useSiteLanguage();
  const [open, setOpen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = SITE_LANGUAGES.find((option) => option.code === language) ?? SITE_LANGUAGES[0];

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Google could not be reached: say so briefly instead of failing silently.
  useEffect(() => {
    let timer: number | undefined;
    const onFailed = () => {
      setUnavailable(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setUnavailable(false), 6000);
    };
    window.addEventListener(SITE_TRANSLATE_FAILED_EVENT, onFailed);
    return () => {
      window.removeEventListener(SITE_TRANSLATE_FAILED_EVENT, onFailed);
      window.clearTimeout(timer);
    };
  }, []);

  const choose = (code: string) => {
    setOpen(false);
    setUnavailable(false);
    if (code !== language) setLanguage(code);
  };

  return (
    <div ref={rootRef} translate="no" data-no-sentence-case="true" className={`notranslate relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Language: ${current.name}`}
        title="Language"
        // Quiet at rest so it does not compete with the page's own actions;
        // the full dark pill comes back on hover, keyboard focus, and while
        // the list is open.
        className={`flex h-10 items-center gap-2 rounded-[15px] px-3 text-sm font-semibold transition-colors hover:bg-slate-900 hover:text-white hover:shadow-sm focus:outline-none focus-visible:bg-slate-900 focus-visible:text-white focus-visible:ring-2 focus-visible:ring-[#2548AB] focus-visible:ring-offset-2 ${
          open ? 'bg-slate-900 text-white shadow-sm' : 'bg-transparent text-slate-400'
        }`}
      >
        <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h18M12 3c2.5 2.6 3.75 5.6 3.75 9S14.5 18.4 12 21c-2.5-2.6-3.75-5.6-3.75-9S9.5 5.6 12 3z" />
        </svg>
        <span className="hidden sm:inline">{current.native}</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Language"
          className="absolute end-0 top-full z-[110] mt-2 w-48 overflow-hidden rounded-[15px] bg-slate-900 py-1.5 shadow-[0_24px_48px_rgba(15,23,42,0.28)] ring-1 ring-white/10 duration-200 animate-in fade-in slide-in-from-top-2"
        >
          {SITE_LANGUAGES.map((option) => {
            const active = option.code === current.code;
            return (
              <button
                key={option.code}
                type="button"
                role="option"
                aria-selected={active}
                lang={option.code}
                onClick={() => choose(option.code)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-start text-[15px] transition-colors hover:bg-white/10 ${
                  active ? 'font-semibold text-white' : 'font-medium text-slate-300 hover:text-white'
                }`}
              >
                <span>{option.native}</span>
                {active && (
                  <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}

      {unavailable && !open && (
        <p
          role="status"
          className="absolute end-0 top-full z-[110] mt-2 w-60 rounded-[15px] bg-slate-900 px-4 py-3 text-xs font-medium leading-relaxed text-slate-200 shadow-[0_24px_48px_rgba(15,23,42,0.28)]"
        >
          Translation is not available right now. Please try again in a moment.
        </p>
      )}
    </div>
  );
};

export default SiteLanguageMenu;
