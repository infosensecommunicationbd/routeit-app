import React from 'react';
import {
  fetchPlatformVerificationCredentials,
  updatePlatformVerificationCredentials,
  type VerificationCredentialsView,
  type VerificationCredentialsInput,
} from '../../services/settings';

/* ------------------------------------------------------------------ */
/*  Platform verification credentials — super-admin                   */
/* ------------------------------------------------------------------ */
/*
 * Central WhatsApp Cloud API + Telegram Gateway credentials used to deliver
 * phone-verification codes for every tenant. Merchants just toggle phone login
 * on; Routeit owns these sending accounts. Access tokens are write-only — the
 * GET returns a `configured` flag, never the raw token, so an empty token field
 * on save keeps the stored value.
 */

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

const labelClass = 'mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300';

const ConfiguredBadge: React.FC<{ configured: boolean }> = ({ configured }) => (
  <span
    className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
      configured
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
        : 'border-slate-200 bg-slate-100 text-slate-500'
    }`}
  >
    {configured ? 'Configured' : 'Not configured'}
  </span>
);

const AdminVerificationView: React.FC = () => {
  const [view, setView] = React.useState<VerificationCredentialsView | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [toast, setToast] = React.useState('');

  // Editable draft. Access tokens start blank (never returned); other fields
  // seed from the loaded config.
  const [waToken, setWaToken] = React.useState('');
  const [waPhoneId, setWaPhoneId] = React.useState('');
  const [waTemplate, setWaTemplate] = React.useState('');
  const [waLanguage, setWaLanguage] = React.useState('en');
  const [tgToken, setTgToken] = React.useState('');
  const [tgSender, setTgSender] = React.useState('');

  const seed = React.useCallback((data: VerificationCredentialsView) => {
    setView(data);
    setWaToken('');
    setWaPhoneId(data.whatsapp.phone_number_id);
    setWaTemplate(data.whatsapp.template_name);
    setWaLanguage(data.whatsapp.language_code || 'en');
    setTgToken('');
    setTgSender(data.telegram.sender_username);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchPlatformVerificationCredentials()
      .then((data) => { if (!cancelled) seed(data); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [seed]);

  const handleSave = async () => {
    setSaving(true);
    setToast('');
    setError('');
    const input: VerificationCredentialsInput = {
      whatsapp: {
        access_token: waToken,
        phone_number_id: waPhoneId,
        template_name: waTemplate,
        language_code: waLanguage,
      },
      telegram: {
        access_token: tgToken,
        sender_username: tgSender,
      },
    };
    try {
      const updated = await updatePlatformVerificationCredentials(input);
      seed(updated);
      setToast('Verification credentials saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save verification credentials');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Platform settings</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">Phone verification</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Set up the WhatsApp and Telegram accounts Routeit uses to deliver verification codes for every merchant. Merchants only turn phone login on — they never enter credentials.
        </p>
      </header>

      {toast && (
        <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-700">{toast}</div>
      )}
      {error && (
        <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          Loading verification credentials…
        </div>
      ) : (
        <>
          {/* WhatsApp */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">WhatsApp Cloud API</h3>
                <p className="mt-0.5 text-xs text-slate-500">Meta WhatsApp Business — sends an approved authentication template with the code.</p>
              </div>
              {view && <ConfiguredBadge configured={view.whatsapp.configured} />}
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="wa-token">Access token</label>
                <input
                  id="wa-token"
                  type="password"
                  value={waToken}
                  onChange={(e) => setWaToken(e.target.value)}
                  placeholder={view?.whatsapp.has_access_token ? 'Saved — leave blank to keep' : 'System-user access token'}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="wa-phone-id">Phone number ID</label>
                <input id="wa-phone-id" type="text" value={waPhoneId} onChange={(e) => setWaPhoneId(e.target.value)} placeholder="1234567890" className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="wa-template">Template name</label>
                <input id="wa-template" type="text" value={waTemplate} onChange={(e) => setWaTemplate(e.target.value)} placeholder="otp_code" className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="wa-language">Template language</label>
                <input id="wa-language" type="text" value={waLanguage} onChange={(e) => setWaLanguage(e.target.value)} placeholder="en" className={inputClass} />
              </div>
            </div>
          </section>

          {/* Telegram */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Telegram Gateway</h3>
                <p className="mt-0.5 text-xs text-slate-500">Telegram Gateway API — delivers the code to the recipient's phone number.</p>
              </div>
              {view && <ConfiguredBadge configured={view.telegram.configured} />}
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="tg-token">Access token</label>
                <input
                  id="tg-token"
                  type="password"
                  value={tgToken}
                  onChange={(e) => setTgToken(e.target.value)}
                  placeholder={view?.telegram.has_access_token ? 'Saved — leave blank to keep' : 'Gateway API access token'}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="tg-sender">Sender username</label>
                <input id="tg-sender" type="text" value={tgSender} onChange={(e) => setTgSender(e.target.value)} placeholder="Optional" className={inputClass} />
              </div>
            </div>
          </section>

          <div className="flex items-center justify-between">
            <p className="text-[11px] text-slate-500">Credentials are encrypted at rest and never returned to the browser once saved.</p>
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-[#2548AB] px-5 py-2.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-[#1a3278] disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save credentials'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminVerificationView;
