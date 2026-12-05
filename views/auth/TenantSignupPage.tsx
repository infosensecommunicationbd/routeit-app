import React, { useCallback, useEffect, useRef, useState } from 'react';
import SEO from '../../components/common/SEO';
import { Link } from 'react-router-dom';
import CountrySelect from '../../components/common/CountrySelect';
import { fetchCountries, type WorldCountry } from '../../services/world';
import {
  AuthError,
  tenantRegister,
  tenantLogin,
  persistTenantAuthSession,
  sendOtp,
  verifyOtp,
  resendVerificationPublic,
} from '../../services/auth';
import { setLocale } from '../../services/i18n';
import { captureRefFromUrl, consumeStoredRef } from '../../services/referralCapture';
import { fetchTenantAuthConfig, TenantAuthConfig } from '../../services/tenant';
import { applyTenantBranding, applyTenantDocumentTitle } from '../../utils/tenantBranding';
import { resolveMerchantLogoUrl } from '../../services/settings';
import SplashLoader from '../../components/common/SplashLoader';
import TenantWorkspaceLink from '../../components/common/TenantWorkspaceLink';
import {
  AUTH_ERROR_CODES,
  describeAuthError,
  evaluatePasswordStrength,
  focusFirstInvalid,
  sanitizeEmailInput,
  sanitizeName,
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
  ErrorAlert,
  PasswordStrengthPanel,
  PhoneVerificationField,
  PhoneVerificationCard,
  SegmentedTabs,
  SubmitButton,
  TenantHeroPanel,
  TermsCheckbox,
  VerificationSentCard,
  AccountLinkedCard,
  InviteOutcomeCard,
} from './components';
import { useOtpCountdown, useSpaceWarning, useTouchedFields } from './hooks/authHooks';

interface TenantSignupPageProps {
  tenantDomain: string;
  role?: 'customer' | 'driver';
}

const TenantSignupPage: React.FC<TenantSignupPageProps> = ({ tenantDomain, role }) => {
  const roleLocked = role === 'customer' || role === 'driver';
  const [tenantConfig, setTenantConfig] = useState<TenantAuthConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState('');

  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signupData, setSignupData] = useState({ name: '', email: '', phoneNumber: '' });
  const [signupCountry, setSignupCountry] = useState<WorldCountry | null>(null);
  const signupCountryId = signupCountry?.id ?? null;
  const [selectedRole, setSelectedRole] = useState<'customer' | 'driver'>(role ?? 'customer');
  const [acceptTerms, setAcceptTerms] = useState(false);
  // Referral code — drivers refer drivers. Pre-filled from a `?ref=CODE` link
  // (the share link a driver copies from their Referrals view) so a referred
  // driver doesn't have to type it.
  const [referralCode, setReferralCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      return (new URLSearchParams(window.location.search).get('ref') ?? '').replace(/\s+/g, '');
    } catch {
      return '';
    }
  });
  const [isLoading, setIsLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitErrorCode, setSubmitErrorCode] = useState('');
  const [verificationSent, setVerificationSent] = useState<string | null>(null);
  // Sign-up attached an identity that already existed rather than creating
  // one. Previously this happened silently whenever the supplied password
  // matched, so a person who typed an already-registered email was told
  // nothing at all.
  const [linkedExisting, setLinkedExisting] = useState(false);
  // Set to the identifier when sign-up matched an account that already existed
  // and no session was issued for it. Renders AccountLinkedCard instead of
  // persisting a session: registering must never sign you into an account that
  // predates the form you just submitted.
  const [linkedAccountIdentifier, setLinkedAccountIdentifier] = useState<string | null>(null);
  // Set to the phone number when a phone-only signup comes back needing SMS
  // verification (tenant has OTP configured). Renders PhoneVerificationCard
  // instead of persisting a session, mirroring the email verify screen.
  const [phoneVerificationPending, setPhoneVerificationPending] = useState<string | null>(null);
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [resendError, setResendError] = useState<string | null>(null);
  // False when the account was created but the provider refused the email.
  const [verificationEmailSent, setVerificationEmailSent] = useState(true);
  // The server's wording for a repeat of a sign-up that was never verified
  // (it re-sends the link rather than creating anything), shown on the
  // verification card in place of "Account created". Null for a first sign-up.
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);
  // A refusal the server pinned on one identifier (`data.field`) and worded
  // for it — e.g. the email already holds a driver account at this store.
  // Shown under that field rather than in the form banner, and dropped as
  // soon as the field is edited.
  const [serverFieldError, setServerFieldError] = useState<{ field: 'email' | 'phone'; message: string } | null>(null);
  const { touched, markTouched, setTouched } = useTouchedFields();
  const { spaceWarning, showSpaceWarning } = useSpaceWarning();
  const formRef = useRef<HTMLFormElement | null>(null);
  const firstInputRef = useRef<HTMLInputElement | null>(null);

  const nameResult = validateName(signupData.name, { fieldLabel: 'Name' });
  const emailResultField = validateEmail(signupData.email, { required: false });
  const phoneResultField = validatePhone(signupData.phoneNumber, { required: false });
  const passwordMatchResult = validatePasswordMatch(password, confirmPassword);
  const passwordsMatch = passwordMatchResult.ok;
  // Live feedback treats a blank confirm box as "not typed yet"; submit must
  // not. See validatePasswordConfirmation.
  const passwordConfirmed = validatePasswordConfirmation(password, confirmPassword).ok;

  const fieldErrors: Record<string, string> = {};
  const fieldHints: Record<string, string> = {};
  if (signupData.name && !nameResult.ok) fieldErrors.name = nameResult.error || '';
  if (signupData.email && !emailResultField.ok) fieldErrors.email = emailResultField.error || '';
  if (emailResultField.hint) fieldHints.email = emailResultField.hint;
  if (signupData.phoneNumber && !phoneResultField.ok) fieldErrors.phone = phoneResultField.error || '';
  const confirmBlankAfterAttempt = touched.confirmPassword && !confirmPassword;
  if (confirmPassword && !passwordsMatch) fieldErrors.confirmPassword = passwordMatchResult.error || '';
  else if (confirmBlankAfterAttempt) fieldErrors.confirmPassword = 'Re-enter your password to confirm it.';
  // A format error on the same field wins: it has to be fixed first anyway.
  if (serverFieldError && !fieldErrors[serverFieldError.field]) fieldErrors[serverFieldError.field] = serverFieldError.message;

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const { otpCountdown, setOtpCountdown } = useOtpCountdown();

  const otpEnabled = tenantConfig?.otp_enabled ?? false;
  const otpChannels = tenantConfig?.otp_channels ?? [];
  const [otpChannel, setOtpChannel] = useState<'whatsapp' | 'telegram' | undefined>(undefined);
  // Effective channel: the user's pick, else the highest-priority available one.
  const effectiveChannel = otpChannel ?? otpChannels[0];
  // The resolved portal name already falls back to the business name
  // server-side; it is the name this page presents when the API sent one.
  const tenantName = tenantConfig?.branding?.portal_name || tenantConfig?.tenant_name || 'Merchant';
  const logoUrl = resolveMerchantLogoUrl(tenantConfig?.logo_url ?? null) || undefined;

  const passwordStrength = evaluatePasswordStrength(password);
  const { isValid: isPasswordValid } = passwordStrength;

  useEffect(() => {
    if (!configLoading) firstInputRef.current?.focus();
  }, [configLoading]);

  // Persist any ?ref invite code so it survives to the register submit.
  useEffect(() => { captureRefFromUrl(); }, []);

  useEffect(() => {
    setConfigLoading(true);
    fetchTenantAuthConfig(tenantDomain)
      .then((config) => { setTenantConfig(config); applyTenantBranding(config); applyTenantDocumentTitle(config); })
      .catch((err) => setConfigError(err instanceof Error ? err.message : 'Failed to load configuration'))
      .finally(() => setConfigLoading(false));
  }, [tenantDomain]);

  // The merchant fixes the operating country at registration. When the tenant
  // config carries one, this tenant's customers/drivers inherit it (locked) at
  // signup — both the country picker and the phone dial code — so they can't
  // register with another country's number. Resolve the world-table id to a
  // full WorldCountry (needed by the phone input's dial code) and pin it.
  // Legacy tenants without a country stay a free picker.
  const merchantCountryId = tenantConfig?.country_id ?? null;
  const countryLocked = merchantCountryId != null;
  useEffect(() => {
    if (merchantCountryId == null) return;
    let cancelled = false;
    void fetchCountries()
      .then((list) => {
        if (cancelled) return;
        const match = list.find((c) => c.id === merchantCountryId) ?? null;
        if (match) setSignupCountry(match);
      })
      .catch(() => { /* leave the picker free if the world list can't load */ });
    return () => { cancelled = true; };
  }, [merchantCountryId]);

  const dismissError = () => { setSubmitError(''); setSubmitErrorCode(''); };

  const clearServerFieldError = (field: 'email' | 'phone') =>
    setServerFieldError((prev) => (prev?.field === field ? null : prev));

  const handlePhoneChange = useCallback((value: string) => {
    setSignupData((prev) => ({ ...prev, phoneNumber: value }));
    setServerFieldError((prev) => (prev?.field === 'phone' ? null : prev));
    setOtpSent(false);
    setPhoneVerified(false);
    setOtpCode('');
    setOtpError('');
  }, []);

  const handleSendOtp = async () => {
    const phone = signupData.phoneNumber.trim();
    if (!phone || phone.length < 8) { setOtpError('Enter a valid phone number first.'); return; }
    setOtpLoading(true);
    setOtpError('');
    try {
      await sendOtp(phone, tenantDomain, effectiveChannel);
      setOtpSent(true);
      setOtpCountdown(60);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otpCode.length !== 6) { setOtpError('Enter the 6-digit code.'); return; }
    setOtpLoading(true);
    setOtpError('');
    try {
      await verifyOtp(signupData.phoneNumber.trim(), otpCode, tenantDomain);
      setPhoneVerified(true);
      setOtpSent(false);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setOtpLoading(false);
    }
  };

  // Post-register phone verification: confirm the SMS code (which stamps the
  // phone as verified server-side), then log the now-verified account in and
  // redirect. Used by PhoneVerificationCard for a phone-only signup that came
  // back needing verification.
  const handlePhoneVerifyAndLogin = async () => {
    const phone = phoneVerificationPending ?? signupData.phoneNumber.trim();
    if (otpCode.length !== 6) { setOtpError('Enter the 6-digit code.'); return; }
    setOtpLoading(true);
    setOtpError('');
    try {
      await verifyOtp(phone, otpCode, tenantDomain);
      const payload = await tenantLogin({ phone, password, role: selectedRole, tenantDomain });
      persistTenantAuthSession(payload);
      setLocale('en');
      window.location.assign(selectedRole === 'driver' ? '/driver/dashboard' : '/customer/dashboard');
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setOtpLoading(false);
    }
  };

  const hasName = nameResult.ok && signupData.name.trim().length > 1;
  // emailResultField is validated with { required: false }, so it reports ok for
  // an empty value — guard non-emptiness here (the strict format check already
  // lives in validateEmail, so the old inline regex was otherwise redundant).
  const hasEmail = emailResultField.ok && signupData.email.trim().length > 0;
  const hasPhone = phoneResultField.ok && signupData.phoneNumber.trim().length > 5;
  // A driver always has to give BOTH an email address and a phone number —
  // dispatch and handover depend on reaching them — so there is no sign-in
  // method to choose: the Email/Phone selector is hidden for drivers and the
  // method is pinned to email, which makes the email field required while the
  // phone is collected alongside it. A customer gets the same form when the
  // merchant has turned on "Require a phone number at customer sign-up"
  // (Settings → Authentication, `customer_phone_required` on the tenant
  // config); otherwise customers keep the either/or selector.
  const customerPhoneRequired = tenantConfig?.customer_phone_required ?? false;
  const phoneAlwaysRequired = selectedRole === 'driver' || (selectedRole === 'customer' && customerPhoneRequired);
  // Every sign-up is verified before it can sign in. A phone number alone is
  // verified by a text-message code, so the Phone option only exists where
  // this store can send one; otherwise the API refuses a phone-only sign-up
  // and the form never offers it.
  const phoneSignupAvailable = !phoneAlwaysRequired && otpEnabled;
  const effectiveAuthMethod: 'email' | 'phone' = phoneSignupAvailable ? authMethod : 'email';
  const emailRequired = effectiveAuthMethod === 'email';
  const phoneRequired = effectiveAuthMethod === 'phone' || phoneAlwaysRequired;
  // Verification is a separate question from collection: the OTP step belongs
  // to phone-based authentication only. A driver gives their number alongside
  // the email and is not asked to verify it.
  const phoneIsCredential = effectiveAuthMethod === 'phone';
  const emailValid = emailRequired ? hasEmail : true;
  const phoneValid = phoneRequired ? hasPhone : true;
  const phoneNeedsOtp = phoneIsCredential && otpEnabled && hasPhone && !phoneVerified;
  const canSubmitSignup = hasName && emailValid && phoneValid && isPasswordValid && passwordConfirmed && acceptTerms && !phoneNeedsOtp;

  const validateBeforeSubmit = (): string[] => {
    const invalid: string[] = [];
    if (!validateName(signupData.name, { fieldLabel: 'Name' }).ok) invalid.push('name');
    if (emailRequired && !validateEmail(signupData.email, { required: true }).ok) invalid.push('email');
    if (phoneRequired && !validatePhone(signupData.phoneNumber, { required: true }).ok) invalid.push('phone');
    if (!isPasswordValid) invalid.push('password');
    if (!passwordConfirmed) invalid.push('confirmPassword');
    if (!acceptTerms) invalid.push('acceptTerms');
    if (phoneNeedsOtp) invalid.push('phone');
    setTouched((prev) => ({ ...prev, name: true, email: true, phone: true, password: true, confirmPassword: true }));
    return invalid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    dismissError();
    setServerFieldError(null);

    const invalid = validateBeforeSubmit();
    if (invalid.length) {
      focusFirstInvalid(formRef.current, invalid);
      setSubmitError('Please fix the highlighted fields and try again.');
      setSubmitErrorCode(AUTH_ERROR_CODES.VALIDATION_FAILED);
      return;
    }

    setIsLoading(true);
    try {
      const result = await tenantRegister({
        name: signupData.name.trim(),
        email: emailRequired ? signupData.email.trim() || undefined : undefined,
        phone: phoneRequired && hasPhone ? signupData.phoneNumber.trim() : undefined,
        password,
        role: selectedRole,
        tenantDomain,
        // Only drivers can be referred (driver → driver). Prefer the manually
        // entered code; fall back to the code captured from the ?ref invite
        // link. Empty → undefined so nothing is sent.
        referralCode: selectedRole === 'driver'
          ? (referralCode.trim() || consumeStoredRef() || undefined)
          : undefined,
      });

      if (result.needsVerification === true) {
        if (result.verificationChannel === 'phone') {
          const target = result.phone ?? signupData.phoneNumber.trim();
          setOtpCode('');
          setOtpError('');
          setPhoneVerificationPending(target);
          // The account exists but is unverified — kick off an SMS code so the
          // user can confirm the number and finish signing in.
          void handleSendOtp();
          return;
        }
        setLinkedExisting(!!result.linkedExistingAccount);
        setVerificationEmailSent(result.emailSent !== false);
        // A repeat of an unverified sign-up lands on the same card as a first
        // one; only the lead line differs, and the server supplies it.
        setVerificationMessage(result.alreadyRegistered ? (result.message ?? null) : null);
        setVerificationSent(result.email ?? signupData.email.trim());
        return;
      }
      // The identifier already had a Routeit account. The membership was
      // attached (a matching password proved ownership), but no token comes
      // back — see TenantAuthService::register. Send them to login rather than
      // persisting an empty session. The `!result.payload.token` arm is a
      // belt-and-braces guard so a tokenless payload can never be stored.
      if (result.linkedExistingAccount || !result.payload.token) {
        setLinkedAccountIdentifier(
          signupData.email.trim() || signupData.phoneNumber.trim() || '',
        );
        return;
      }
      persistTenantAuthSession(result.payload);
      setLocale('en');
      window.location.assign(selectedRole === 'driver' ? '/driver/dashboard' : '/customer/dashboard');
    } catch (error) {
      if (error instanceof AuthError) {
        // One person holds one role per store. The server says which
        // identifier already has the other kind of account (`data.field`) and
        // words the message for it, so it goes under that field. The banner
        // below is only the fallback for a field this form is not showing.
        if (error.code === AUTH_ERROR_CODES.ACCOUNT_ROLE_CONFLICT) {
          const field = error.extra?.field === 'phone' ? 'phone' : 'email';
          if (field === 'phone' ? phoneRequired : emailRequired) {
            setServerFieldError({ field, message: describeAuthError(error.code, error.message) });
            focusFirstInvalid(formRef.current, [field]);
            return;
          }
        }
        // A disabled account: the server's wording points at the store
        // ("contact the business"), which is who can lift it. The shared copy
        // for this code sends people to support instead.
        setSubmitError(
          error.code === AUTH_ERROR_CODES.ACCOUNT_DEACTIVATED
            ? error.message
            : describeAuthError(error.code, error.message),
        );
        setSubmitErrorCode(error.code);
        if (error.code === AUTH_ERROR_CODES.EMAIL_ALREADY_EXISTS) focusFirstInvalid(formRef.current, ['email']);
        if (error.code === AUTH_ERROR_CODES.PHONE_ALREADY_EXISTS) focusFirstInvalid(formRef.current, ['phone']);
        // Cross-merchant refusals: the server says which identifier collided
        // (`data.field`), so point the person at that field.
        if (
          error.code === AUTH_ERROR_CODES.ACCOUNT_EXISTS_PASSWORD_MISMATCH
          || error.code === AUTH_ERROR_CODES.IDENTIFIER_CONFLICT
        ) {
          const field = error.extra?.field === 'phone' ? 'phone' : 'email';
          focusFirstInvalid(formRef.current, [field]);
        }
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
      await resendVerificationPublic(verificationSent, 'tenant', tenantDomain);
      setResendError(null);
      setResendState('sent');
    } catch (err) {
      setResendError(err instanceof Error ? err.message : null);
      setResendState('error');
    }
  };

  if (phoneVerificationPending) {
    return (
      <PhoneVerificationCard
        phone={phoneVerificationPending}
        otpCode={otpCode}
        onOtpChange={(v) => setOtpCode(v.replace(/\D/g, '').slice(0, 6))}
        onVerify={handlePhoneVerifyAndLogin}
        onResend={handleSendOtp}
        otpCountdown={otpCountdown}
        otpLoading={otpLoading}
        otpError={otpError}
        loginHref={`/${selectedRole}/login`}
      />
    );
  }

  if (linkedAccountIdentifier !== null) {
    return (
      <AccountLinkedCard
        identifier={linkedAccountIdentifier}
        tenantName={tenantName}
        loginHref={`/${selectedRole}/login`}
      />
    );
  }

  if (verificationSent) {
    return (
      <VerificationSentCard
        email={verificationSent}
        resendState={resendState}
        onResend={handleResend}
        loginHref={`/${selectedRole}/login`}
        linkedExistingAccount={linkedExisting}
        emailSent={verificationEmailSent}
        resendError={resendError}
        message={verificationMessage}
      />
    );
  }

  if (configLoading) return <SplashLoader />;

  if (configError) {
    return (
      <div className="brand-shell min-h-screen mesh-gradient flex items-center justify-center px-4">
        <div className="rounded-[24px] border border-slate-200 bg-white p-10 text-center shadow-lg max-w-md">
          <p className="text-sm font-semibold text-red-600">{configError}</p>
          <p className="mt-3 text-xs text-slate-500">This merchant portal may not be configured yet.</p>
        </div>
      </div>
    );
  }

  // The store is not open for business, so it takes no new customer or driver
  // accounts and the API would refuse the form. Say so up front instead of
  // letting someone fill it all in first; signing in is unaffected.
  if (tenantConfig?.accepting_signups === false) {
    return (
      <InviteOutcomeCard
        tone="notice"
        title="This store isn't taking new accounts right now"
        message="Please try again later, or contact the store."
        hint="If you already have an account, you can still sign in."
        loginHref={`/${selectedRole}/login`}
        loginLabel="Sign in"
      />
    );
  }

  return (
    <AuthPageShell>
      <SEO title="Sign up | Routeit" />
      <TenantHeroPanel
        tenantName={tenantName}
        tenantLogoUrl={logoUrl}
        headerSlot={<TenantWorkspaceLink tenantName={tenantName} logoUrl={logoUrl} className="mr-auto mb-5" />}
        heroImageSrc={tenantConfig?.branding?.hero_image_url || '/assets/Images/Services/Our%20Services%20%281%29.jpg'}
        brandColor={tenantConfig?.branding?.primary_color}
        heroImageAlt={tenantName}
        badge={selectedRole === 'driver' ? 'Driver portal' : 'Customer portal'}
        heading={<>Join <span data-no-sentence-case="true">{tenantName}</span> today.</>}
        description="Create your account to start using delivery services."
        fixedHeight
      />

      <AuthCard isLoading={isLoading}>
        <div className="h-1 w-11 rounded-full bg-brand-gradient" aria-hidden="true" />
        <p data-no-sentence-case="true" className="mt-4 text-[11px] font-black uppercase tracking-[0.2em] text-[var(--dash-accent,#2548AB)]">{tenantName}</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Create account</h2>
        <p className="mt-2 text-sm font-medium text-slate-500">Register as a {selectedRole} with <span data-no-sentence-case="true">{tenantName}</span>.</p>

        <form ref={formRef} onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {submitError && <ErrorAlert message={submitError} onDismiss={dismissError} />}
          {(submitErrorCode === AUTH_ERROR_CODES.EMAIL_ALREADY_EXISTS
            || submitErrorCode === AUTH_ERROR_CODES.ACCOUNT_EXISTS_PASSWORD_MISMATCH) && (
            <p className="text-xs font-semibold text-slate-600">
              <Link to={`/${selectedRole}/login`} className="font-black text-[var(--dash-accent,#2548AB)] hover:text-[var(--dash-accent-strong,#16295e)]">Sign in instead</Link>
              {' '}or{' '}
              <Link to={`/forgot-password?type=${selectedRole}`} className="font-black text-[var(--dash-accent,#2548AB)] hover:text-[var(--dash-accent-strong,#16295e)]">reset your password</Link>.
            </p>
          )}

          {/* Drivers — and customers where the merchant requires a number —
              give both email and phone, so there is no method to pick; other
              customers only get the choice where a phone can be verified. */}
          {phoneSignupAvailable && (
            <SegmentedTabs<'email' | 'phone'>
              value={authMethod}
              onChange={(v) => setAuthMethod(v)}
              options={[{ value: 'email', label: 'Email' }, { value: 'phone', label: 'Phone' }]}
            />
          )}

          {!roleLocked && (
            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">I am a</label>
              <SegmentedTabs<'customer' | 'driver'>
                value={selectedRole}
                onChange={(v) => setSelectedRole(v)}
                options={[{ value: 'customer', label: 'Customer' }, { value: 'driver', label: 'Driver' }]}
              />
            </div>
          )}

          <AuthTextField
            ref={firstInputRef}
            id="tenant-signup-name"
            fieldKey="name"
            label="Full name"
            type="text"
            autoComplete="name"
            required
            value={signupData.name}
            onChange={(v) => { setSignupData((prev) => ({ ...prev, name: sanitizeName(v) })); dismissError(); }}
            onBlur={() => markTouched('name')}
            placeholder="Your full name"
            minLength={2}
            maxLength={100}
            error={fieldErrors.name}
            showError={touched.name}
          />

          {/* Country sits above the contact field so picking it first
              auto-selects the matching dial code in the phone input. Locked to
              the merchant's operating country when they've set one. */}
          <div className="space-y-2" data-field="country">
            <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
              Country
              {countryLocked && (
                <span className="ml-1.5 font-medium normal-case tracking-normal text-slate-400">· set by <span data-no-sentence-case="true">{tenantName}</span></span>
              )}
            </label>
            <CountrySelect
              size="lg"
              value={signupCountryId}
              onChange={(c) => setSignupCountry(c)}
              placeholder="Select your country"
              disabled={countryLocked}
            />
          </div>

          {emailRequired && (
            <AuthTextField
              id="tenant-signup-email"
              fieldKey="email"
              label="Email address"
              type="email"
              autoComplete="email"
              required
              value={signupData.email}
              onChange={(v) => {
                if (v.includes(' ')) showSpaceWarning('email');
                setSignupData((prev) => ({ ...prev, email: sanitizeEmailInput(v) }));
                clearServerFieldError('email');
                dismissError();
              }}
              onBlur={() => markTouched('email')}
              placeholder="your@email.com"
              minLength={5}
              maxLength={254}
              error={fieldErrors.email}
              hint={fieldHints.email}
              showError={touched.email}
              spaceWarning={spaceWarning.email}
              spaceSubject="email"
            />
          )}

          {phoneRequired && (
            <PhoneVerificationField
              phone={signupData.phoneNumber}
              onPhoneChange={handlePhoneChange}
              onBlur={() => markTouched('phone')}
              required
              showError={touched.phone}
              error={fieldErrors.phone}
              // OTP belongs to phone-based sign-in. A driver giving their
              // number alongside an email address is not asked to verify it.
              otpEnabled={phoneIsCredential && otpEnabled}
              otpSent={otpSent}
              otpCode={otpCode}
              onOtpChange={(v) => setOtpCode(v.replace(/\D/g, '').slice(0, 6))}
              phoneVerified={phoneVerified}
              otpLoading={otpLoading}
              otpCountdown={otpCountdown}
              onSendOtp={handleSendOtp}
              onVerifyOtp={handleVerifyOtp}
              otpError={otpError}
              channels={otpChannels}
              channel={effectiveChannel}
              onChannelChange={setOtpChannel}
              country={signupCountry}
              onCountryChange={setSignupCountry}
              lockCountry={countryLocked}
            />
          )}

          <AuthPasswordInput
            id="tenant-signup-password"
            fieldKey="password"
            label="Password"
            value={password}
            onChange={(v) => {
              if (v.includes(' ')) showSpaceWarning('password');
              setPassword(v.replace(/\s/g, ''));
            }}
            onBlur={() => markTouched('password')}
            autoComplete="new-password"
            required
            placeholder="********"
            errored={touched.password && !isPasswordValid}
            spaceWarning={spaceWarning.password}
            minLength={8}
          />

          <AuthPasswordInput
            id="tenant-confirm-password"
            fieldKey="confirmPassword"
            label="Confirm password"
            value={confirmPassword}
            onChange={(v) => setConfirmPassword(v.replace(/\s/g, ''))}
            onBlur={() => markTouched('confirmPassword')}
            autoComplete="new-password"
            required
            placeholder="Re-enter your password"
            errored={(!!confirmPassword && !passwordsMatch) || confirmBlankAfterAttempt}
            error={fieldErrors.confirmPassword || 'Passwords do not match.'}
            showError={(!!confirmPassword && !passwordsMatch) || confirmBlankAfterAttempt}
            minLength={8}
          />

          {selectedRole === 'driver' && (
            <AuthTextField
              id="tenant-signup-referral"
              fieldKey="referralCode"
              label={<>Referral code <span className="font-normal text-slate-400">(optional)</span></>}
              type="text"
              autoComplete="off"
              value={referralCode}
              onChange={(v) => setReferralCode(v.replace(/\s+/g, ''))}
              placeholder="Paste a driver's code"
              maxLength={64}
              hint="Got a code from another driver? Enter it so they get their reward."
            />
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <PasswordStrengthPanel strength={passwordStrength} password={password} />
            <TermsCheckbox checked={acceptTerms} onChange={setAcceptTerms} prefix="I agree to the" />
          </div>

          <SubmitButton isLoading={isLoading} disabled={!canSubmitSignup}>Create account</SubmitButton>
        </form>

        <p className="mt-6 text-center text-sm font-medium text-slate-500">
          Already have an account?{' '}
          <Link to={`/${selectedRole}/login`} className="font-bold text-[var(--dash-accent,#2548AB)] transition hover:text-[var(--dash-accent-strong,#16295e)]">
            Sign in
          </Link>
        </p>
      </AuthCard>
    </AuthPageShell>
  );
};

export default TenantSignupPage;
