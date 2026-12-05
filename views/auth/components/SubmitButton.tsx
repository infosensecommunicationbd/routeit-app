import React from 'react';

interface SubmitButtonProps {
  isLoading: boolean;
  lockoutSeconds?: number;
  disabled?: boolean;
  loadingLabel?: string;
  children: React.ReactNode;
}

const SubmitButton: React.FC<SubmitButtonProps> = ({
  isLoading,
  lockoutSeconds = 0,
  disabled,
  loadingLabel = 'Processing…',
  children,
}) => (
  <button
    type="submit"
    disabled={isLoading || lockoutSeconds > 0 || disabled}
    className="w-full rounded-xl bg-brand-gradient py-3.5 text-base font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_color-mix(in_srgb,var(--dash-accent,#2548AB)_55%,transparent)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
  >
    {isLoading ? loadingLabel : lockoutSeconds > 0 ? `Locked (${lockoutSeconds}s)` : children}
  </button>
);

export default SubmitButton;
