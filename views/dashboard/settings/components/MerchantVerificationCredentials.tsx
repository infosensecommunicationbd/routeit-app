import React from 'react';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import type {
  ChannelSettings,
  MerchantVerificationCredentialsInput,
  VerificationChannel,
} from '../../../../services/settings';

interface Props {
  channels: ChannelSettings;
  saving: boolean;
  onToggle: (channel: VerificationChannel, offered: boolean) => void;
  onSaveCredentials: (input: MerchantVerificationCredentialsInput) => Promise<boolean>;
}

const inputClass =
  'w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all';
const labelClass = 'block text-[11px] font-semibold text-gray-700 mb-1 tracking-wide';

/** Small badge showing whether a channel is ready to send. */
const StatusBadge: React.FC<{ configured: boolean }> = ({ configured }) => {
  const [text, cls] = configured
    ? ['Connected', 'border-emerald-200 bg-emerald-50 text-emerald-700']
    : ['Needs credentials', 'border-amber-200 bg-amber-50 text-amber-700'];
  return <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${cls}`}>{text}</span>;
};

/**
 * Verification channels section of the Authentication tab. Shows BOTH channels
 * (WhatsApp + Telegram) as toggles; turning one on offers it to the merchant's
 * customers & drivers and reveals its credential fields. Verification is
 * bring-your-own — a channel only works once the merchant connects their own
 * account. Access tokens are write-only — blank keeps the stored value.
 */
const MerchantVerificationCredentials: React.FC<Props> = ({ channels, saving, onToggle, onSaveCredentials }) => {
  const [waToken, setWaToken] = React.useState('');
  const [waPhoneId, setWaPhoneId] = React.useState(channels.whatsapp.own.phone_number_id);
  const [waTemplate, setWaTemplate] = React.useState(channels.whatsapp.own.template_name);
  const [waLanguage, setWaLanguage] = React.useState(channels.whatsapp.own.language_code || 'en');
  const [tgToken, setTgToken] = React.useState('');
  const [tgSender, setTgSender] = React.useState(channels.telegram.own.sender_username);
  const [message, setMessage] = React.useState('');
  // Channel toggle awaiting confirmation — flipping one changes how customers
  // and drivers verify their phone, so it never fires on a stray click.
  const [pendingToggle, setPendingToggle] = React.useState<{ channel: VerificationChannel; next: boolean } | null>(null);

  // Snapshot of the server values we last seeded into the inputs. A field is
  // reseeded from a fresh payload only when its current local value still
  // matches this snapshot — i.e. the user hasn't edited it. This stops an
  // unrelated auth-settings mutation (which returns fresh `channels`) from
  // clobbering unsaved credential edits.
  const lastSeeded = React.useRef({
    waPhoneId: channels.whatsapp.own.phone_number_id,
    waTemplate: channels.whatsapp.own.template_name,
    waLanguage: channels.whatsapp.own.language_code || 'en',
    tgSender: channels.telegram.own.sender_username,
  });

  React.useEffect(() => {
    const nextWaPhoneId = channels.whatsapp.own.phone_number_id;
    const nextWaTemplate = channels.whatsapp.own.template_name;
    const nextWaLanguage = channels.whatsapp.own.language_code || 'en';
    const nextTgSender = channels.telegram.own.sender_username;
    const seeded = lastSeeded.current;

    // Preserve an in-progress edit (current value diverged from what we seeded);
    // otherwise adopt the fresh server value.
    setWaPhoneId((cur) => (cur === seeded.waPhoneId ? nextWaPhoneId : cur));
    setWaTemplate((cur) => (cur === seeded.waTemplate ? nextWaTemplate : cur));
    setWaLanguage((cur) => (cur === seeded.waLanguage ? nextWaLanguage : cur));
    setTgSender((cur) => (cur === seeded.tgSender ? nextTgSender : cur));

    lastSeeded.current = {
      waPhoneId: nextWaPhoneId,
      waTemplate: nextWaTemplate,
      waLanguage: nextWaLanguage,
      tgSender: nextTgSender,
    };
  }, [channels]);

  const handleSave = async () => {
    setMessage('');
    const ok = await onSaveCredentials({
      whatsapp: { access_token: waToken, phone_number_id: waPhoneId, template_name: waTemplate, language_code: waLanguage },
      telegram: { access_token: tgToken, sender_username: tgSender },
    });
    if (ok) {
      setWaToken('');
      setTgToken('');
      setMessage('Credentials saved.');
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h4 className="text-sm font-semibold text-gray-900">Verification channels</h4>
      <p className="text-xs text-gray-500 mt-0.5">
        Choose how your customers and drivers receive their verification code. Turn a channel on and connect your own WhatsApp or Telegram account — a channel only sends codes once you've added its credentials.
      </p>

      {/* WhatsApp */}
      <div className="mt-4 rounded-lg border border-gray-100 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-[13px] font-semibold text-gray-800">WhatsApp</span>
            {channels.whatsapp.offered && <StatusBadge configured={channels.whatsapp.own.configured} />}
          </div>
          <ToggleSwitch
            checked={channels.whatsapp.offered}
            onChange={(v) => setPendingToggle({ channel: 'whatsapp', next: v })}
            disabled={saving}
            label="Offer WhatsApp verification"
          />
        </div>
        {channels.whatsapp.offered && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="m-wa-token">WhatsApp access token</label>
              <input id="m-wa-token" type="password" value={waToken} onChange={(e) => setWaToken(e.target.value)}
                placeholder={channels.whatsapp.own.has_access_token ? 'Saved - leave blank to keep' : 'Your WhatsApp access token'} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="m-wa-phone">Phone number ID</label>
              <input id="m-wa-phone" type="text" value={waPhoneId} onChange={(e) => setWaPhoneId(e.target.value)} placeholder="1234567890" className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="m-wa-template">Template name</label>
              <input id="m-wa-template" type="text" value={waTemplate} onChange={(e) => setWaTemplate(e.target.value)} placeholder="otp_code" className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="m-wa-lang">Template language</label>
              <input id="m-wa-lang" type="text" value={waLanguage} onChange={(e) => setWaLanguage(e.target.value)} placeholder="en" className={inputClass} />
            </div>
          </div>
        )}
      </div>

      {/* Telegram */}
      <div className="mt-3 rounded-lg border border-gray-100 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-[13px] font-semibold text-gray-800">Telegram</span>
            {channels.telegram.offered && <StatusBadge configured={channels.telegram.own.configured} />}
          </div>
          <ToggleSwitch
            checked={channels.telegram.offered}
            onChange={(v) => setPendingToggle({ channel: 'telegram', next: v })}
            disabled={saving}
            label="Offer Telegram verification"
          />
        </div>
        {channels.telegram.offered && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="m-tg-token">Telegram access token</label>
              <input id="m-tg-token" type="password" value={tgToken} onChange={(e) => setTgToken(e.target.value)}
                placeholder={channels.telegram.own.has_access_token ? 'Saved - leave blank to keep' : 'Your Telegram gateway token'} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="m-tg-sender">Sender username</label>
              <input id="m-tg-sender" type="text" value={tgSender} onChange={(e) => setTgSender(e.target.value)} placeholder="Optional" className={inputClass} />
            </div>
          </div>
        )}
      </div>

      {(channels.whatsapp.offered || channels.telegram.offered) && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-[11px] text-gray-500">Keys are stored encrypted and never shown again once saved.</p>
          <div className="flex items-center gap-3">
            {message && <span className="text-[12px] font-medium text-emerald-600">{message}</span>}
            <button onClick={handleSave} disabled={saving}
              className="px-5 py-2 bg-[#2548AB] text-white text-xs font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-50">
              {saving ? 'Saving…' : 'Save credentials'}
            </button>
          </div>
        </div>
      )}

      {(() => {
        const label = pendingToggle?.channel === 'telegram' ? 'Telegram' : 'WhatsApp';
        return (
          <ConfirmDialog
            open={pendingToggle !== null}
            title={pendingToggle?.next ? `Turn on ${label} verification?` : `Turn off ${label} verification?`}
            message={pendingToggle?.next
              ? `${label} is offered to your customers and drivers for verification codes once your credentials are connected.`
              : `Customers and drivers can no longer receive their verification code over ${label}. Your saved credentials are kept.`}
            confirmLabel={pendingToggle?.next ? 'Turn on' : 'Turn off'}
            variant={pendingToggle?.next ? 'primary' : 'danger'}
            onConfirm={() => {
              if (!pendingToggle) return;
              const { channel, next } = pendingToggle;
              setPendingToggle(null);
              onToggle(channel, next);
            }}
            onCancel={() => setPendingToggle(null)}
          />
        );
      })()}
    </div>
  );
};

export default MerchantVerificationCredentials;
