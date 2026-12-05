import React, { useState } from 'react';
import type { ApiDriver } from '../../../../../services/drivers';
import { resendVerificationPublic } from '../../../../../services/auth';
import SpinnerIcon from '../../../../../components/common/SpinnerIcon';
import { formatDate } from '../formatters';
import { verifyBlocker, type StepId, type VerificationStep } from './steps';

/*
 * The top of the Verification tab: where the driver stands, the three-step
 * rail (each step jumps to its card), and the ONLY account-level buttons on
 * the page — approve everything pending, verify the driver, or withdraw.
 * Every other control below reviews one specific thing.
 */

interface VerificationHeaderProps {
  driver: ApiDriver;
  steps: VerificationStep[];
  pendingTotal: number;
  approvingAll: boolean;
  accountBusy: null | 'verify' | 'withdraw';
  onApproveAll: () => void;
  onVerify: () => void;
  onWithdraw: () => void;
  onJumpTo: (id: StepId) => void;
}

const STEP_BUBBLE: Record<VerificationStep['state'], string> = {
  done: 'bg-emerald-500 text-white ring-emerald-500/30 dark:bg-emerald-400 dark:text-slate-900',
  attention: 'bg-amber-100 text-amber-800 ring-amber-300 dark:bg-amber-500/25 dark:text-amber-200 dark:ring-amber-500/50',
  todo: 'bg-gray-100 text-gray-500 ring-gray-200 dark:bg-slate-700 dark:text-slate-400 dark:ring-slate-600',
};

const STEP_DETAIL: Record<VerificationStep['state'], string> = {
  done: 'text-emerald-700 dark:text-emerald-300',
  attention: 'text-amber-700 dark:text-amber-300',
  todo: 'text-gray-500 dark:text-slate-400',
};

/** The onboarding requirement labels come from the API written in the
 *  DRIVER's voice ("Your home location", "Your identity documents"). Shown
 *  to the merchant verbatim they read as if the merchant's own details were
 *  missing, so the outstanding list below translates by requirement key. */
const MERCHANT_REQUIREMENT_LABELS: Record<string, string> = {
  personal_details: 'name and phone number',
  profile_photo: 'profile photo',
  home_address: 'home location',
  vehicle_details: 'vehicle details',
  vehicle_photos: 'vehicle photos',
  documents: 'identity documents',
  bank_account: 'payout account',
  merchant_verification: 'merchant verification',
};

const VerificationHeader: React.FC<VerificationHeaderProps> = ({
  driver, steps, pendingTotal, approvingAll, accountBusy, onApproveAll, onVerify, onWithdraw, onJumpTo,
}) => {
  const isVerified = !!driver.is_verified;
  // The driver's email address gates SIGN-IN, separately from everything
  // this tab reviews: until it is verified the driver app won't let them
  // in at all — not even to upload the documents listed below.
  const emailUnverified = !!driver.email && !driver.email_verified_at;
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [resendError, setResendError] = useState('');
  const handleResendVerification = async () => {
    if (!driver.email || resendState === 'sending') return;
    setResendState('sending');
    setResendError('');
    try {
      await resendVerificationPublic(driver.email, 'tenant', window.location.hostname);
      setResendState('sent');
    } catch (err) {
      setResendState('error');
      setResendError(err instanceof Error ? err.message : 'Failed to send');
    }
  };
  const firstName = driver.first_name || driver.name;
  const outstanding = driver.verification_prerequisites?.requirements.filter((r) => !r.done) ?? [];
  // Evidence (documents, vehicle photos, profile photo) and an approved
  // vehicle can't be waved through — the API refuses to verify without them.
  const blocker = verifyBlocker(driver);
  const busy = approvingAll || accountBusy !== null;

  return (
    <section
      id="verification-step-account"
      className={`scroll-mt-24 overflow-hidden rounded-2xl border shadow-sm dark:shadow-none ${
        isVerified
          ? 'border-emerald-200 bg-white dark:border-emerald-500/30 dark:bg-slate-800/60'
          : 'border-amber-200 bg-white dark:border-amber-500/30 dark:bg-slate-800/60'
      }`}
    >
      <div className={`h-1 ${isVerified ? 'bg-emerald-500' : 'bg-amber-400'}`} aria-hidden="true" />

      <div className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ${
              isVerified
                ? 'bg-emerald-50 text-emerald-600 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
                : 'bg-amber-50 text-amber-600 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30'
            }`}
            aria-hidden="true"
          >
            {isVerified ? (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.25} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            ) : (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.25} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
            )}
          </span>
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">
              {isVerified ? `${firstName} is verified and can take deliveries.` : `${firstName} isn't verified yet.`}
            </h2>
            <p className="mt-0.5 text-[11px] text-gray-500 dark:text-slate-400">
              {isVerified ? (
                <>
                  Verified{driver.verified_at ? ` on ${formatDate(new Date(driver.verified_at))}` : ''}
                  {driver.verified_by_name ? ` by ${driver.verified_by_name}` : ''}. Withdrawing locks the app back to settings and support.
                </>
              ) : (
                blocker ? (
                  <>{blocker.sentence}</>
                ) : (
                  <>Review the documents and vehicle below, then verify the account. Anything else still on the driver's side can be verified past.</>
                )
              )}
            </p>
            {!isVerified && outstanding.length > 0 && (
              <p className="mt-1.5 inline-flex flex-wrap items-center gap-x-1.5 rounded-lg bg-gray-50 px-2 py-1 text-[10px] font-medium text-gray-600 dark:bg-slate-700/50 dark:text-slate-300">
                <span className="font-semibold">Still on the driver's side:</span>
                {outstanding.map((r) => MERCHANT_REQUIREMENT_LABELS[r.key] ?? r.label.toLowerCase().replace(/^your /, '')).join(', ')}
              </p>
            )}
            {emailUnverified && (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                <span>
                  <span className="font-semibold">Can't sign in yet:</span>{' '}
                  {firstName}'s email address isn't verified, so the driver app won't let them in — even once this account is verified here. They verify it from a link emailed to {driver.email}.
                </span>
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resendState === 'sending' || resendState === 'sent'}
                  className="font-semibold underline decoration-amber-400 underline-offset-2 transition-colors hover:text-amber-900 disabled:opacity-60 dark:hover:text-amber-100"
                >
                  {resendState === 'sending' ? 'Sending…' : resendState === 'sent' ? 'Verification email sent' : 'Resend verification email'}
                </button>
                {resendState === 'error' && resendError && <span className="font-semibold text-red-700 dark:text-red-300">{resendError}</span>}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end">
          {pendingTotal > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={onApproveAll}
              title="Verify every pending document and vehicle photo in one click"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:hover:bg-emerald-400"
            >
              {approvingAll ? <SpinnerIcon className="h-3.5 w-3.5 text-white" /> : (
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.25} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              )}
              {approvingAll ? 'Approving…' : `Approve all pending (${pendingTotal})`}
            </button>
          )}
          {isVerified ? (
            <button
              type="button"
              disabled={busy}
              onClick={onWithdraw}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-[12px] font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-60 dark:border-rose-500/40 dark:bg-transparent dark:text-rose-300 dark:hover:bg-rose-500/10"
            >
              {accountBusy === 'withdraw' && <SpinnerIcon className="h-3.5 w-3.5 text-rose-600" />}
              Withdraw verification
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || blocker !== null}
              onClick={onVerify}
              title={
                blocker
                  ? blocker.sentence
                  : outstanding.length > 0
                  ? 'The driver still has items outstanding — verifying is allowed anyway'
                  : 'Open the full driver app for this driver'
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition-colors disabled:opacity-60 ${
                pendingTotal === 0
                  ? 'bg-[#2548AB] text-white shadow-sm hover:bg-[#1e3d8f]'
                  : 'border border-[#2548AB]/30 bg-white text-[#2548AB] hover:bg-[#2548AB]/5 dark:border-blue-400/40 dark:bg-transparent dark:text-blue-300 dark:hover:bg-blue-500/10'
              }`}
            >
              {accountBusy === 'verify' ? <SpinnerIcon className="h-3.5 w-3.5" /> : (
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.25} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
              )}
              {accountBusy === 'verify' ? 'Verifying…' : outstanding.length > 0 ? 'Verify' : 'Verify driver'}
            </button>
          )}
        </div>
      </div>

      {/* The rail — three steps, each a shortcut to its card. */}
      <ol className="grid grid-cols-1 divide-y divide-gray-100 border-t border-gray-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-slate-700 dark:border-slate-700">
        {steps.map((step, i) => (
          <li key={step.id}>
            <button
              type="button"
              onClick={() => onJumpTo(step.id)}
              className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-gray-50 focus:outline-none focus-visible:bg-gray-50 dark:hover:bg-slate-700/40 dark:focus-visible:bg-slate-700/40"
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-1 ${STEP_BUBBLE[step.state]}`} aria-hidden="true">
                {step.state === 'done' ? (
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                ) : i + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold text-gray-800 dark:text-slate-200">
                  Step {i + 1} · {step.label}
                </span>
                <span className={`block truncate text-[10px] font-medium ${STEP_DETAIL[step.state]}`}>{step.detail}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default VerificationHeader;
