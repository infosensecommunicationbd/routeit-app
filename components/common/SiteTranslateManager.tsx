import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { applySiteLanguage } from '../../services/siteTranslate';

/**
 * Re-applies the right page language at start-up and after every navigation,
 * so a saved choice survives a reload, freshly rendered public pages are
 * translated too, and the translation is switched off again on the way into a
 * signed-in area. Renders nothing; for English visitors `applySiteLanguage`
 * does nothing and the Google script is never fetched.
 */
const SiteTranslateManager = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    applySiteLanguage(pathname, { navigated: true });
  }, [pathname]);

  return null;
};

export default SiteTranslateManager;
