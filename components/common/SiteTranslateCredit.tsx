import React from 'react';
import { useSiteLanguage } from '../../utils/useSiteLanguage';

/**
 * The short "Translated by Google" credit shown while a translation is on.
 * Marked do-not-translate so it never turns into a translation of itself.
 */
const SiteTranslateCredit: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { translating } = useSiteLanguage();
  if (!translating) return null;
  return (
    <span translate="no" className={`notranslate ${className}`} data-no-sentence-case="true">
      Translated by Google
    </span>
  );
};

export default SiteTranslateCredit;
