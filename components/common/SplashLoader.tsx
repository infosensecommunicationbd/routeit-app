import React from 'react';

/**
 * Full-screen splash loader matching the index.html preloader spinner.
 * Uses the RouteIt brand blue (#2548AB) multi-layer spinner.
 */
const SplashLoader: React.FC = () => (
  <div className="min-h-screen mesh-gradient flex items-center justify-center">
    <span className="routeit-splash-spinner" aria-hidden="true" />
    <style>{`
      .routeit-splash-spinner {
        width: 64px;
        height: 64px;
        position: relative;
        display: inline-block;
        border-radius: 9999px;
        border: 5px solid rgba(37, 72, 171, 0.18);
        border-top-color: #2548AB;
        border-right-color: #1a3278;
        box-shadow: 0 0 0 1px rgba(37, 72, 171, 0.08);
        animation: routeit-spin 0.72s linear infinite;
      }
      .routeit-splash-spinner::before,
      .routeit-splash-spinner::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
      }
      .routeit-splash-spinner::before {
        inset: 9px;
        border: 4px solid rgba(26, 50, 120, 0.2);
        border-bottom-color: #1a3278;
        border-left-color: #2548AB;
        animation: routeit-spin-reverse 1.1s linear infinite;
      }
      .routeit-splash-spinner::after {
        width: 8px;
        height: 8px;
        inset: auto;
        left: 50%;
        top: 50%;
        margin-left: -4px;
        margin-top: -4px;
        border: none;
        background: #2548AB;
        transform-origin: 0 -24px;
        animation: routeit-orbit 0.95s linear infinite;
      }
      @media (prefers-reduced-motion: reduce) {
        .routeit-splash-spinner,
        .routeit-splash-spinner::before,
        .routeit-splash-spinner::after {
          animation-duration: 2.4s;
        }
      }
    `}</style>
  </div>
);

export default SplashLoader;
