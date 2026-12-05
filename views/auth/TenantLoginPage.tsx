import React, { useEffect, useRef, useState } from 'react';
import SEO from '../../components/common/SEO';
import { Link } from 'react-router-dom';
import CountryPhoneInput from '../../components/common/CountryPhoneInput';
import RequiredMark from '../../components/common/RequiredMark';
import { useLockedPhoneCountryById } from '../../utils/useMerchantCountry';
import {
  AuthError,
  tenantLogin,
  persistTenantAuthSession,
  EmailNotVerifiedError,
  type TenantAuthPayload,
} from '../../services/auth';
import { TwoFactorChallengePrompt } from './TwoFactorChallengePrompt';
import { ForcedPasswordChangePrompt } from './ForcedPasswordChangePrompt';
import SessionExpiredNotice from '../../components/common/SessionExpiredNotice';
import { captureRefFromUrl } from '../../services/referralCapture';
import { fetchTenantAuthConfig, TenantAuthConfig } from '../../services/tenant';
import { applyTenantBranding, applyTenantDocumentTitle } from '../../utils/tenantBranding';
import { resolveMerchantLogoUrl } from '../../services/settings';
import UnverifiedEmailCard from '../../components/common/UnverifiedEmailCard';
import TenantWorkspaceLink from '../../components/common/TenantWorkspaceLink';
import SplashLoader from '../../components/common/SplashLoader';
import {
  AUTH_ERROR_CODES,
  describeAuthError,
  focusFirstInvalid,
  sanitizeEmailInput,
  validateEmail,
  validatePhone,
} from '../../utils/authValidation';
import {
  AttemptsWarning,
  AuthCard,
  AuthPageShell,
  AuthPasswordInput,
  AuthTextField,
  ErrorAlert,
  FieldError,
  LockoutBanner,
  SegmentedTabs,
  SubmitButton,
  TenantHeroPanel,
} from './components';
import { useLockoutCountdown, useSpaceWarning, useTouchedFields } from './hooks/authHooks';

interface TenantLoginPageProps {
  tenantDomain: string;
  /**
   * Required so a caller can't silently drop the role and have the
   * backend reject the request with "role field is required". The
   * effectiveRole derived inside the component also reads
   * useLocation() as a fallback (defence-in-depth) so any stale
   * build that omits the prop still routes the user correctly.
   */
  role: 'customer' | 'driver';
}

const DRIVER_FEATURES = [
  'View your delivery queue and optimized routes',
  'Scan packages and confirm deliveries with GPS',
  'Track your earnings and performance metrics',
] as const;

const CUSTOMER_FEATURES = [
  'Track your deliveries in real-time on a live map',
  'Manage your addresses and delivery preferences',
  'View order history and rate your delivery experience',
] as const;

const TenantLoginPage: React.FC<TenantLoginPageProps> = ({ tenantDomain, role: roleProp }) => {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  // Belt-and-suspenders: derive the effective role from the URL too so
  // a stale cached bundle or a transitional render where the prop is
  // briefly missing still sends the right value to the backend. URL
  // matches `/driver/...` → driver, anything else under tenant auth →
  // customer.
  const role: 'customer' | 'driver' = roleProp ?? (pathname.includes('/driver/') ? 'driver' : 'customer');
  const [tenantConfig, setTenantConfig] = useState<TenantAuthConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState('');

  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [password, setPassword] = useState('');
  const [loginData, setLoginData] = useState({ email: '', phoneNumber: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [, setSubmitErrorCode] = useState('');
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<string | null>(null);
  const [passwordChangeChallenge, setPasswordChangeChallenge] = useState<string | null>(null);
  const { lockoutSeconds, setLockoutSeconds } = useLockoutCountdown();
  const { touched, markTouched, setTouched } = useTouchedFields();
  const { spaceWarning, showSpaceWarning } = useSpaceWarning();
  const formRef = useRef<HTMLFormElement | null>(null);
  const firstInputRef = useRef<HTMLInputElement | null>(null);

  // The resolved portal name already falls back to the business name
  // server-side; it is the name this page presents when the API sent one.
  const tenantName = tenantConfig?.branding?.portal_name || tenantConfig?.tenant_name || 'Merchant';
  const logoUrl = resolveMerchantLogoUrl(tenantConfig?.logo_url ?? null) || undefined;
  // Nobody is signed in yet, so the merchant's country comes from the tenant
  // config rather than a session. A customer or driver signing in on their
  // merchant's portal has a number in that merchant's country by definition,
  // so the dial code is pinned to it — the same lock the sign-up page and the
  // merchant's add-driver form apply — not merely preselected.
  const merchantPhoneCountry = useLockedPhoneCountryById(tenantConfig?.country_id ?? null);

  // Phone + password sign-in exists only where the merchant has turned it on
  // (Settings → Authentication, `allow_phone_login` on the tenant config).
  // Otherwise this page is email-only: no Email/Phone tabs, and a stale
  // 'phone' choice is ignored. The forgot-password page and both apps gate on
  // the same flag; this page used to show the tabs regardless.
  const phoneLoginAllowed = tenantConfig?.allow_phone_login ?? false;
  const effectiveMethod: 'email' | 'phone' = phoneLoginAllowed ? authMethod : 'email';

  const emailResult = validateEmail(loginData.email, { required: false });
  const phoneResult = validatePhone(loginData.phoneNumber, { required: false });

  const fieldErrors: Record<string, string> = {};
  const fieldHints: Record<string, string> = {};
  if (loginData.email && !emailResult.ok) fieldErrors.email = emailResult.error || '';
  if (emailResult.hint) fieldHints.email = emailResult.hint;
  if (loginData.phoneNumber && !phoneResult.ok) fieldErrors.phone = phoneResult.error || '';
  if (password && password.length < 8) fieldErrors.password = 'Password must be at least 8 characters.';

  useEffect(() => {
    firstInputRef.current?.focus();
  }, [effectiveMethod, configLoading]);

  // Invite links land on /driver/login?ref=CODE — stash the code now so it
  // survives the click through to the signup page.
  useEffect(() => { captureRefFromUrl(); }, []);

  useEffect(() => {
    setConfigLoading(true);
    fetchTenantAuthConfig(tenantDomain)
      .then((config) => { setTenantConfig(config); applyTenantBranding(config); applyTenantDocumentTitle(config); })
      .catch((err) => setConfigError(err instanceof Error ? err.message : 'Failed to load configuration'))
      .finally(() => setConfigLoading(false));
  }, [tenantDomain]);

  const dismissError = () => { setSubmitError(''); setSubmitErrorCode(''); };
  const dashboardTarget = role === 'driver' ? '/driver/dashboard' : role === 'customer' ? '/customer/dashboard' : '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;
    dismissError();
    setUnverifiedEmail(null);

    const invalid: string[] = [];
    if (effectiveMethod === 'email') {
      if (!validateEmail(loginData.email, { required: true }).ok) invalid.push('email');
    } else {
      if (!validatePhone(loginData.phoneNumber, { required: true }).ok) invalid.push('phone');
    }
    if (!password) invalid.push('password');
    setTouched((prev) => ({ ...prev, email: true, phone: true, password: true }));
    if (invalid.length) {
      focusFirstInvalid(formRef.current, invalid);
      setSubmitError('Please fix the highlighted fields and try again.');
      setSubmitErrorCode(AUTH_ERROR_CODES.VALIDATION_FAILED);
      return;
    }

    setIsLoading(true);
    try {
      const response = await tenantLogin({
        email: effectiveMethod === 'email' ? loginData.email.trim() : undefined,
        phone: effectiveMethod === 'phone' ? loginData.phoneNumber.trim() : undefined,
        password,
        tenantDomain,
        role,
      });
      if (response.requires_2fa && response.challenge_token) {
        setTwoFactorChallenge(response.challenge_token);
        return;
      }
      // Temporary-password holders: the login response carries no session
      // token, only a challenge token confined to the change-password
      // endpoint. Show the forced-change prompt; its exchange returns the
      // real session payload. Must run before the role check below — the
      // challenge payload has no `role` field.
      if (response.must_change_password && response.challenge_token) {
        setPasswordChangeChallenge(response.challenge_token);
        return;
      }
      // Defence in depth — backend already filters by role, but if a
      // stale build is still in production this guard refuses to drop
      // a wrong-role session into localStorage. The user gets a clear
      // error instead of a silent redirect to the wrong portal.
      if (response.role !== role) {
        setSubmitError(`This email is not registered as a ${role} on this workspace.`);
        setSubmitErrorCode(AUTH_ERROR_CODES.INVALID_CREDENTIALS);
        return;
      }
      persistTenantAuthSession(response);
      window.location.assign(dashboardTarget);
    } catch (error) {
      if (error instanceof EmailNotVerifiedError) {
        setUnverifiedEmail(error.email);
        return;
      }
      if (error instanceof AuthError) {
        setSubmitError(describeAuthError(error.code, error.message, error.retryAfter));
        setSubmitErrorCode(error.code);
        if (error.code === AUTH_ERROR_CODES.ACCOUNT_LOCKED && error.retryAfter) {
          setLockoutSeconds(error.retryAfter);
        }
        const remaining = (error.extra as { attempts_remaining?: number } | undefined)?.attempts_remaining;
        if (typeof remaining === 'number') setAttemptsLeft(remaining);
        if (error.code === AUTH_ERROR_CODES.INVALID_CREDENTIALS) {
          focusFirstInvalid(formRef.current, ['password']);
        }
      } else {
        setSubmitError(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (configLoading) return <SplashLoader />;

  if (configError) {
    return (
      <div className="brand-shell min-h-screen mesh-gradient flex items-center justify-center px-4">
        <div className="rounded-[24px] border border-slate-200 bg-white p-10 text-center shadow-lg max-w-md">
          <p className="text-sm font-semibold text-red-600">{configError}</p>
          <p className="mt-3 text-xs text-slate-500">This merchant portal may not be configured yet. Contact your merchant administrator.</p>
        </div>
      </div>
    );
  }

  const roleLabel = role === 'driver' ? 'Driver' : role === 'customer' ? 'Customer' : '';
  const heading = role === 'driver' ? 'Driver sign in' : role === 'customer' ? 'Customer sign in' : 'Sign in';
  // The merchant's name keeps its own capitalisation ("Sochenda LLC") inside
  // these sentences — the app-wide sentence-case pass would lowercase it.
  const tenantNameNode = <span data-no-sentence-case="true">{tenantName}</span>;
  const subtitle = role === 'driver'
    ? 'Access your delivery queue, routes, and earnings.'
    : role === 'customer'
    ? 'Track your orders, manage deliveries, and more.'
    : <>Sign in to continue with {tenantNameNode}.</>;
  const signupPath = role ? `/${role}/register` : '/customer/register';
  const heroText = role === 'driver' ? <>Start delivering with {tenantNameNode}.</> : <>Welcome back to {tenantNameNode}.</>;
  const heroSubtext = role === 'driver'
    ? 'Sign in to your driver account to manage deliveries, view your route, and track your earnings.'
    : role === 'customer'
    ? 'Sign in to your account to track orders, manage addresses, and view delivery status.'
    : 'Sign in to your account to access deliveries, orders, and more.';
  const heroFeatures = role === 'driver' ? DRIVER_FEATURES : role === 'customer' ? CUSTOMER_FEATURES : undefined;

  return (
    <>
    <SEO title="Sign in | Routeit" />
    <AuthPageShell>
      <TenantHeroPanel
        tenantName={tenantName}
        tenantLogoUrl={logoUrl}
        headerSlot={<TenantWorkspaceLink tenantName={tenantName} logoUrl={logoUrl} className="mr-auto mb-5" />}
        heroImageSrc={tenantConfig?.branding?.hero_image_url || '/assets/Images/Services/Our%20Services%20%281%29.jpg'}
        brandColor={tenantConfig?.branding?.primary_color}
        heroImageAlt={tenantName}
        badge={roleLabel ? `${roleLabel} portal` : 'Portal'}
        heading={heroText}
        description={heroSubtext}
        features={heroFeatures}
      />

      <AuthCard isLoading={isLoading}>
        <div className="text-center">
          <div className="mx-auto h-1 w-11 rounded-full bg-brand-gradient" aria-hidden="true" />
          <h2 className="mt-4 text-3xl font-bold text-slate-900">{heading}</h2>
          <p className="mt-2 text-sm font-medium text-slate-500">{subtitle}</p>
        </div>

        <SessionExpiredNotice className="mt-4" />
        <form ref={formRef} onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {submitError && <ErrorAlert message={submitError} onDismiss={dismissError} />}
          {unverifiedEmail && (
            <UnverifiedEmailCard
              email={unverifiedEmail}
              context="tenant"
              tenantDomain={tenantDomain}
              onDismiss={() => setUnverifiedEmail(null)}
            />
          )}
          <LockoutBanner seconds={lockoutSeconds} />
          <AttemptsWarning attemptsLeft={attemptsLeft} lockoutSeconds={lockoutSeconds} />

          {phoneLoginAllowed && (
            <SegmentedTabs<'email' | 'phone'>
              value={authMethod}
              onChange={(v) => setAuthMethod(v)}
              options={[{ value: 'email', label: 'Email' }, { value: 'phone', label: 'Phone' }]}
            />
          )}

          {effectiveMethod === 'email' ? (
            <AuthTextField
              ref={firstInputRef}
              id="tenant-login-email"
              fieldKey="email"
              label="Email address"
              type="email"
              name="email"
              autoComplete="username"
              required
              value={loginData.email}
              onChange={(v) => {
                if (v.includes(' ')) showSpaceWarning('email');
                setLoginData((prev) => ({ ...prev, email: sanitizeEmailInput(v) }));
                dismissError();
              }}
              onBlur={() => markTouched('email')}
              placeholder="you@company.com"
              minLength={5}
              maxLength={254}
              error={fieldErrors.email}
              hint={fieldHints.email}
              showError={touched.email}
              spaceWarning={spaceWarning.email}
              spaceSubject="email"
            />
          ) : (
            <div className="space-y-2" data-field="phone">
              <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Phone number<RequiredMark /></label>
              <CountryPhoneInput
                {...merchantPhoneCountry}
                required
                size="lg"
                value={loginData.phoneNumber}
                onChange={(v) => { setLoginData((prev) => ({ ...prev, phoneNumber: v })); dismissError(); }}
              />
              {touched.phone && <FieldError error={fieldErrors.phone} />}
            </div>
          )}

          <AuthPasswordInput
            id="tenant-login-password"
            fieldKey="password"
            label="Password"
            value={password}
            onChange={(v) => {
              if (v.includes(' ')) showSpaceWarning('password');
              setPassword(v.replace(/\s/g, ''));
              dismissError();
            }}
            onBlur={() => markTouched('password')}
            required
            errored={touched.password && !password}
            error={fieldErrors.password}
            showError={touched.password}
            spaceWarning={spaceWarning.password}
            minLength={8}
          />

          <div className="text-right">
            <Link to={`/forgot-password?type=${role}`} className="text-xs font-black uppercase tracking-wider text-[var(--dash-accent,#2548AB)] transition hover:text-[var(--dash-accent-strong,#16295e)]">
              Forgot password?
            </Link>
          </div>

          <SubmitButton isLoading={isLoading} lockoutSeconds={lockoutSeconds}>Sign in</SubmitButton>
        </form>

        {/* Same wording as the Routeit Go / Routeit Driver apps. */}
        <p className="mt-6 text-center text-sm font-medium text-slate-500">
          New here?{' '}
          <Link to={signupPath} className="font-bold text-[var(--dash-accent,#2548AB)] transition hover:text-[var(--dash-accent-strong,#16295e)]">Create account</Link>
        </p>

        {role && (
          <p className="mt-3 text-center text-xs font-medium text-slate-400">
            {role === 'driver' ? 'Not a driver? ' : 'Not a customer? '}
            <Link to={role === 'driver' ? '/customer/login' : '/driver/login'} className="font-bold text-slate-500 transition hover:text-[var(--dash-accent,#2548AB)]">
              {role === 'driver' ? 'Customer sign-in' : 'Driver sign-in'}
            </Link>
          </p>
        )}
      </AuthCard>
    </AuthPageShell>

    <TwoFactorChallengePrompt
      open={!!twoFactorChallenge}
      challengeToken={twoFactorChallenge ?? ''}
      context="tenant"
      tenantDomain={tenantDomain}
      onCancel={() => setTwoFactorChallenge(null)}
      onVerified={(payload) => {
        persistTenantAuthSession(payload as TenantAuthPayload);
        window.location.assign(dashboardTarget);
      }}
    />

    <ForcedPasswordChangePrompt
      open={!!passwordChangeChallenge}
      challengeToken={passwordChangeChallenge ?? ''}
      tenantDomain={tenantDomain}
      onCancel={() => setPasswordChangeChallenge(null)}
      onVerified={(payload) => {
        persistTenantAuthSession(payload);
        window.location.assign(dashboardTarget);
      }}
    />
    </>
  );
};

export default TenantLoginPage;
