import { useCallback, useSyncExternalStore } from 'react';
import { getSiteLanguage, isSiteTranslating, setSiteLanguage, subscribeSiteLanguage } from '../services/siteTranslate';

/**
 * The saved site language, a setter, and whether the page is being translated
 * right now. Selectors and the "Translated by Google" credit stay in step
 * through the service's change events.
 */
export const useSiteLanguage = () => {
  const language = useSyncExternalStore(subscribeSiteLanguage, getSiteLanguage, () => 'en' as const);
  const translating = useSyncExternalStore(subscribeSiteLanguage, isSiteTranslating, () => false);
  const setLanguage = useCallback((code: string) => setSiteLanguage(code), []);
  return { language, translating, setLanguage };
};
