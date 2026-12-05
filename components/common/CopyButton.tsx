import React, { useState } from 'react';

interface CopyButtonProps {
  /** Exact text written to the clipboard. */
  value: string;
  /** Accessible label / tooltip describing what gets copied (sentence case). */
  label: string;
  className?: string;
}

/**
 * Small icon button that copies `value` to the clipboard and flips to a check
 * for ~1.5s. Uses the async Clipboard API with a hidden-textarea + execCommand
 * fallback so it still works in insecure contexts / when the permission is
 * denied — the same resilience TrackingHeader uses for its link copy. Stops
 * event propagation so it never triggers an enclosing clickable row.
 */
const CopyButton: React.FC<CopyButtonProps> = ({ value, label, className = '' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const flash = () => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); };
    try {
      await navigator.clipboard?.writeText(value);
      flash();
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); flash(); } catch { /* swallow */ }
      document.body.removeChild(ta);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? 'Copied' : label}
      title={copied ? 'Copied' : label}
      className={`shrink-0 p-0.5 rounded text-gray-400 hover:text-[#2548AB] hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${className}`}
    >
      {copied ? (
        <svg className="w-3 h-3 text-emerald-500" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      )}
    </button>
  );
};

export default CopyButton;
