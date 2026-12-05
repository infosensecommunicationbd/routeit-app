import React, { useEffect, useState } from 'react';

interface CountryFlagProps {
  /** ISO 3166-1 alpha-2 code, e.g. "BD", "US". Case-insensitive. */
  iso2?: string | null;
  /** Optional emoji flag from the data, used as a fallback if the image fails. */
  emoji?: string | null;
  /** Rendered width in px (height is derived at a 4:3 ratio). */
  size?: number;
  className?: string;
}

/**
 * Renders a country flag as a real image (flagcdn SVG, keyed by ISO2) so it
 * shows a proper flag on every platform — Windows desktop browsers don't render
 * flag emoji, so the old `emoji || '🌐'` approach fell back to a globe there.
 * If the image can't load we fall back to the emoji, then a neutral globe.
 */
const CountryFlag: React.FC<CountryFlagProps> = ({ iso2, emoji, size = 18, className }) => {
  const code = (iso2 || '').trim().toLowerCase();
  const [failed, setFailed] = useState(false);

  // Reset the error state when the country changes so a previously-failed
  // image doesn't stick the trigger on the globe fallback.
  useEffect(() => { setFailed(false); }, [code]);

  if (code && !failed) {
    const height = Math.round(size * 0.75);
    return (
      <img
        src={`https://flagcdn.com/${code}.svg`}
        alt=""
        aria-hidden
        loading="lazy"
        onError={() => setFailed(true)}
        style={{ width: size, height, objectFit: 'cover' }}
        className={`inline-block shrink-0 rounded-[2px] ${className ?? ''}`}
      />
    );
  }

  return (
    <span aria-hidden className={`inline-block shrink-0 leading-none ${className ?? ''}`} style={{ fontSize: size - 2 }}>
      {emoji || '🌐'}
    </span>
  );
};

export default CountryFlag;
