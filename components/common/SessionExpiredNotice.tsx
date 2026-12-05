import React, { useEffect, useState } from 'react';
import { clearSessionExpiredNotice, sessionExpiredNoticePending } from '../../services/http';

/**
 * One line on the sign-in pages for a visitor the fetch layer sent back
 * because the server stopped accepting their session (signed in elsewhere on
 * the same device, "sign out other devices", an admin change). Without it
 * they land on the form with no idea why they were signed out.
 *
 * The marker is read on mount and cleared in an effect rather than consumed
 * inside the state initialiser: StrictMode runs initialisers twice in
 * development, and the second run would then find nothing to show.
 */
const SessionExpiredNotice: React.FC<{ className?: string }> = ({ className }) => {
  const [show] = useState(() => sessionExpiredNoticePending());
  useEffect(() => {
    if (show) clearSessionExpiredNotice();
  }, [show]);
  if (!show) return null;
  return (
    <div
      role="status"
      className={'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 ' + (className ?? '')}
    >
      Your session has ended. Sign in again to continue.
    </div>
  );
};

export default SessionExpiredNotice;
