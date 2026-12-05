import React, { useEffect, useRef, useState } from 'react';
import SEO from '../../components/common/SEO';
import { Link } from 'react-router-dom';
import {
  AuthError,
  tenantMerchantLogin,
  persistTenantAuthSession,
  WrongWorkspaceError,
  EmailNotVerifiedError,
  type TenantAuthPayload,
} from '../../services/auth';
import { TwoFactorChallengePrompt } from './TwoFactorChallengePrompt';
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
} from '../../utils/authValidation';
import {
  AttemptsWarning,
  AuthCard,
  AuthPasswordInput,
  AuthTextField,
  ErrorAlert,
  LockoutBanner,
  SubmitButton,
} from './components';
import { useLockoutCountdown, useSsoSelfHeal, useTouchedFields } from './hooks/authHooks';
import SessionExpiredNotice from '../../components/common/SessionExpiredNotice';

interface MerchantLoginPageProps {
  tenantDomain: string;
}

const MerchantLoginPage: React.FC<MerchantLoginPageProps> = ({ tenantDomain }) => {
  // If a merchant landed here still holding a valid `.routeit.live` SSO cookie
  // (e.g. the boot-time exchange missed on a transient blip), silently recover
  // the session instead of forcing a re-login. Merchant-only by construction.
  const ssoHealing = useSsoSelfHeal(tenantDomain);

  const [tenantConfig, setTenantConfig] = useState<TenantAuthConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState('');

  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [, setSubmitErrorCode] = useState('');
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [wrongWorkspace, setWrongWorkspace] = useState<{ domain: string; name?: string } | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<string | null>(null);
  const { lockoutSeconds, setLockoutSeconds } = useLockoutCountdown();
  const { touched, markTouched, setTouched } = useTouchedFields();
  const formRef = useRef<HTMLFormElement | null>(null);
  const firstInputRef = useRef<HTMLInputElement | null>(null);

  // The resolved portal name already falls back to the business name
  // server-side; it is the name this page presents when the API sent one.
  const tenantName = tenantConfig?.branding?.portal_name || tenantConfig?.tenant_name || 'Merchant';
  const logoUrl = resolveMerchantLogoUrl(tenantConfig?.logo_url ?? null) || undefined;

  const emailResult = validateEmail(email, { required: false });
  const fieldErrors: Record<string, string> = {};
  const fieldHints: Record<string, string> = {};
  if (email && !emailResult.ok) fieldErrors.email = emailResult.error || '';
  if (emailResult.hint) fieldHints.email = emailResult.hint;
  if (password && password.length < 8) fieldErrors.password = 'Password must be at least 8 characters.';

  useEffect(() => {
    if (!configLoading) firstInputRef.current?.focus();
  }, [configLoading]);

  useEffect(() => {
    setConfigLoading(true);
    fetchTenantAuthConfig(tenantDomain)
      .then((config) => { setTenantConfig(config); applyTenantBranding(config); applyTenantDocumentTitle(config); })
      .catch((err) => setConfigError(err instanceof Error ? err.message : 'Failed to load configuration'))
      .finally(() => setConfigLoading(false));
  }, [tenantDomain]);

  const dismissError = () => { setSubmitError(''); setSubmitErrorCode(''); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;
    dismissError();
    setWrongWorkspace(null);
    setUnverifiedEmail(null);

    const invalid: string[] = [];
    if (!validateEmail(email, { required: true }).ok) invalid.push('email');
    if (!password) invalid.push('password');
    setTouched((prev) => ({ ...prev, email: true, password: true }));
    if (invalid.length) {
      focusFirstInvalid(formRef.current, invalid);
      setSubmitError('Please fix the highlighted fields and try again.');
      setSubmitErrorCode(AUTH_ERROR_CODES.VALIDATION_FAILED);
      return;
    }

    setIsLoading(true);
    try {
      const response = await tenantMerchantLogin({
        email: email.trim(),
        password,
        tenantDomain,
      });
      if (response.requires_2fa && response.challenge_token) {
        setTwoFactorChallenge(response.challenge_token);
        return;
      }
      // CRITICAL: do NOT override `role` here. The previous behaviour
      // hard-coded `role: 'merchant'` which let a non-merchant token
      // through the localStorage layer and into the dashboard — the
      // backend's actor scope on the token would still 403 every API
      // call, but the user would briefly see a broken merchant UI.
      // Trust the backend response. `tenantMerchantLogin` already
      // throws if the user isn't an owner on this tenant.
      if (response.role !== 'merchant') {
        setSubmitError('This email is not a merchant on this workspace. Please use the customer or driver sign-in.');
        setSubmitErrorCode(AUTH_ERROR_CODES.INVALID_CREDENTIALS);
        return;
      }
      persistTenantAuthSession(response);
      window.location.assign('/dashboard');
    } catch (error) {
      if (error instanceof EmailNotVerifiedError) {
        setUnverifiedEmail(error.email);
      } else if (error instanceof WrongWorkspaceError) {
        setWrongWorkspace({ domain: error.correctDomain, name: error.correctName });
      } else if (error instanceof AuthError) {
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

  // Keep the splash up while a silent SSO recovery is in flight so the login
  // form never flashes before the auto-redirect to the dashboard.
  if (ssoHealing || configLoading) return <SplashLoader />;

  if (configError) {
    return (
      <div className="min-h-screen mesh-gradient flex items-center justify-center px-4">
        <div className="rounded-[24px] border border-slate-200 bg-white p-10 text-center shadow-lg max-w-md">
          <p className="text-sm font-semibold text-red-600">{configError}</p>
          <p className="mt-3 text-xs text-slate-500">This merchant portal may not be configured yet.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen mesh-gradient px-4 py-6 sm:py-8 lg:py-10">
      <SEO title="Sign in | Routeit" />
      <div className="mx-auto w-full max-w-md">
        <AuthCard isLoading={isLoading}>
          <div className="text-center">
            <TenantWorkspaceLink tenantName={tenantName} logoUrl={logoUrl} className="mr-auto mb-5" />
            <h2 className="mt-2 text-3xl font-bold text-slate-900">Merchant sign in</h2>
            <p className="mt-2 text-sm font-medium text-slate-500">Sign in to manage <span data-no-sentence-case="true">{tenantName}</span>.</p>
          </div>

          {wrongWorkspace && <WrongWorkspaceBanner workspace={wrongWorkspace} />}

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

            <AuthTextField
              ref={firstInputRef}
              id="merchant-tenant-email"
              fieldKey="email"
              label="Email address"
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={(v) => { setEmail(sanitizeEmailInput(v)); dismissError(); }}
              onBlur={() => markTouched('email')}
              placeholder="you@company.com"
              maxLength={254}
              error={fieldErrors.email}
              hint={fieldHints.email}
              showError={touched.email}
            />

            <AuthPasswordInput
              id="merchant-tenant-password"
              fieldKey="password"
              label="Password"
              value={password}
              onChange={(v) => { setPassword(v.replace(/\s/g, '')); dismissError(); }}
              onBlur={() => markTouched('password')}
              required
              errored={touched.password && (!password || !!fieldErrors.password)}
              error={fieldErrors.password}
              showError={touched.password}
              minLength={8}
            />

            <div className="text-right">
              <Link to="/forgot-password" className="text-xs font-black uppercase tracking-wider text-[#2548AB] transition hover:text-[#00B7D1]">
                Forgot password?
              </Link>
            </div>

            <SubmitButton isLoading={isLoading} lockoutSeconds={lockoutSeconds}>Sign in</SubmitButton>
          </form>

          <p className="mt-6 text-center text-xs font-medium text-slate-400">
            Not a merchant? Use the{' '}
            <Link to="/customer/login" className="font-bold text-slate-500 transition hover:text-[#2548AB]">customer</Link>
            {' or '}
            <Link to="/driver/login" className="font-bold text-slate-500 transition hover:text-[#2548AB]">driver</Link>
            {' portal.'}
          </p>
        </AuthCard>
      </div>

      <TwoFactorChallengePrompt
        open={!!twoFactorChallenge}
        challengeToken={twoFactorChallenge ?? ''}
        context="tenant"
        tenantDomain={tenantDomain}
        onCancel={() => setTwoFactorChallenge(null)}
        onVerified={(payload) => {
          // Mirror the non-2FA path: trust the backend's role, never
          // hard-code `role: 'merchant'`. Injecting the role here would
          // drop a non-merchant token into localStorage and flash a
          // broken merchant UI while every API call 403s.
          const verified = payload as TenantAuthPayload;
          if (verified.role !== 'merchant') {
            setTwoFactorChallenge(null);
            setSubmitError('This email is not a merchant on this workspace. Please use the customer or driver sign-in.');
            setSubmitErrorCode(AUTH_ERROR_CODES.INVALID_CREDENTIALS);
            return;
          }
          persistTenantAuthSession(verified);
          window.location.assign('/dashboard');
        }}
      />
    </div>
  );
};

const WrongWorkspaceBanner: React.FC<{ workspace: { domain: string; name?: string } }> = ({ workspace }) => {
  const correctUrl = `${window.location.protocol}//${workspace.domain}/login`;
  return (
    <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-bold text-amber-900">This is not your workspace</p>
      <p className="mt-1 text-xs font-semibold text-amber-800">
        You are the owner of{workspace.name ? ` ${workspace.name}` : ''} at:
      </p>
      <a
        href={correctUrl}
        className="mt-3 block truncate rounded-lg bg-white px-3 py-2 text-sm font-black text-[#2548AB] ring-1 ring-amber-300 transition hover:text-[#00B7D1]"
      >
        {workspace.domain}
      </a>
      <button
        type="button"
        onClick={() => window.location.assign(correctUrl)}
        className="mt-3 w-full rounded-lg bg-slate-900 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-800"
      >
        Go to my workspace
      </button>
    </div>
  );
};

export default MerchantLoginPage;
