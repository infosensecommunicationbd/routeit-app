import React from 'react';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { useAuthSettings } from '../hooks/useAuthSettings';
import MerchantVerificationCredentials from '../components/MerchantVerificationCredentials';

/** Display label per verification channel. */
const CHANNEL_LABELS: Record<string, string> = { whatsapp: 'WhatsApp', telegram: 'Telegram' };

/**
 * Merchant Settings -> Authentication. Self-contained: loads the tenant auth
 * settings itself (shared `useAuthSettings` hook) and toggles phone login.
 * Phone verification is delivered over platform-managed WhatsApp / Telegram
 * channels — merchants don't configure a provider here, they just enable phone
 * login; the status read-out below reflects what Routeit has set up.
 */
export const AuthenticationTab: React.FC = () => {
  const {
    authSettings,
    loading: authSettingsLoading,
    error: authSettingsError,
    saving: authSettingsSaving,
    saved: authSettingsSaved,
    togglePhoneLogin: handleTogglePhoneLogin,
    toggleCustomerPhoneRequired,
    setChannelOffered,
    saveOwnCredentials,
  } = useAuthSettings();

  // The phone-login switch changes who can sign in on the whole workspace, so
  // it waits for confirmation in the shared ConfirmDialog before saving.
  const [confirmPhoneToggle, setConfirmPhoneToggle] = React.useState(false);

  return (
  <div className="space-y-6">
    <div>
      <h3 className="text-sm font-semibold text-gray-900">Authentication settings</h3>
      <p className="text-xs text-gray-500 mt-0.5">Configure how customers and drivers sign up and sign in on your subdomain</p>
    </div>

    {authSettingsSaved && (
      <p role="status" className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-2 text-[12px] font-medium text-emerald-700">Saved</p>
    )}

    {authSettingsLoading && (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 text-center">
        <p className="text-sm text-gray-500">Loading authentication settings…</p>
      </div>
    )}

    {authSettingsError && (
      <div className="bg-white rounded-xl border border-red-200 shadow-sm p-6">
        <p className="text-sm text-red-600">{authSettingsError}</p>
      </div>
    )}

    {authSettings && (
      <>
        {/* Phone login toggle */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-50 text-[#2548AB]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Allow phone + password login</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      When enabled, customers and drivers on your subdomain can register and log in using their phone number and password.
                      When disabled, only email + password login is available.
                    </p>
                  </div>
                </div>
              </div>
              <ToggleSwitch
                checked={authSettings.allow_phone_login}
                onChange={() => setConfirmPhoneToggle(true)}
                disabled={authSettingsSaving}
                label="Allow phone login"
                className="ml-4"
              />
            </div>
          </div>
        </div>

        {/* Customer phone number at sign-up. Drivers always give one; this asks
            customers for one too. The number is collected, not verified, so it
            needs no channel and no confirmation step — it only changes who the
            sign-up form will accept from here on. */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-50 text-[#2548AB]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Require a phone number at customer sign-up</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Drivers always give a phone number when they register. Turn this on to ask customers for one too, so you can reach them about a delivery.
                      The number is saved with the account; the account is still verified by email.
                    </p>
                  </div>
                </div>
              </div>
              <ToggleSwitch
                checked={authSettings.customer_phone_required}
                onChange={() => { void toggleCustomerPhoneRequired(); }}
                disabled={authSettingsSaving}
                label="Require a phone number at customer sign-up"
                className="ml-4"
              />
            </div>
          </div>
        </div>

        {/* Verification channels — both WhatsApp & Telegram shown as toggles
            (opt-in, off by default); turning one on reveals its credential fields. */}
        {authSettings.allow_phone_login && (
          <>
            <MerchantVerificationCredentials
              channels={authSettings.channels}
              saving={authSettingsSaving}
              onToggle={setChannelOffered}
              onSaveCredentials={saveOwnCredentials}
            />
            {authSettings.enabled_channels.length === 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] font-medium text-amber-800">
                Phone login is on but no verification channel is active, so phone signups can't be verified. Turn on WhatsApp or Telegram above.
              </div>
            )}
          </>
        )}

        {/* Status indicator */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
          <h4 className="text-xs font-semibold text-gray-600 tracking-wider mb-3">Current configuration</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50/70 px-3.5 py-2.5">
              <span className="text-sm text-gray-700">Phone login</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                authSettings.allow_phone_login
                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                  : 'text-gray-500 bg-gray-100 border border-gray-200'
              }`}>{authSettings.allow_phone_login ? 'Enabled' : 'Disabled'}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50/70 px-3.5 py-2.5">
              <span className="text-sm text-gray-700">Customer phone number</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                authSettings.customer_phone_required
                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                  : 'text-gray-500 bg-gray-100 border border-gray-200'
              }`}>{authSettings.customer_phone_required ? 'Required at sign-up' : 'Optional at sign-up'}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50/70 px-3.5 py-2.5">
              <span className="text-sm text-gray-700">Phone verification</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                authSettings.phone_verification_enabled
                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                  : 'text-gray-500 bg-gray-100 border border-gray-200'
              }`}>{authSettings.phone_verification_enabled ? 'Available' : 'Not available'}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50/70 px-3.5 py-2.5">
              <span className="text-sm text-gray-700">Active channels</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                authSettings.enabled_channels.length > 0
                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                  : 'text-gray-500 bg-gray-100 border border-gray-200'
              }`}>{authSettings.enabled_channels.length > 0
                ? authSettings.enabled_channels.map((c) => CHANNEL_LABELS[c] ?? c).join(' + ')
                : 'None'}</span>
            </div>
          </div>
          <p className="text-[11px] text-gray-500 mt-3">
            "Active channels" are the ones your customers and drivers can actually use — a channel counts only when it's turned on above and you've connected your own account for it.
          </p>
        </div>
      </>
    )}

    <ConfirmDialog
      open={confirmPhoneToggle}
      title={authSettings?.allow_phone_login ? 'Turn off phone login?' : 'Turn on phone login?'}
      message={authSettings?.allow_phone_login
        ? 'Customers and drivers on this workspace can no longer sign in with phone + password — only email + password stays available.'
        : 'Customers and drivers on this workspace can register and sign in with their phone number and password.'}
      confirmLabel={authSettings?.allow_phone_login ? 'Turn off' : 'Turn on'}
      variant={authSettings?.allow_phone_login ? 'danger' : 'primary'}
      onConfirm={() => { setConfirmPhoneToggle(false); handleTogglePhoneLogin(); }}
      onCancel={() => setConfirmPhoneToggle(false)}
    />
  </div>
  );
};
