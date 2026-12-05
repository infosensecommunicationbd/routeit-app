import React from 'react';
import { Link } from 'react-router-dom';
import CountryPhoneInput from '../../../components/common/CountryPhoneInput';
import RequiredMark from '../../../components/common/RequiredMark';
import { AuthTextField, ErrorAlert, SubmitButton } from '../components';

interface InputStepProps {
  method: 'email' | 'phone';
  setMethod: (m: 'email' | 'phone') => void;
  email: string;
  phone: string;
  onEmailChange: (v: string) => void;
  onPhoneChange: (v: string) => void;
  spaceWarning: boolean;
  touched: Record<string, boolean>;
  onBlurEmail: () => void;
  emailError: string;
  emailHint?: string;
  phoneError: string;
  isAdmin: boolean;
  isTenant: boolean;
  isTenantPhoneFlow: boolean;
  /** Merchant dial code for this tenant portal, resolved by the parent from
   *  the tenant config. Undefined while it resolves — CountryPhoneInput
   *  preselects once, so passing a fallback early would win the race. */
  merchantIso2?: string;
  tenantName: string;
  error: string;
  onClearError: () => void;
  isLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  backLink: string;
}

const InputStep: React.FC<InputStepProps> = ({
  method,
  setMethod,
  email,
  phone,
  onEmailChange,
  onPhoneChange,
  spaceWarning,
  touched,
  onBlurEmail,
  emailError,
  emailHint,
  phoneError,
  isAdmin,
  isTenant,
  isTenantPhoneFlow,
  merchantIso2,
  tenantName,
  error,
  onClearError,
  isLoading,
  onSubmit,
  backLink,
}) => {
  // Drive the copy off the field actually shown (`method`), not the tenant's
  // phone capability — otherwise the email field would still read "enter your
  // phone number".
  const description =
    method === 'email'
      ? "Enter your email and we'll send you reset instructions."
      : isTenantPhoneFlow
      ? <>Enter your phone number and we'll send you a verification code to reset your <span data-no-sentence-case="true">{tenantName}</span> password.</>
      : "Enter your phone number and we'll send you a verification code on WhatsApp or Telegram.";

  return (
    <>
      <h1 className="text-3xl font-bold text-slate-900">Forgot password?</h1>
      <p className="mt-2 text-sm font-medium text-slate-500">{description}</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4 text-left">
        {error && <ErrorAlert message={error} onDismiss={onClearError} />}

        {/* Merchant / platform password reset is email-only (email is the
            verifier), so there's no Email/Phone method toggle here. Tenant
            customer/driver phone reset is handled separately via SmsFlow. */}
        {method === 'email' ? (
          <AuthTextField
            id="forgot-email"
            fieldKey="email"
            label="Email address"
            type="email"
            autoComplete="email"
            autoFocus
            required
            value={email}
            onChange={onEmailChange}
            onBlur={onBlurEmail}
            placeholder="you@company.com"
            minLength={5}
            maxLength={254}
            error={emailError}
            hint={emailHint}
            showError={touched.email}
            spaceWarning={spaceWarning}
            spaceSubject="email"
          />
        ) : (
          <div className="space-y-2">
            <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Phone number<RequiredMark /></label>
            <CountryPhoneInput required size="lg" defaultCountryIso2={merchantIso2} value={phone} onChange={onPhoneChange} />
            {touched.phone && phoneError && <p className="mt-1 text-xs font-semibold text-red-500">{phoneError}</p>}
          </div>
        )}

        <SubmitButton isLoading={isLoading} loadingLabel="Sending…">
          {method === 'phone' ? 'Send verification code' : 'Send reset link'}
        </SubmitButton>
      </form>

      <div className="mt-5">
        <Link to={backLink} className="text-xs font-black uppercase tracking-wider text-[#2548AB] transition hover:text-[#00B7D1]">
          Back to sign in
        </Link>
      </div>
    </>
  );
};

export default InputStep;
