import React from 'react';

interface PasswordResetSectionProps {
  isSendingResetEmail: boolean;
  resetEmailFeedback: string | null;
  customerEmail: string | null | undefined;
  onSendResetEmail: () => void;
}

/**
 * Account-access section on the customer edit page. Merchants can NOT set or
 * change a customer's password — the customer owns their credential. The only
 * affordance here is emailing the customer a link to set their own password and
 * access their account (reuses the standard reset-link delivery).
 */
const PasswordResetSection: React.FC<PasswordResetSectionProps> = ({
  isSendingResetEmail,
  resetEmailFeedback,
  customerEmail,
  onSendResetEmail,
}) => (
  <div className="border-t border-gray-100 pt-4 space-y-3">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="text-[12px] font-semibold text-gray-900">Reset password</h3>
        <p className="text-[10px] text-gray-500 mt-0.5">
          Send the customer a link to set or reset their own password.
        </p>
      </div>
      <button
        type="button"
        onClick={onSendResetEmail}
        disabled={isSendingResetEmail || !customerEmail}
        title={!customerEmail ? 'Add an email above first' : 'Email the customer a password reset link'}
        className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold text-[#2548AB] border border-[#2548AB]/30 bg-white rounded-md hover:bg-[#2548AB]/5 transition-colors disabled:opacity-50"
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
        {isSendingResetEmail ? 'Sending…' : 'Send reset link'}
      </button>
    </div>
    {resetEmailFeedback && (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] text-emerald-700">
        {resetEmailFeedback}
      </div>
    )}
  </div>
);

export default PasswordResetSection;
