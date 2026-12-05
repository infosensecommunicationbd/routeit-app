import React from 'react';
import RequiredMark from '../../../components/common/RequiredMark';

interface OtpCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  countdown: number;
  onResend: () => void;
  resendDisabled?: boolean;
}

const OtpCodeInput: React.FC<OtpCodeInputProps> = ({ value, onChange, countdown, onResend, resendDisabled }) => (
  <div className="space-y-2">
    <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
      Verification code<RequiredMark />
    </label>
    <input
      type="text"
      inputMode="numeric"
      maxLength={6}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      placeholder="000000"
      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] text-slate-800 outline-none transition focus:border-[#00B7D1]"
    />
    <div className="flex items-center justify-between text-xs">
      <span className="font-medium text-slate-400">{countdown > 0 ? `Resend in ${countdown}s` : ''}</span>
      <button
        type="button"
        onClick={onResend}
        disabled={countdown > 0 || resendDisabled}
        className="font-bold text-[#2548AB] transition hover:text-[#00B7D1] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Resend code
      </button>
    </div>
  </div>
);

export default OtpCodeInput;
