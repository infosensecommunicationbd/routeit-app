import React from 'react';
import { Link } from 'react-router-dom';
import OtpCodeInput from './OtpCodeInput';

interface PhoneVerificationCardProps {
  /** The phone number the code was sent to (display only). */
  phone: string;
  otpCode: string;
  onOtpChange: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  otpCountdown: number;
  otpLoading: boolean;
  otpError: string;
  loginHref?: string;
  loginLabel?: string;
}

const PhoneIcon: React.FC<{ className?: string }> = ({ className = 'h-7 w-7' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h2.28a2 2 0 011.9 1.37l.9 2.7a2 2 0 01-.5 2.02l-1.2 1.2a15 15 0 006.34 6.34l1.2-1.2a2 2 0 012.02-.5l2.7.9A2 2 0 0121 18.72V21a2 2 0 01-2 2h-1C9.72 23 1 14.28 1 4V3" />
  </svg>
);

const PhoneVerificationCard: React.FC<PhoneVerificationCardProps> = ({
  phone,
  otpCode,
  onOtpChange,
  onVerify,
  onResend,
  otpCountdown,
  otpLoading,
  otpError,
  loginHref = '/login',
  loginLabel = 'Go to sign in',
}) => (
  <div className="min-h-screen mesh-gradient flex items-center justify-center px-4 py-10">
    <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
        <PhoneIcon className="h-7 w-7 text-emerald-600" />
      </div>
      <h2 className="mt-5 text-2xl font-bold text-slate-900">Verify your phone</h2>
      <p className="mt-3 text-sm font-medium text-slate-600">
        We sent a 6-digit verification code to
      </p>
      <p className="mt-2 break-all text-sm font-bold text-slate-900">{phone}</p>
      <p className="mt-4 text-xs font-medium text-slate-500">
        Enter the code below to finish signing in.
      </p>

      <div className="mt-6 space-y-4 text-left">
        <OtpCodeInput
          value={otpCode}
          onChange={onOtpChange}
          countdown={otpCountdown}
          onResend={onResend}
          resendDisabled={otpLoading}
        />
        {otpError && <p className="text-xs font-semibold text-red-600">{otpError}</p>}
        <button
          type="button"
          onClick={onVerify}
          disabled={otpCode.length !== 6 || otpLoading}
          className="block w-full rounded-xl bg-brand-gradient py-3 text-sm font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {otpLoading ? 'Verifying…' : 'Verify and continue'}
        </button>
        <Link
          to={loginHref}
          className="block w-full rounded-xl border border-slate-200 py-3 text-center text-sm font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          {loginLabel}
        </Link>
      </div>
    </div>
  </div>
);

export default PhoneVerificationCard;
