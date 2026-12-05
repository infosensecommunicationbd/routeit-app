import React, { useEffect, useRef, useState } from 'react';
import SEO from '../../components/common/SEO';
import { Link } from 'react-router-dom';
import { AuthError, persistAuthSession, platformRegister, resendVerificationPublic } from '../../services/auth';
import CountryPhoneInput from '../../components/common/CountryPhoneInput';
import CountrySelect from '../../components/common/CountrySelect';
import TimezoneSelect from '../../components/common/TimezoneSelect';
import RequiredMark from '../../components/common/RequiredMark';
import type { WorldCountry } from '../../services/world';
import {
  AUTH_ERROR_CODES,
  describeAuthError,
  evaluatePasswordStrength,
  focusFirstInvalid,
  sanitizeEmailInput,
  sanitizeName,
  sanitizeCompanyName,
  validateEmail,
  validateName,
  validatePasswordMatch,
  validatePasswordConfirmation,
  validatePhone,
} from '../../utils/authValidation';
import {
  AuthCard,
  AuthPageShell,
  AuthPasswordInput,
  AuthTextField,
  BrandHeroPanel,
  ErrorAlert,
  FieldError,
  PasswordStrengthPanel,
  SubmitButton,
  TermsCheckbox,
  VerificationSentCard,
} from './components';
import { useSpaceWarning, useTouchedFields } from './hooks/authHooks';

interface SignupViewProps {
  type: 'user' | 'merchant';
  onSuccess: () => void;
}

const SignupView: React.FC<SignupViewProps> = ({ type, onSuccess }) => {
  const [signupCountry, setSignupCountry] = useState<WorldCountry | null>(null);
  const signupCountryId = signupCountry?.id ?? null;
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signupData, setSignupData] = useState({ companyName: '', ownerName: '', mobileNumber: '', email: '' });
  // Merchant-only, optional. Pre-filled from the device zone so the merchant
  // rarely has to touch it, but never required — they can clear it and the
  // backend keeps its tenant default.
  const [timezone, setTimezone] = useState<string>(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; }
  });
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitErrorCode, setSubmitErrorCode] = useState('');
  const [verificationSent, setVerificationSent] = useState<string | null>(null);
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [resendError, setResendError] = useState<string | null>(null);
  // False when the account was created but the provider refused the email.
  const [verificationEmailSent, setVerificationEmailSent] = useState(true);
  const { touched, markTouched, setTouched } = useTouchedFields();
  const { spaceWarning, showSpaceWarning } = useSpaceWarning();
  const formRef = useRef<HTMLFormElement | null>(null);
  const firstInputRef = useRef<HTMLInputElement | null>(null);

  const passwordStrength = evaluatePasswordStrength(password);
  const { isValid: isPasswordValid } = passwordStrength;
  const passwordMatchResult = validatePasswordMatch(password, confirmPassword);
  const passwordsMatch = passwordMatchResult.ok;
  // Submit gating is a different rule from live feedback: a blank confirm box
  // is merely "not typed yet" while the user types, but it is an outright
  // failure at submit. Gating on `passwordsMatch` let the account be created
  // with the confirm field never filled in.
  const passwordConfirmed = validatePasswordConfirmation(password, confirmPassword).ok;

  const companyNameResult = validateName(signupData.companyName, { fieldLabel: 'Company name', allowNumbers: true });
  const ownerNameResult = validateName(signupData.ownerName, { fieldLabel: 'Owner name' });
  // Email is the sole verifier for merchant/partner accounts and is always
  // required. Phone is an optional contact field — validated for format only
  // when the merchant actually enters one.
  const signupEmailResult = validateEmail(signupData.email, { required: true });
  const signupPhoneResult = validatePhone(signupData.mobileNumber, { required: false });

  const hasCountry = signupCountry !== null;
  // The button stays enabled once every required field has something in it. Whether each value
  // is acceptable is checked on submit, with an inline reason under each invalid field.
  const hasAllRequiredContent =
    !!signupData.companyName.trim() && !!signupData.ownerName.trim() && !!signupData.email.trim()
    && !!password && !!confirmPassword && hasCountry;

  const accountLabel = type === 'merchant' ? 'Partner' : 'User';

  const fieldErrors: Record<string, string> = {};
  const fieldHints: Record<string, string> = {};
  if (signupData.companyName && !companyNameResult.ok) fieldErrors.companyName = companyNameResult.error || '';
  if (signupData.ownerName && !ownerNameResult.ok) fieldErrors.ownerName = ownerNameResult.error || '';
  if (signupData.email && !signupEmailResult.ok) fieldErrors.signupEmail = signupEmailResult.error || '';
  if (signupEmailResult.hint) fieldHints.signupEmail = signupEmailResult.hint;
  if (signupData.mobileNumber && !signupPhoneResult.ok) fieldErrors.signupPhone = signupPhoneResult.error || '';
  // Mismatch shows as soon as they've typed something; "you left it blank"
  // waits until they've tried to submit (markTouched fires there).
  const confirmBlankAfterAttempt = touched.confirmPassword && !confirmPassword;
  if (confirmPassword && !passwordsMatch) fieldErrors.confirmPassword = passwordMatchResult.error || '';
  else if (confirmBlankAfterAttempt) fieldErrors.confirmPassword = 'Re-enter your password to confirm it.';

  useEffect(() => {
    firstInputRef.current?.focus();
  }, []);

  const dismissError = () => { setSubmitError(''); setSubmitErrorCode(''); };
  const handleEmailChange = (raw: string) => {
    if (raw.includes(' ')) showSpaceWarning('email');
    setSignupData((prev) => ({ ...prev, email: sanitizeEmailInput(raw) }));
    dismissError();
  };
  const handlePasswordChange = (raw: string) => {
    if (raw.includes(' ')) showSpaceWarning('password');
    setPassword(raw.replace(/\s/g, ''));
    dismissError();
  };
  const handleConfirmChange = (raw: string) => {
    if (raw.includes(' ')) showSpaceWarning('confirmPassword');
    setConfirmPassword(raw.replace(/\s/g, ''));
  };

  const validateBeforeSubmit = (): string[] => {
    const invalid: string[] = [];
    if (!validateName(signupData.companyName, { fieldLabel: 'Company name', allowNumbers: true }).ok) invalid.push('companyName');
    if (!validateName(signupData.ownerName, { fieldLabel: 'Owner name' }).ok) invalid.push('ownerName');
    // Email always required (the verifier); phone only validated when provided.
    if (!validateEmail(signupData.email, { required: true }).ok) invalid.push('signupEmail');
    if (signupData.mobileNumber.trim() && !validatePhone(signupData.mobileNumber, { required: false }).ok) invalid.push('signupPhone');
    if (!signupCountry) invalid.push('signupCountry');
    if (!isPasswordValid) invalid.push('password');
    if (!passwordConfirmed) invalid.push('confirmPassword');
    if (!acceptTerms) invalid.push('acceptTerms');
    setTouched((prev) => ({
      ...prev,
      companyName: true,
      ownerName: true,
      signupEmail: true,
      signupPhone: true,
      signupCountry: true,
      password: true,
      confirmPassword: true,
    }));
    return invalid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    dismissError();

    const invalid = validateBeforeSubmit();
    if (invalid.includes('acceptTerms')) setTermsError(true);
    if (invalid.length) {
      focusFirstInvalid(formRef.current, invalid);
      setSubmitError('Please fix the highlighted fields and try again.');
      setSubmitErrorCode(AUTH_ERROR_CODES.VALIDATION_FAILED);
      return;
    }

    setIsLoading(true);
    try {
      const result = await platformRegister(
        signupData.ownerName.trim(),
        signupData.email.trim(),
        password,
        signupData.companyName.trim(),
        signupData.mobileNumber.trim() || undefined,
        signupCountryId,
        type === 'merchant' ? timezone : undefined,
      );
      if (result.needsVerification === true) {
        setVerificationEmailSent(result.emailSent !== false);
        setVerificationSent(result.email);
        return;
      }
      persistAuthSession(result.payload);
      onSuccess();
    } catch (error) {
      if (error instanceof AuthError) {
        setSubmitError(describeAuthError(error.code, error.message));
        setSubmitErrorCode(error.code);
        if (error.code === AUTH_ERROR_CODES.EMAIL_ALREADY_EXISTS) focusFirstInvalid(formRef.current, ['signupEmail']);
        if (error.code === AUTH_ERROR_CODES.PHONE_ALREADY_EXISTS) focusFirstInvalid(formRef.current, ['signupPhone']);
      } else {
        setSubmitError(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (!verificationSent || resendState === 'sending') return;
    setResendState('sending');
    try {
      await resendVerificationPublic(verificationSent, 'platform');
      setResendError(null);
      setResendState('sent');
    } catch (err) {
      setResendError(err instanceof Error ? err.message : null);
      setResendState('error');
    }
  };

  if (verificationSent) {
    return <VerificationSentCard email={verificationSent} resendState={resendState} onResend={handleResend} emailSent={verificationEmailSent} resendError={resendError} />;
  }

  return (
    <AuthPageShell>
      <SEO title="Sign up | Routeit" />
      <BrandHeroPanel
        heading="Start your delivery journey today."
        description="Create your Routeit account to track rides, manage deliveries, and access earnings from one secure dashboard."
        imageSrc="/asset/images/Do%20delivery%20Earn.jpg"
      />

      <AuthCard isLoading={isLoading}>
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">{accountLabel} account</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Create account</h2>
        <p className="mt-2 text-sm font-medium text-slate-500">Join Routeit and start moving faster.</p>

        <form ref={formRef} onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {submitError && <ErrorAlert message={submitError} onDismiss={dismissError} />}
          {submitErrorCode === AUTH_ERROR_CODES.EMAIL_ALREADY_EXISTS && (
            <p className="text-xs font-semibold text-slate-600">
              <Link to="/login" className="font-black text-[#2548AB] hover:text-[#00B7D1]">Sign in instead</Link>
              {' '}or{' '}
              <Link to={`/forgot-password?type=${type}`} className="font-black text-[#2548AB] hover:text-[#00B7D1]">reset your password</Link>.
            </p>
          )}

          <AuthTextField
            ref={firstInputRef}
            id="signup-company"
            fieldKey="companyName"
            label="Company name"
            type="text"
            autoComplete="organization"
            required
            value={signupData.companyName}
            onChange={(v) => { setSignupData((prev) => ({ ...prev, companyName: sanitizeCompanyName(v) })); dismissError(); }}
            onBlur={() => markTouched('companyName')}
            placeholder="e.g. Acme Logistics"
            minLength={2}
            maxLength={100}
            error={fieldErrors.companyName}
            showError={touched.companyName}
          />
          <p className="-mt-2.5 text-[11px] font-medium text-slate-500">
            Choose carefully — this becomes your permanent business name and can't be changed after sign up.
          </p>

          <AuthTextField
            id="signup-owner"
            fieldKey="ownerName"
            label="Owner's name"
            type="text"
            autoComplete="name"
            required
            value={signupData.ownerName}
            onChange={(v) => { setSignupData((prev) => ({ ...prev, ownerName: sanitizeName(v) })); dismissError(); }}
            onBlur={() => markTouched('ownerName')}
            placeholder="e.g. John Doe"
            minLength={2}
            maxLength={100}
            error={fieldErrors.ownerName}
            showError={touched.ownerName}
          />

          {/* Country sits above the contact field so picking it first
              auto-selects the matching dial code in the phone input. */}
          <div className="space-y-2" data-field="signupCountry">
            <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Country<RequiredMark /></label>
            <CountrySelect
              size="lg"
              required
              value={signupCountryId}
              onChange={(c) => { setSignupCountry(c); dismissError(); }}
              placeholder="Select your country"
            />
            {touched.signupCountry && !signupCountry && <FieldError error="Please select your country." />}
          </div>

          {/* Email is the sole verifier and is always required. */}
          <AuthTextField
            id="signup-email"
            fieldKey="signupEmail"
            label="Email address"
            type="email"
            autoComplete="email"
            required
            value={signupData.email}
            onChange={handleEmailChange}
            onBlur={() => markTouched('signupEmail')}
            placeholder="you@company.com"
            minLength={5}
            maxLength={254}
            error={fieldErrors.signupEmail}
            hint={fieldHints.signupEmail}
            showError={touched.signupEmail}
            spaceWarning={spaceWarning.email}
            spaceSubject="email"
          />

          {/* Phone is optional contact info (no asterisk ⇒ optional). Country
              (above) drives its dial code. */}
          <div className="space-y-2" data-field="signupPhone">
            <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
              Phone number
            </label>
            <CountryPhoneInput
              size="lg"
              value={signupData.mobileNumber}
              onChange={(v) => { setSignupData((prev) => ({ ...prev, mobileNumber: v })); dismissError(); }}
              country={signupCountry}
              onCountryChange={(c) => setSignupCountry(c)}
            />
            {touched.signupPhone && <FieldError error={fieldErrors.signupPhone} />}
          </div>

          {type === 'merchant' && (
            <div className="space-y-2">
              <label htmlFor="signup-timezone" className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Timezone
              </label>
              <TimezoneSelect
                id="signup-timezone"
                value={timezone}
                onChange={setTimezone}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
              />
              <p className="text-[11px] font-medium text-slate-400">Used for order times across your dashboard, drivers, and customers. You can change this later in settings.</p>
            </div>
          )}

          <AuthPasswordInput
            id="signup-password"
            fieldKey="password"
            label="Password"
            value={password}
            onChange={handlePasswordChange}
            onBlur={() => markTouched('password')}
            autoComplete="new-password"
            required
            placeholder="Enter your password"
            errored={touched.password && !isPasswordValid}
            error="Your password doesn't meet all the requirements below."
            showError={touched.password && !isPasswordValid}
            spaceWarning={spaceWarning.password}
            minLength={8}
          />

          <AuthPasswordInput
            id="signup-confirm-password"
            fieldKey="confirmPassword"
            label="Confirm password"
            value={confirmPassword}
            onChange={handleConfirmChange}
            onBlur={() => markTouched('confirmPassword')}
            autoComplete="new-password"
            required
            placeholder="Re-enter your password"
            errored={(!!confirmPassword && !passwordsMatch) || confirmBlankAfterAttempt}
            error={fieldErrors.confirmPassword}
            showError={(!!confirmPassword && !passwordsMatch) || confirmBlankAfterAttempt}
            spaceWarning={spaceWarning.confirmPassword || spaceWarning.password}
            minLength={8}
          />

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <PasswordStrengthPanel strength={passwordStrength} password={password} />
            <div data-field="acceptTerms">
              <TermsCheckbox
                checked={acceptTerms}
                onChange={(v) => { setAcceptTerms(v); if (v) setTermsError(false); }}
              />
              {termsError && !acceptTerms && (
                <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">
                  You must agree to the Terms of service to continue.
                </p>
              )}
            </div>
          </div>

          <SubmitButton isLoading={isLoading} disabled={!hasAllRequiredContent}>Create account</SubmitButton>
        </form>

        <p className="mt-6 text-center text-sm font-medium text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-[#2548AB] transition hover:text-[#00B7D1]">Sign in</Link>
        </p>
      </AuthCard>
    </AuthPageShell>
  );
};

export default SignupView;
