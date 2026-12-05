import './styles/app.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const PRELOADER_TIMEOUT_MS = 2500;
const PRELOADER_POLL_MS = 50;
const PRELOADER_REMOVE_DELAY_MS = 450;

let hasRevealedApp = false;

const hasTailwindUtilities = (): boolean => {
  const body = document.body;
  if (!body) return false;

  const probe = document.createElement('div');
  probe.className = 'rounded-lg p-2';
  probe.style.position = 'absolute';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  body.appendChild(probe);

  const styles = window.getComputedStyle(probe);
  const radius = parseFloat(styles.borderTopLeftRadius || '0');
  const padding = parseFloat(styles.paddingTop || '0');

  probe.remove();
  return radius >= 7.5 && padding >= 7.5;
};

const revealApp = () => {
  if (hasRevealedApp) return;
  hasRevealedApp = true;

  document.body.classList.add('app-ready');
  const preloader = document.getElementById('app-preloader');
  if (preloader) {
    window.setTimeout(() => preloader.remove(), PRELOADER_REMOVE_DELAY_MS);
  }
};

const waitForVisualReadiness = () => {
  if (hasRevealedApp) return;

  const startedAt = performance.now();
  const poll = () => {
    if (hasRevealedApp) return;
    const timedOut = performance.now() - startedAt >= PRELOADER_TIMEOUT_MS;
    if (timedOut || hasTailwindUtilities()) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(revealApp);
      });
      return;
    }
    window.setTimeout(poll, PRELOADER_POLL_MS);
  };
  poll();
};

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if (document.readyState === 'complete') {
  waitForVisualReadiness();
} else {
  window.addEventListener('load', waitForVisualReadiness, { once: true });
  window.setTimeout(waitForVisualReadiness, PRELOADER_TIMEOUT_MS + 600);
}
