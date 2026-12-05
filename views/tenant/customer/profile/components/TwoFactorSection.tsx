import React from 'react';

interface TwoFactorSectionProps {
  twoFaEnabled: boolean;
  twoFaLoading: boolean;
  twoFaError: string;
  twoFaMessage: string;
  twoFaRecoveryRemaining: number | null;
  onOpenWizard: () => void;
  onRequestDisable: () => void;
}

const TwoFactorSection: React.FC<TwoFactorSectionProps> = ({
  twoFaEnabled,
  twoFaLoading,
  twoFaError,
  twoFaMessage,
  twoFaRecoveryRemaining,
  onOpenWizard,
  onRequestDisable,
}) => (
  <section className="rounded-2xl border border-white/70 bg-white p-4 shadow-[0_20px_60px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="text-sm font-black tracking-tight text-slate-900 dark:text-slate-100">Two-factor authentication</h3>
        <p className="text-[12px] text-slate-500 dark:text-slate-400">Add an extra verification step every time you sign in.</p>
      </div>
      {twoFaMessage && (
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">{twoFaMessage}</span>
      )}
    </div>

    {twoFaError && (
      <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{twoFaError}</div>
    )}

    <div className="mt-3 flex flex-col gap-3 rounded-xl border border-gray-100 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/60">
      <div className="flex items-start gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${twoFaEnabled ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'}`}>
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
          </svg>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-[13px] font-bold text-slate-900 dark:text-slate-100">
              {twoFaEnabled ? 'Two-factor authentication is on' : 'Two-factor authentication is off'}
            </p>
            {twoFaEnabled && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
                <span className="h-1 w-1 rounded-full bg-emerald-500" />
                Active
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
            {twoFaEnabled
              ? `Authenticator app${twoFaRecoveryRemaining !== null ? ` - ${twoFaRecoveryRemaining} backup code${twoFaRecoveryRemaining === 1 ? '' : 's'} remaining` : ''}.`
              : 'We recommend turning this on to protect your orders and payment methods.'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {twoFaEnabled ? (
          <>
            <button
              type="button"
              onClick={onOpenWizard}
              disabled={twoFaLoading}
              className="rounded-xl border border-gray-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-gray-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {twoFaLoading ? 'Loading…' : 'Re-enroll authenticator'}
            </button>
            <button
              type="button"
              onClick={onRequestDisable}
              className="rounded-xl bg-red-600 px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-red-700"
            >
              Disable
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onOpenWizard}
            disabled={twoFaLoading}
            className="rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-70"
            style={{ backgroundColor: 'var(--dash-accent)' }}
          >
            {twoFaLoading ? 'Preparing…' : 'Enable two-factor authentication'}
          </button>
        )}
      </div>
    </div>
  </section>
);

export default TwoFactorSection;
