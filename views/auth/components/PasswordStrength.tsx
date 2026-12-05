import React from 'react';
import { CheckSolidIcon } from './icons';
import type { PasswordStrengthResult } from '../../../utils/authValidation';

const BAR_COLORS = ['bg-red-400', 'bg-orange-400', 'bg-amber-400', 'bg-lime-500', 'bg-emerald-500'] as const;
const BAR_WIDTHS = ['w-1/5', 'w-2/5', 'w-3/5', 'w-4/5', 'w-full'] as const;

export const PasswordStrengthBar: React.FC<{ strength: PasswordStrengthResult; show: boolean }> = ({ strength, show }) => {
  if (!show) return null;
  return (
    <div className="mt-1.5">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full transition-all ${BAR_COLORS[strength.score]} ${BAR_WIDTHS[strength.score]}`} />
      </div>
      <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
        Strength: <span className="text-slate-700">{strength.label}</span>
      </p>
    </div>
  );
};

export const PasswordCheck: React.FC<{ ok: boolean; label: string }> = ({ ok, label }) => (
  <div className="mt-1 flex items-center gap-2 text-xs font-bold tracking-wider">
    <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${ok ? 'border-[#00C966] bg-[#00C966] text-white' : 'border-slate-300 bg-white text-transparent'}`}>
      <CheckSolidIcon />
    </span>
    <span className={ok ? 'text-[#00A65A]' : 'text-slate-500'}>{label}</span>
  </div>
);

export const PasswordRequirementsList: React.FC<{ strength: PasswordStrengthResult }> = ({ strength }) => (
  <>
    <PasswordCheck ok={strength.hasUppercase} label="1 uppercase letter" />
    <PasswordCheck ok={strength.hasLowercase} label="1 lowercase letter" />
    <PasswordCheck ok={strength.hasNumber} label="1 numeric value" />
    <PasswordCheck ok={strength.hasSpecial} label="1 special character" />
    <PasswordCheck ok={strength.hasMinLength} label="At least 8 characters" />
  </>
);

export const PasswordStrengthPanel: React.FC<{ strength: PasswordStrengthResult; password: string }> = ({ strength, password }) => (
  <>
    <div className="mb-2 flex items-center justify-between">
      <p className="text-xs font-bold text-slate-500">Password strength</p>
      <span className="text-xs font-black text-slate-700">{password ? strength.label : '-'}</span>
    </div>
    {password && (
      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full rounded-full transition-all ${BAR_COLORS[strength.score]} ${BAR_WIDTHS[strength.score]}`} />
      </div>
    )}
    <PasswordRequirementsList strength={strength} />
  </>
);
