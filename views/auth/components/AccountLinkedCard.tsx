import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircleIcon } from './icons';

interface AccountLinkedCardProps {
  /** The identifier the person signed up with — shown so they know which
   *  existing account was used. */
  identifier: string;
  /** Merchant whose sign-up form was submitted. */
  tenantName: string;
  loginHref?: string;
  loginLabel?: string;
}

/**
 * Shown when sign-up matched an account that already existed on Routeit
 * (typically the same person registered with another merchant) and attached
 * this store to it instead of creating a second account.
 *
 * Deliberately terminal: no session is issued for this case, so the only way
 * forward is an explicit sign-in. Submitting a registration form must never
 * authenticate someone into an account that predates it — previously the
 * backend returned a live token here and the page dropped straight into the
 * dashboard.
 */
const AccountLinkedCard: React.FC<AccountLinkedCardProps> = ({
  identifier,
  tenantName,
  loginHref = '/login',
  loginLabel = 'Go to sign in',
}) => (
  <div className="min-h-screen mesh-gradient flex items-center justify-center px-4 py-10">
    <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
        <CheckCircleIcon className="h-7 w-7 text-emerald-600" />
      </div>
      <h2 className="mt-5 text-2xl font-bold text-slate-900">You already have an account</h2>
      <p className="mt-3 text-sm font-medium text-slate-600">
        We added <span data-no-sentence-case="true">{tenantName}</span> to your existing Routeit account instead of creating a second one.
      </p>
      <p className="mt-2 break-all text-sm font-bold text-slate-900">{identifier}</p>
      <p className="mt-4 text-xs font-medium text-slate-500">
        Sign in with your existing password to continue.
      </p>

      <div className="mt-6">
        <Link
          to={loginHref}
          className="block w-full rounded-xl bg-brand-gradient py-3 text-sm font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
        >
          {loginLabel}
        </Link>
      </div>
    </div>
  </div>
);

export default AccountLinkedCard;
