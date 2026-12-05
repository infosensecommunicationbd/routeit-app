import React from 'react';
import { Link } from 'react-router-dom';
import { CheckSolidIcon } from './icons';

const TermsCheckbox: React.FC<{ checked: boolean; onChange: (checked: boolean) => void; prefix?: string }> = ({
  checked,
  onChange,
  prefix = "I agree to Routeit's",
}) => (
  <label className="mt-4 flex cursor-pointer items-start gap-2 text-xs font-medium leading-relaxed text-slate-600">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="peer sr-only"
    />
    <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-md border border-slate-300 bg-white text-transparent transition-all peer-checked:border-[var(--dash-accent,#2548AB)] peer-checked:bg-[var(--dash-accent,#2548AB)] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[color-mix(in_srgb,var(--dash-accent,#2548AB)_45%,transparent)]">
      <CheckSolidIcon />
    </span>
    <span>
      {prefix}{' '}
      <Link to="/privacy" className="font-bold text-[var(--dash-accent,#2548AB)] hover:text-[var(--dash-accent-strong,#16295e)]">Privacy policy</Link>{' '}
      and{' '}
      <Link to="/terms" className="font-bold text-[var(--dash-accent,#2548AB)] hover:text-[var(--dash-accent-strong,#16295e)]">Terms of service</Link>.
    </span>
  </label>
);

export default TermsCheckbox;
