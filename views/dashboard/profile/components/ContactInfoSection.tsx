import React, { useEffect, useMemo, useState } from 'react';
import { inputCls, labelCls, sectionIcon, sectionTitle, helpText } from '../constants';
import CountryPhoneInput from '../../../../components/common/CountryPhoneInput';
import { useMerchantPhoneCountryIso2 } from '../../../../utils/useMerchantCountry';
import { VerifyCodeModal } from '../dialogs/VerifyCodeModal';
import {
  sendEmailChangeCode, verifyEmailChange,
  sendPhoneChangeCode, verifyPhoneChange,
  type AuthUser,
} from '../../../../services/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Small verified / unverified status pill shown beside each field label. */
const StatusPill: React.FC<{ verified: boolean }> = ({ verified }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
      verified ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
    }`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${verified ? 'bg-emerald-500' : 'bg-amber-500'}`} />
    {verified ? 'Verified' : 'Unverified'}
  </span>
);

/**
 * Contact details — email + phone. Both are editable, but a change only lands
 * after the NEW value is verified: email via a 6-digit code mailed to it, phone
 * via the tenant's SMS OTP. Each field has its own "Verify & update" action that
 * appears once the value is changed; on success the parent's session is synced.
 */
export const ContactInfoSection: React.FC<{
  email: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  token: string | null;
  context: 'tenant' | 'platform';
  /** Fired with the updated user after a verified email/phone change so the
   *  parent can refresh the session + broadcast the new value. */
  onContactUpdated: (user: AuthUser) => void;
}> = ({ email, phone, emailVerified, phoneVerified, token, context, onContactUpdated }) => {
  const [emailDraft, setEmailDraft] = useState(email);
  // This is the signed-in merchant's own phone, so the dial code opens on
  // their operating country rather than a hardcoded 'us'.
  const merchantIso2 = useMerchantPhoneCountryIso2();
  const [phoneDraft, setPhoneDraft] = useState(phone);
  const [emailError, setEmailError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [emailSending, setEmailSending] = useState(false);
  const [phoneSending, setPhoneSending] = useState(false);
  const [activeModal, setActiveModal] = useState<'email' | 'phone' | null>(null);

  // Re-seed a draft whenever the persisted value changes (i.e. after a
  // successful verified update), so the field reflects the new saved value.
  useEffect(() => { setEmailDraft(email); setEmailError(''); }, [email]);
  useEffect(() => { setPhoneDraft(phone); setPhoneError(''); }, [phone]);

  const emailDirty = emailDraft.trim().toLowerCase() !== (email ?? '').trim().toLowerCase();
  const emailValid = EMAIL_RE.test(emailDraft.trim());
  const phoneDirty = phoneDraft.trim() !== (phone ?? '').trim() && phoneDraft.trim().length > 0;

  const emailDest = useMemo(() => emailDraft.trim(), [emailDraft]);

  const startEmailChange = async () => {
    if (!token) { setEmailError('Not authenticated. Please log in again.'); return; }
    if (!emailValid) { setEmailError('Enter a valid email address.'); return; }
    setEmailSending(true);
    setEmailError('');
    try {
      await sendEmailChangeCode(token, emailDest, context);
      setActiveModal('email');
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : 'Could not send the verification code.');
    } finally {
      setEmailSending(false);
    }
  };

  const startPhoneChange = async () => {
    if (!token) { setPhoneError('Not authenticated. Please log in again.'); return; }
    setPhoneSending(true);
    setPhoneError('');
    try {
      await sendPhoneChangeCode(token, phoneDraft.trim(), context);
      setActiveModal('phone');
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : 'Could not send the verification code.');
    } finally {
      setPhoneSending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center gap-2.5 border-b border-gray-100 px-5 py-3">
        <div className={sectionIcon}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" /></svg>
        </div>
        <h2 className={sectionTitle}>Contact details</h2>
      </div>

      <div className="p-5 space-y-4">
        <p className={helpText}>Used to sign in and receive important alerts. Changing your email or phone requires verifying the new value.</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Email */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className={labelCls}>Email address</label>
              <StatusPill verified={emailVerified} />
            </div>
            <input
              type="email"
              value={emailDraft}
              onChange={(e) => { setEmailDraft(e.target.value); setEmailError(''); }}
              placeholder="Enter your email"
              className={inputCls}
            />
            {emailError && <p className="mt-1 text-[11px] text-red-500">{emailError}</p>}
            {emailDirty && (
              <button
                type="button"
                onClick={startEmailChange}
                disabled={emailSending || !emailValid}
                className="mt-2 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1a3278] transition-colors disabled:opacity-60"
              >
                {emailSending ? 'Sending code…' : 'Verify & update email'}
              </button>
            )}
          </div>

          {/* Phone */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className={labelCls}>Phone number</label>
              {phone.trim() ? <StatusPill verified={phoneVerified} /> : null}
            </div>
            <CountryPhoneInput value={phoneDraft} onChange={(v) => { setPhoneDraft(v); setPhoneError(''); }} defaultCountryIso2={merchantIso2} />
            {phoneError && <p className="mt-1 text-[11px] text-red-500">{phoneError}</p>}
            {phoneDirty && (
              <button
                type="button"
                onClick={startPhoneChange}
                disabled={phoneSending}
                className="mt-2 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1a3278] transition-colors disabled:opacity-60"
              >
                {phoneSending ? 'Sending code…' : 'Verify & update phone'}
              </button>
            )}
          </div>
        </div>
      </div>

      <VerifyCodeModal
        show={activeModal === 'email'}
        title="Verify your new email"
        description={<>Enter the 6-digit code we sent to <span className="font-semibold text-gray-600">{emailDest}</span>.</>}
        onVerify={async (code) => {
          if (!token) throw new Error('Not authenticated. Please log in again.');
          const { user } = await verifyEmailChange(token, emailDest, code, context);
          onContactUpdated(user);
        }}
        onResend={async () => { if (token) await sendEmailChangeCode(token, emailDest, context); }}
        onSuccess={() => setActiveModal(null)}
        onClose={() => setActiveModal(null)}
        resendCooldown={30}
      />

      <VerifyCodeModal
        show={activeModal === 'phone'}
        title="Verify your new phone"
        description={<>Enter the 6-digit code we texted to <span className="font-semibold text-gray-600">{phoneDraft.trim()}</span>.</>}
        onVerify={async (code) => {
          if (!token) throw new Error('Not authenticated. Please log in again.');
          const { user } = await verifyPhoneChange(token, phoneDraft.trim(), code, context);
          onContactUpdated(user);
        }}
        onResend={async () => { if (token) await sendPhoneChangeCode(token, phoneDraft.trim(), context); }}
        onSuccess={() => setActiveModal(null)}
        onClose={() => setActiveModal(null)}
        resendCooldown={30}
      />
    </div>
  );
};
