import React, { useEffect, useState } from 'react';

interface CopyInviteLinkButtonProps {
  url: string;
}

/**
 * Hands the merchant the invitation link directly.
 *
 * Email is the weakest link in the invite flow — a bounced, delayed or
 * spam-filtered invitation used to leave a merchant with no way to add the
 * person at all. The link works on its own, so this is the fallback that
 * keeps the feature usable when mail does not arrive.
 */
const CopyInviteLinkButton: React.FC<CopyInviteLinkButtonProps> = ({ url }) => {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Clipboard access is refused outside a secure context, so say what
      // happened rather than appearing to do nothing.
      setFailed(true);
    }
  };

  return (
    <button
      type="button"
      onClick={() => { void handleCopy(); }}
      title={url}
      className="text-[11px] font-semibold text-[#2548AB] hover:text-[#1e3d8f]"
    >
      {copied ? 'Link copied' : failed ? 'Press Ctrl+C to copy' : 'Copy invite link'}
    </button>
  );
};

export default CopyInviteLinkButton;
