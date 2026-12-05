import React from 'react';
import CountryPhoneInput from '../../../components/common/CountryPhoneInput';
import { CheckSolidIcon } from './icons';
import { FieldError } from './Alerts';
import RequiredMark from '../../../components/common/RequiredMark';
import VerificationChannelSelect, { type VerificationChannel } from '../../../components/common/VerificationChannelSelect';
import type { WorldCountry } from '../../../services/world';

interface PhoneVerificationFieldProps {
  phone: string;
  onPhoneChange: (v: string) => void;
  onBlur?: () => void;
  required?: boolean;
  optional?: boolean;
  showError?: boolean;
  error?: string;
  otpEnabled: boolean;
  otpSent: boolean;
  otpCode: string;
  onOtpChange: (v: string) => void;
  phoneVerified: boolean;
  otpLoading: boolean;
  otpCountdown: number;
  onSendOtp: () => void;
  onVerifyOtp: () => void;
  otpError: string;
  /** Verification channels available (WhatsApp / Telegram). Selector shows only when 2+. */
  channels?: VerificationChannel[];
  channel?: VerificationChannel;
  onChannelChange?: (c: VerificationChannel) => void;
  /** Controlled country (from a sibling Country picker) driving the dial code. */
  country?: WorldCountry | null;
  onCountryChange?: (c: WorldCountry | null) => void;
  /** Lock the dial-code picker to `country` (number stays editable). Used when
   *  the merchant fixes the operating country for its customers/drivers. */
  lockCountry?: boolean;
}

const PhoneVerificationField: React.FC<PhoneVerificationFieldProps> = ({
  phone,
  onPhoneChange,
  onBlur,
  required,
  optional,
  showError,
  error,
  otpEnabled,
  otpSent,
  otpCode,
  onOtpChange,
  phoneVerified,
  otpLoading,
  otpCountdown,
  onSendOtp,
  onVerifyOtp,
  otpError,
  channels = [],
  channel,
  onChannelChange,
  country,
  onCountryChange,
  lockCountry = false,
}) => (
  <div className="space-y-2" data-field="phone">
    <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
      Phone number{optional ? ' (optional)' : <RequiredMark />}
    </label>
    {otpEnabled && phone.trim().length > 5 && !phoneVerified && !otpSent && onChannelChange && (
      <VerificationChannelSelect channels={channels} value={channel} onChange={onChannelChange} disabled={otpLoading} />
    )}
    <div className="flex items-stretch gap-2">
      <div className="flex-1 min-w-0" onBlur={onBlur}>
        <CountryPhoneInput value={phone} onChange={onPhoneChange} required={required} size="lg" placeholder="555-0123" country={country} onCountryChange={onCountryChange} lockCountry={lockCountry} />
      </div>
      {otpEnabled && phone.trim().length > 5 && !phoneVerified && !otpSent && (
        <button
          type="button"
          onClick={onSendOtp}
          disabled={otpLoading}
          className="shrink-0 rounded-xl bg-[#2548AB] px-5 text-xs font-bold text-white transition hover:bg-[#1a3278] disabled:opacity-50"
        >
          {otpLoading ? 'Sending…' : 'Verify'}
        </button>
      )}
      {phoneVerified && (
        <span className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-xs font-bold text-emerald-700">
          <CheckSolidIcon className="h-4 w-4" />
          Verified
        </span>
      )}
    </div>
    {showError && <FieldError error={error} />}
    {otpSent && !phoneVerified && (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
        <p className="text-[11px] font-semibold text-slate-500">
          Enter the 6-digit code sent to your phone.
        </p>
        <div className="flex items-stretch gap-2">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otpCode}
            onChange={(e) => onOtpChange(e.target.value)}
            placeholder="––––––"
            aria-label="6-digit verification code"
            className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white py-2.5 text-center font-mono text-xl font-bold tracking-[0.4em] text-slate-800 placeholder:text-slate-300 placeholder:tracking-[0.4em] outline-none transition focus:border-[#00B7D1] focus:ring-2 focus:ring-[#00B7D1]/20"
          />
          <button
            type="button"
            onClick={onVerifyOtp}
            disabled={otpCode.length !== 6 || otpLoading}
            className="shrink-0 rounded-lg bg-[#2548AB] px-5 text-xs font-bold text-white transition hover:bg-[#1a3278] disabled:opacity-50"
          >
            {otpLoading ? 'Verifying…' : 'Confirm'}
          </button>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-slate-400">Didn't get it?</span>
          <button
            type="button"
            onClick={onSendOtp}
            disabled={otpLoading || otpCountdown > 0}
            className="text-[11px] font-bold text-[#2548AB] transition hover:text-[#1a3278] disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {otpCountdown > 0 ? `Resend code in ${otpCountdown}s` : 'Resend code'}
          </button>
        </div>
      </div>
    )}
    {otpError && <p className="text-xs font-semibold text-red-600">{otpError}</p>}
  </div>
);

export default PhoneVerificationField;
