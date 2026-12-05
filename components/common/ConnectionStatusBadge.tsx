import React from 'react';

/**
 * Shared connection-status pill for the Settings connect cards. When
 * `connected` it renders an emerald "Connected" chip with a filled dot;
 * otherwise the brand-blue "Connect" call to action. Extracted so the
 * third-party integration grid, the MCP card, and the WhatsApp/Telegram
 * messaging destinations all render the exact same badge (classes kept
 * identical to the inline versions this replaced).
 */
const ConnectionStatusBadge: React.FC<{ connected: boolean }> = ({ connected }) =>
  connected ? (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 shrink-0">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
      Connected
    </span>
  ) : (
    <span className="text-[11px] font-medium text-[#2548AB] shrink-0">Connect</span>
  );

export default ConnectionStatusBadge;
