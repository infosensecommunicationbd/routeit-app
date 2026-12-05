import React from 'react';
import SpinnerIcon from './SpinnerIcon';

/**
 * Full-screen centered loader for whole-page fetches (e.g. a detail/edit
 * route resolving its record). The full-screen sibling of InlineLoader
 * (compact, in-section) and SplashLoader (app-shell boot) — lighter than
 * SplashLoader, just one spinner glyph plus an optional message.
 */
const PageLoader: React.FC<{ message?: string; className?: string }> = ({
  message = 'Loading…',
  className = '',
}) => (
  <div
    className={`dashboard-page min-h-screen flex items-center justify-center ${className}`}
    role="status"
    aria-live="polite"
  >
    <div className="text-center">
      <SpinnerIcon className="w-8 h-8 text-[#2548AB] mx-auto" />
      <p className="text-[12px] text-gray-500 mt-3">{message}</p>
    </div>
  </div>
);

export default PageLoader;
