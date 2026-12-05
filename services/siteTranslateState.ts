/**
 * Is the page currently translated (or about to be) by Google?
 *
 * Kept apart from the service so the sentence-case pass in App.tsx can ask
 * without pulling the whole translator into the first bundle. Google puts
 * `translated-ltr` / `translated-rtl` on <html> once it has translated; the
 * service sets `data-site-translate` the moment a translation is requested, so
 * there is no gap in which the pass could re-case half-translated text.
 */
export const SITE_TRANSLATE_ATTRIBUTE = 'data-site-translate';

export const isGoogleTranslationActive = (): boolean => {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  return (
    root.hasAttribute(SITE_TRANSLATE_ATTRIBUTE) ||
    root.classList.contains('translated-ltr') ||
    root.classList.contains('translated-rtl')
  );
};
