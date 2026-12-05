import React from 'react';

/**
 * The single shared toggle switch for every boolean yes/no setting across the
 * app (Customer, Merchant, Driver). Use this instead of hand-rolling a pill +
 * knob so the look, size, and behaviour stay identical everywhere.
 *
 * NOTE: the dark-mode moon/sun toggle (components/common/DarkModeToggle.tsx) is
 * intentionally separate and is NOT this component.
 *
 * Sizes:
 *   - md: 36×20 px (default — the standard everywhere)
 *   - sm: 32×16 px (compact rows — e.g. map layer panel)
 * Tones:
 *   - primary: brand blue (default)
 *   - success: green (deliberate "active/go" signals — auto-dispatch, consent)
 */

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  tone?: 'primary' | 'success';
  /** Optional aria-label for icon-only switches. */
  label?: string;
  /** Extra classes on the track (margin / positioning at the call site). */
  className?: string;
}

const SIZES = {
  sm: { track: 'h-4 w-8', thumb: 'h-3 w-3', on: 'translate-x-[18px]', off: 'translate-x-[2px]' },
  md: { track: 'h-5 w-9', thumb: 'h-3.5 w-3.5', on: 'translate-x-5', off: 'translate-x-1' },
};

const TONES = {
  primary: 'bg-[#2548AB]',
  success: 'bg-emerald-500',
};

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  size = 'md',
  tone = 'primary',
  label,
  className,
}) => {
  const cls = SIZES[size];
  return (
    <span
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      aria-label={label}
      tabIndex={disabled ? -1 : 0}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onChange(!checked);
        }
      }}
      className={`relative inline-flex ${cls.track} shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? TONES[tone] : 'bg-gray-200'
      } ${disabled ? 'cursor-not-allowed opacity-50' : ''}${className ? ` ${className}` : ''}`}
    >
      <span
        className={`inline-block ${cls.thumb} transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? cls.on : cls.off
        }`}
      />
    </span>
  );
};

export default ToggleSwitch;
