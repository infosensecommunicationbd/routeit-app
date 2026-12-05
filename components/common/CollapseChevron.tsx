import React from 'react';

/**
 * Disclosure caret for the Settings connect cards — a chevron that rotates
 * 180° when its section is `open`. Extracted from the three copy-pasted inline
 * versions (integration grid, MCP card, messaging destinations); classes kept
 * identical so the visual is unchanged.
 */
const CollapseChevron: React.FC<{ open: boolean }> = ({ open }) => (
  <svg
    className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
  </svg>
);

export default CollapseChevron;
