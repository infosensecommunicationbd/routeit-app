import React, { useEffect, useState } from 'react';
import SEO from '../../components/common/SEO';
import { Link, useLocation } from 'react-router-dom';
import {
  AuthError,
  tenantForgotPassword,
  tenantResetPassword,
  platformForgotPassword,
  platformResetPassword,
} from '../../services/auth';
import { fetchTenantAuthConfig, TenantAuthConfig } from '../../services/tenant';
import { applyTenantBranding, applyTenantDocumentTitle } from '../../utils/tenantBranding';
import { useCountryIso2 } from '../../utils/useMerchantCountry';
import {
  describeAuthError,
  evaluatePasswordStrength,
  sanitizeEmailInput,
  validateEmail,
  validatePhone,
} from '../../utils/authValidation';
import { AuthCard, AuthCenteredShell, SegmentedTabs } from './components';
import { useOtpCountdown, useSpaceWarning, useTouchedFields } from './hooks/authHooks';
import SuccessStep from './forgotPassword/SuccessStep';
import EmailSentStep from './forgotPassword/EmailSentStep';
import OtpStep from './forgotPassword/OtpStep';
import InputStep from './forgotPassword/InputStep';
import SmsFlow from './forgotPassword/SmsFlow';

interface ForgotPasswordViewProps {
  tenantDomain?: string;
}

type FlowStep = 'input' | 'otp' | 'email_sent' | 'success';

const ForgotPasswordView: React.FC<ForgotPasswordViewProps> = ({ tenantDomain }) => {
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const type = query.get('type') || 'merchant';
  const isAdmin = type === 'admin';
  // Merchant password reset is email-only (mirrors the email-only merchant
  // sign-in). Phone reset stays available to customers/drivers on the tenant
  // subdomain — it is gated off only for the merchant flow.
  const isMerchant = type === 'merchant';
  const backLink = type === 'admin' ? '/admin/login' : type === 'customer' ? '/customer/login' : type === 'driver' ? '/driver/login' : '/login';

  const [tenantConfig, setTenantConfig] = useState<TenantAuthConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(!!tenantDomain);

  // Top-level channel: which password-reset endpoint family to use.
  //   'email' → existing email/phone-OTP flow (platform + tenant /auth/forgot-password).
  //   'sms'   → new tenant-only SMS flow (/auth/tenant/forgot-password/sms).
  // Defaults to 'sms' on tenant subdomains because customers/drivers usually
  // only have a phone, not an email. Hidden on admin and merchant (both keep
  // email-only).
  const [channel, setChannel] = useState<'email' | 'sms'>(tenantDomain && !isAdmin && !isMerchant ? 'sms' : 'email');

  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<FlowStep>('input');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { touched, markTouched } = useTouchedFields();
  const { spaceWarning, showSpaceWarning } = useSpaceWarning();

  const [otpCode, setOtpCode] = useState('');
  const { otpCountdown, setOtpCountdown } = useOtpCountdown();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const passwordStrength = evaluatePasswordStrength(newPassword);
  const { isValid: isPasswordValid } = passwordStrength;

  const emailValidation = validateEmail(email, { required: false });
  const phoneValidation = validatePhone(phone, { required: false });
  const emailError = email && !emailValidation.ok ? emailValidation.error || '' : '';
  const emailHint = emailValidation.hint;
  const phoneError = phone && !phoneValidation.ok ? phoneValidation.error || '' : '';

  useEffect(() => {
    if (!tenantDomain) return;
    fetchTenantAuthConfig(tenantDomain)
      .then((config) => {
        setTenantConfig(config);
        applyTenantBranding(config);
        applyTenantDocumentTitle(config);
        // Do NOT default `method` to 'phone' here. On tenant subdomains the
        // Email/SMS channel toggle owns the phone path (the SMS tab), so the
        // Email tab must stay on the email method — otherwise selecting "Email"
        // as the recovery channel would still render a phone-number field.
      })
      .catch(() => {})
      .finally(() => setConfigLoading(false));
  }, [tenantDomain]);

  const isTenantPhoneFlow = !!tenantDomain && !isMerchant && !!tenantConfig?.allow_phone_login;

  const describeError = (err: unknown, fallback: string) =>
    err instanceof AuthError ? describeAuthError(err.code, err.message) : err instanceof Error ? err.message : fallback;

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    markTouched(method);

    if (method === 'email') {
      const r = validateEmail(email, { required: true });
      if (!r.ok) { setError(r.error || 'Please enter a valid email address.'); return; }
    } else {
      const r = validatePhone(phone, { required: true });
      if (!r.ok) { setError(r.error || 'Please enter a valid phone number.'); return; }
    }

    setIsLoading(true);
    try {
      const send = tenantDomain
        ? () => tenantForgotPassword({
            email: method === 'email' ? email.trim() : undefined,
            phone: method === 'phone' ? phone.trim() : undefined,
            tenantDomain,
          })
        : () => platformForgotPassword({
            email: method === 'email' ? email.trim() : undefined,
            phone: method === 'phone' ? phone.trim() : undefined,
          });
      const result = await send();
      if (result.method === 'phone') {
        setStep('otp');
        setOtpCountdown(60);
      } else {
        setStep('email_sent');
      }
    } catch (err) {
      setError(describeError(err, 'Failed to send reset request.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetWithOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (otpCode.length !== 6) { setError('Please enter the 6-digit code.'); return; }
    if (!isPasswordValid) { setError('Password does not meet requirements.'); return; }
    if (newPassword !== confirmPassword) { setError('Passwords do not match.'); return; }

    setIsLoading(true);
    try {
      if (tenantDomain) {
        await tenantResetPassword({ phone: phone.trim(), code: otpCode, password: newPassword, tenantDomain });
      } else {
        await platformResetPassword({ phone: phone.trim(), code: otpCode, password: newPassword });
      }
      setStep('success');
    } catch (err) {
      setError(describeError(err, 'Failed to reset password.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (otpCountdown > 0) return;
    setError('');
    setIsLoading(true);
    try {
      if (tenantDomain) {
        await tenantForgotPassword({ phone: phone.trim(), tenantDomain });
      } else {
        await platformForgotPassword({ phone: phone.trim() });
      }
      setOtpCountdown(60);
      setOtpCode('');
    } catch (err) {
      setError(describeError(err, 'Failed to resend code.'));
    } finally {
      setIsLoading(false);
    }
  };

  // On a merchant portal the dial code opens on that merchant's country,
  // taken from the tenant config since nobody is signed in during a reset.
  // This hook MUST stay above the configLoading early return below: it
  // calls useState/useEffect internally, and hooks cannot run on only
  // some renders. While the config loads it receives null and resolves
  // nothing — exactly the "id arrives late" case it is built for. When
  // it sat below the early return, the first tenant render skipped it
  // and the post-config render called extra hooks, which crashed the
  // page to blank white (the real cause behind the round-3 #50/#51
  // "forgot password page does not load" reports).
  const merchantIso2 = useCountryIso2(tenantConfig?.country_id ?? null);

  if (configLoading) {
    return (
      <div className="brand-shell min-h-screen mesh-gradient flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-300 border-t-[#00B7D1]" />
      </div>
    );
  }

  // The resolved portal name already falls back to the business name
  // server-side; it is the name this page presents when the API sent one.
  const tenantName = tenantConfig?.branding?.portal_name || tenantConfig?.tenant_name || 'Routeit';

  // Phone reset is tenant-only AND only when the merchant has phone verification
  // enabled with a working channel (`otp_enabled`). The merchant's own reset
  // flow, admin, and main-domain users, plus tenants with phone verification
  // off, stay email-only with no toggle — so the merchant sign-in surface is
  // email-only end to end, and customers can't hit a phone-reset path the
  // tenant hasn't actually enabled.
  const showChannelToggle = !!tenantDomain && !isAdmin && !isMerchant && !!tenantConfig?.otp_enabled;

  return (
    <AuthCenteredShell>
      <SEO title="Forgot password | Routeit" />
      <AuthCard isLoading={isLoading}>
        <div className="text-center">
          <Link to="/" className="mb-6 inline-flex items-center rounded-[12px] p-2 transition hover:bg-slate-50">
            <img src="/assets/Main_logo.png" alt="Routeit logo" className="h-14 sm:h-16" />
          </Link>

          {showChannelToggle && step === 'input' && (
            <div className="mb-5">
              <SegmentedTabs<'email' | 'sms'>
                value={channel}
                onChange={setChannel}
                options={[{ value: 'email', label: 'Email' }, { value: 'sms', label: 'Phone' }]}
              />
            </div>
          )}

          {channel === 'sms' && showChannelToggle ? (
            <SmsFlow backLink={backLink} merchantIso2={merchantIso2} tenantDomain={tenantDomain} />
          ) : (
            <>
          {step === 'success' && <SuccessStep backLink={backLink} />}

          {step === 'email_sent' && (
            <EmailSentStep
              email={email}
              backLink={backLink}
              onTryDifferent={() => { setStep('input'); setEmail(''); }}
            />
          )}

          {step === 'otp' && (
            <OtpStep
              phone={phone}
              isLoading={isLoading}
              error={error}
              onClearError={() => setError('')}
              otpCode={otpCode}
              onOtpChange={(v) => { setOtpCode(v); setError(''); }}
              otpCountdown={otpCountdown}
              onResend={handleResendOtp}
              newPassword={newPassword}
              onPasswordChange={(v) => {
                if (v.includes(' ')) showSpaceWarning('newPassword');
                setNewPassword(v.replace(/\s/g, ''));
                setError('');
              }}
              confirmPassword={confirmPassword}
              onConfirmChange={(v) => {
                if (v.includes(' ')) showSpaceWarning('confirmPassword');
                setConfirmPassword(v.replace(/\s/g, ''));
                setError('');
              }}
              spaceWarning={spaceWarning.newPassword || spaceWarning.confirmPassword}
              isPasswordValid={isPasswordValid}
              strength={passwordStrength}
              onSubmit={handleResetWithOtp}
              onBack={() => { setStep('input'); setOtpCode(''); setNewPassword(''); setConfirmPassword(''); setError(''); }}
            />
          )}

          {step === 'input' && (
            <InputStep
              merchantIso2={merchantIso2}
              method={method}
              setMethod={setMethod}
              email={email}
              phone={phone}
              onEmailChange={(v) => {
                if (v.includes(' ')) showSpaceWarning('email');
                setEmail(sanitizeEmailInput(v));
                setError('');
              }}
              onPhoneChange={(v) => { setPhone(v); setError(''); }}
              spaceWarning={spaceWarning.email}
              touched={touched}
              onBlurEmail={() => markTouched('email')}
              emailError={emailError}
              emailHint={emailHint}
              phoneError={phoneError}
              isAdmin={isAdmin}
              isTenant={!!tenantDomain}
              isTenantPhoneFlow={isTenantPhoneFlow}
              tenantName={tenantName}
              error={error}
              onClearError={() => setError('')}
              isLoading={isLoading}
              onSubmit={handleSendReset}
              backLink={backLink}
            />
          )}
            </>
          )}
        </div>
      </AuthCard>
    </AuthCenteredShell>
  );
};

export default ForgotPasswordView;
