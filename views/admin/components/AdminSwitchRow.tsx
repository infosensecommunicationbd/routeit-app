import React from 'react';

/** A labelled on/off switch with its consequence spelled out underneath. */
const AdminSwitchRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}> = ({ label, description, checked, disabled, onChange }) => (
  <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
    <div className="min-w-0">
      <p className="text-[13px] font-semibold text-slate-900">{label}</p>
      <p className="mt-0.5 text-[12px] leading-relaxed text-slate-600">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${
        checked ? 'bg-emerald-500' : 'bg-slate-300'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  </div>
);

export default AdminSwitchRow;
