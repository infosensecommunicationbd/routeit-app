import React from 'react';
import EyeIcon from './EyeIcon';
import EyeOffIcon from './EyeOffIcon';

const PasswordField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggleVisibility: () => void;
}> = ({ label, value, onChange, visible, onToggleVisibility }) => (
  <div>
    <label className="mb-2 block text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">{label}</label>
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-gray-200 px-4 py-3 pr-11 text-sm outline-none transition focus:border-[#2548AB]/40 focus:ring-4 focus:ring-[#2548AB]/10"
      />
      <button
        type="button"
        onClick={onToggleVisibility}
        aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  </div>
);

export default PasswordField;
