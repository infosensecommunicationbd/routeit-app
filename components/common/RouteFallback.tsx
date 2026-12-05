import React from 'react';
import SplashLoader from './SplashLoader';

interface RouteFallbackProps {
  /**
   * True while a whole area (landing, dashboard shell, admin console…) is
   * loading, so there is no layout on screen yet and the splash fills the
   * viewport. False while a page loads inside a shell that is already
   * showing: only the content area gets a small spinner, so the sidebar and
   * header never move.
   */
  fullScreen?: boolean;
}

/**
 * The one calm "loading" state shared by every lazily loaded route area.
 */
export const RouteFallback: React.FC<RouteFallbackProps> = ({ fullScreen = false }) => {
  if (fullScreen) return <SplashLoader />;
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-label="Loading">
      <span
        className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#2548AB]"
        aria-hidden="true"
      />
    </div>
  );
};

export default RouteFallback;
