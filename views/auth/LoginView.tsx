import React, { useEffect, useRef, useState } from 'react';
import SEO from '../../components/common/SEO';
import { Link } from 'react-router-dom';
import { AuthError, persistAuthSession, platformAdminLogin, platformLogin, EmailNotVerifiedError } from '../../services/auth';
import { TwoFactorChallengePrompt } from './TwoFactorChallengePrompt';
import UnverifiedEmailCard from '../../components/common/UnverifiedEmailCard';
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
  AuthCenteredShell,
  AuthPageShell,
  AuthPasswordInput,
  AuthTextField,
  BrandHeroPanel,
  ErrorAlert,
  FieldError,
  LockoutBanner,
  SubmitButton,
} from './components';
import { useLockoutCountdown, useSpaceWarning, useTouchedFields } from './hooks/authHooks';
import SessionExpiredNotice from '../../components/common/SessionExpiredNotice';

interface LoginViewProps {
  type: 'user' | 'merchant';
  mode?: 'merchant' | 'admin';
  onSuccess: () => void;
}

const LoginView: React.FC<LoginViewProps> = ({ type, mode = 'merchant', onSuccess }) => {
  const [password, setPassword] = useState('');
  const [loginData, setLoginData] = useState({ email: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [, setSubmitErrorCode] = useState('');
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<string | null>(null);
  const { lockoutSeconds, setLockoutSeconds } = useLockoutCountdown();
  const { touched, markTouched, setTouched } = useTouchedFields();
  const { spaceWarning, showSpaceWarning } = useSpaceWarning();
  const formRef = useRef<HTMLFormElement | null>(null);
  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const isAdminMode = mode === 'admin';

  const accountLabel = isAdminMode ? 'SaaS Admin' : type === 'merchant' ? 'Partner' : 'User';
  const loginEmailResult = validateEmail(loginData.email, { required: false });

  const fieldErrors: Record<string, string> = {};
  const fieldHints: Record<string, string> = {};
  if (loginData.email && !loginEmailResult.ok) fieldErrors.loginEmail = loginEmailResult.error || '';
  if (loginEmailResult.hint) fieldHints.loginEmail = loginEmailResult.hint;
  if (password && password.length < 8) fieldErrors.loginPassword = 'Password must be at least 8 characters.';

  useEffect(() => {
    firstInputRef.current?.focus();
  }, [isAdminMode]);

  const dismissError = () => {
    setSubmitError('');
    setSubmitErrorCode('');
  };

  const handleEmailChange = (raw: string) => {
    if (raw.includes(' ')) showSpaceWarning('email');
    setLoginData((prev) => ({ ...prev, email: sanitizeEmailInput(raw) }));
    dismissError();
  };

  const handlePasswordChange = (raw: string) => {
    if (raw.includes(' ')) showSpaceWarning('password');
    setPassword(raw.replace(/\s/g, ''));
    dismissError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0) return;
    dismissError();
    setUnverifiedEmail(null);

    const invalid: string[] = [];
    if (!validateEmail(loginData.email, { required: true }).ok) invalid.push('loginEmail');
    if (!password) invalid.push('password');
    setTouched((prev) => ({ ...prev, loginEmail: true, password: true }));
    if (invalid.length) {
      focusFirstInvalid(formRef.current, invalid);
      setSubmitError('Please fix the highlighted fields and try again.');
      setSubmitErrorCode(AUTH_ERROR_CODES.VALIDATION_FAILED);
      return;
    }

    setIsLoading(true);
    try {
      const response = await (isAdminMode ? platformAdminLogin : platformLogin)({
        email: loginData.email.trim(),
        password,
      });
      if (response.requires_2fa && response.challenge_token) {
        setTwoFactorChallenge(response.challenge_token);
        return;
      }
      persistAuthSession(response);
      onSuccess();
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

  if (isAdminMode) {
    return (
      <AuthCenteredShell>
        <SEO title="Admin sign in | Routeit" />
        <AuthCard isLoading={isLoading}>
          <div className="text-center">
            <Link to="/" className="mb-6 inline-flex items-center rounded-[12px] p-2 transition hover:bg-slate-50">
              <img src="/assets/Main_logo.png" alt="Routeit logo" className="h-14 sm:h-16" />
            </Link>
            <h2 className="text-3xl font-bold text-slate-900">Admin sign in</h2>
            <p className="mt-2 text-sm font-medium text-slate-500">Sign in to the admin dashboard.</p>

            <SessionExpiredNotice className="mt-4 text-left" />
            <form ref={formRef} onSubmit={handleSubmit} className="mt-6 space-y-4 text-left" noValidate>
              {submitError && <ErrorAlert message={submitError} onDismiss={dismissError} />}
              <LockoutBanner seconds={lockoutSeconds} />
              <AttemptsWarning attemptsLeft={attemptsLeft} lockoutSeconds={lockoutSeconds} />

              <AuthTextField
                ref={firstInputRef}
                id="admin-login-email"
                fieldKey="loginEmail"
                label="Email address"
                type="email"
                autoComplete="email"
                required
                value={loginData.email}
                onChange={handleEmailChange}
                onBlur={() => markTouched('loginEmail')}
                placeholder="you@company.com"
                minLength={5}
                maxLength={254}
                error={fieldErrors.loginEmail}
                hint={fieldHints.loginEmail}
                showError={touched.loginEmail}
                spaceWarning={spaceWarning.email}
                spaceSubject="email"
              />

              <AuthPasswordInput
                id="admin-login-password"
                fieldKey="password"
                label="Password"
                value={password}
                onChange={handlePasswordChange}
                onBlur={() => markTouched('password')}
                required
                errored={touched.password && !password}
                spaceWarning={spaceWarning.password}
                minLength={8}
              />
              {touched.loginPassword && <FieldError error={fieldErrors.loginPassword} />}

              <div className="text-right">
                <Link
                  to="/forgot-password?type=admin"
                  className="text-xs font-black uppercase tracking-wider text-[#2548AB] transition hover:text-[#00B7D1]"
                >
                  Forgot password?
                </Link>
              </div>

              <SubmitButton isLoading={isLoading} lockoutSeconds={lockoutSeconds}>Sign in</SubmitButton>
            </form>
          </div>
        </AuthCard>
      </AuthCenteredShell>
    );
  }

  return (
    <>
    <SEO title="Sign in | Routeit" />
    <AuthPageShell>
      <BrandHeroPanel
        heading="Fast sign in for every delivery journey."
        description="Sign in to your Routeit account to track rides, manage deliveries, and access earnings from one secure dashboard."
      />

      <AuthCard isLoading={isLoading}>
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">{accountLabel} account</p>
        <h2 className="mt-2 text-3xl font-bold text-slate-900">Welcome back</h2>
        <p className="mt-2 text-sm font-medium text-slate-500">Sign in to continue with Routeit.</p>

        <SessionExpiredNotice className="mt-4" />
        <form ref={formRef} onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {submitError && <ErrorAlert message={submitError} onDismiss={dismissError} />}
          {unverifiedEmail && (
            <UnverifiedEmailCard
              email={unverifiedEmail}
              context="platform"
              onDismiss={() => setUnverifiedEmail(null)}
            />
          )}
          <LockoutBanner seconds={lockoutSeconds} />
          <AttemptsWarning attemptsLeft={attemptsLeft} lockoutSeconds={lockoutSeconds} />

          <AuthTextField
            ref={firstInputRef}
            id="merchant-login-email"
            fieldKey="loginEmail"
            label="Email address"
            type="email"
            autoComplete="email"
            required
            value={loginData.email}
            onChange={handleEmailChange}
            onBlur={() => markTouched('loginEmail')}
            placeholder="you@company.com"
            minLength={5}
            maxLength={254}
            error={fieldErrors.loginEmail}
            hint={fieldHints.loginEmail}
            showError={touched.loginEmail}
            spaceWarning={spaceWarning.email}
            spaceSubject="email"
          />

          <AuthPasswordInput
            id="merchant-login-password"
            fieldKey="password"
            label="Password"
            value={password}
            onChange={handlePasswordChange}
            onBlur={() => markTouched('password')}
            required
            errored={touched.password && !password}
            error={fieldErrors.loginPassword}
            showError={touched.password}
            spaceWarning={spaceWarning.password}
            minLength={8}
          />

          <div className="text-right">
            <Link
              to={`/forgot-password?type=${type}`}
              className="text-xs font-black uppercase tracking-wider text-[#2548AB] transition hover:text-[#00B7D1]"
            >
              Forgot password?
            </Link>
          </div>

          <SubmitButton isLoading={isLoading} lockoutSeconds={lockoutSeconds}>Sign in</SubmitButton>
        </form>

        <p className="mt-6 text-center text-sm font-medium text-slate-500">
          New here?{' '}
          <Link to="/signup" className="font-bold text-[#2548AB] transition hover:text-[#00B7D1]">
            Create account
          </Link>
        </p>
      </AuthCard>

    </AuthPageShell>
    <TwoFactorChallengePrompt
      open={!!twoFactorChallenge}
      challengeToken={twoFactorChallenge ?? ''}
      context="platform"
      onCancel={() => setTwoFactorChallenge(null)}
      onVerified={(payload) => {
        persistAuthSession(payload as Parameters<typeof persistAuthSession>[0]);
        onSuccess();
      }}
    />
    </>
  );
};

export default LoginView;
