import React, { useState } from 'react';

interface TemporaryPasswordPanelProps {
  /** The freshly issued temporary password. Rendered exactly once — the
   *  API never returns it again after this response. */
  password: string;
  /** ISO timestamp the temporary password stops working (issued + 72h).
   *  When present the panel names the moment alongside the window. */
  expiresAt?: string | null;
  /** Optional continue/dismiss action rendered in the footer. */
  onDone?: () => void;
  doneLabel?: string;
}

/**
 * Show-once reveal for a merchant-issued temporary password, shared by the
 * Add Driver modal (at creation) and the driver edit page's Reset password
 * card (at re-issue). The merchant copies the password from here and hands
 * it to the driver in person — that handover is what activates the
 * account, so the panel makes the one-time nature impossible to miss.
 */
const TemporaryPasswordPanel: React.FC<TemporaryPasswordPanelProps> = ({
  password,
  expiresAt = null,
  onDone,
  doneLabel = 'Done',
}) => {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      // Clipboard can be unavailable (permissions, insecure context) — the
      // password stays selectable in the block so it can be copied by hand.
      setCopyFailed(true);
    }
  };

  const expiryText = expiresAt
    ? `Expires in 72 hours (${new Date(expiresAt).toLocaleString()}).`
    : 'Expires in 72 hours.';

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3" data-testid="temporary-password-panel">
      <p className="text-[11px] font-semibold text-amber-900">Temporary password</p>
      <div className="mt-2 flex items-stretch gap-2">
        <code className="flex-1 select-all rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-[15px] font-semibold tracking-wider text-gray-900">
          {password}
        </code>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-2 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-100"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="mt-2 text-[11px] text-amber-800">
        {expiryText} This won&apos;t be shown again — give it to the driver now.
      </p>
      {copyFailed && (
        <p className="mt-1 text-[11px] font-medium text-amber-900">Copy didn&apos;t work — select the password above and copy it manually.</p>
      )}
      {onDone && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={onDone}
            className="rounded-lg bg-amber-600 px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-amber-700"
          >
            {doneLabel}
          </button>
        </div>
      )}
    </div>
  );
};

export default TemporaryPasswordPanel;
