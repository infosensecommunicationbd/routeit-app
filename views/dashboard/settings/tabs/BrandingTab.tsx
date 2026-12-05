import React, { useCallback, useEffect, useState } from 'react';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import {
  claimDomain,
  deleteDomain,
  deleteWhitelabelFavicon,
  deleteWhitelabelHeroImage,
  domainStatusMeta,
  fetchWhitelabel,
  isDefaultBrandColor,
  resetWhitelabelColors,
  ROUTEIT_PRIMARY_COLOR,
  saveWhitelabel,
  uploadWhitelabelFavicon,
  uploadWhitelabelHeroImage,
  verifyDomain,
  type CustomDomain,
  type WhitelabelSaveResult,
  type WhitelabelSettings,
  type WhitelabelSource,
} from '../../../../services/whitelabel';
import { fetchMerchantSettings, resolveMerchantLogoUrl } from '../../../../services/settings';
import { useSessionPlan } from '../../../../services/planFeatures';
import { legibleUnderWhite } from '../../../../utils/brandContrast';
import { normalizeWebsiteUrl } from '../../../../utils/validation';
import { isValidHexColor } from '../helpers';

const LABEL_CLS = 'block text-[11px] font-semibold text-gray-600 mb-1';
const INPUT_CLS =
  'w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]';

/** A colour field: swatch picker and the hex, kept in step. */
const ColorField: React.FC<{
  label: string;
  value: string;
  hint?: string;
  /** Optional control on the label row, e.g. the reset-to-default link. */
  action?: React.ReactNode;
  /** Optional line under the hint, e.g. the legible-shade note. */
  note?: React.ReactNode;
  onChange: (v: string) => void;
}> = ({ label, value, hint, action, note, onChange }) => (
  <div>
    <div className="flex items-center justify-between gap-2 mb-1">
      <label className="block text-[11px] font-semibold text-gray-600">{label}</label>
      {action}
    </div>
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-10 rounded border border-gray-200 bg-white p-0.5 cursor-pointer"
        aria-label={label}
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={ROUTEIT_PRIMARY_COLOR}
        aria-invalid={value.trim() !== '' && !isValidHexColor(value)}
        className={INPUT_CLS}
      />
    </div>
    {value.trim() !== '' && !isValidHexColor(value) && (
      <p role="alert" className="text-[11px] text-red-600 mt-1">Enter a hex color such as #2548AB.</p>
    )}
    {hint &&<p className="text-[11px] text-gray-400 mt-1">{hint}</p>}
    {note}
  </div>
);

/**
 * Shown under the primary colour when it is too pale for white text: names
 * the darker shade that buttons, both apps and emails will use instead, so
 * the merchant is not surprised to see a colour they did not pick.
 */
const LegibleShadeNote: React.FC<{ picked: string }> = ({ picked }) => {
  const applied = legibleUnderWhite(picked);
  if (!applied || applied === picked.trim().toLowerCase().replace(/^#?/, '#')) return null;

  return (
    <p className="mt-1.5 flex items-start gap-2 text-[11px] leading-relaxed text-amber-700" role="note">
      <span
        aria-hidden="true"
        className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 rounded border border-black/10"
        style={{ backgroundColor: applied }}
      />
      <span>
        This color is too light for white text, so buttons, both apps and the email header use a darker shade of it
        {' '}
        (<span className="font-mono">{applied}</span>).
      </span>
    </p>
  );
};

/** The DNS records a merchant has to publish, with copy buttons. */
const DnsTable: React.FC<{ domain: CustomDomain }> = ({ domain }) => {
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      /* Clipboard is blocked in some browsers; the value is selectable anyway. */
    }
  };

  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-[11px]">
        <thead>
          <tr className="text-gray-400">
            <th className="pb-1 pr-3 font-semibold">Type</th>
            <th className="pb-1 pr-3 font-semibold">Name</th>
            <th className="pb-1 pr-3 font-semibold">Value</th>
            <th className="pb-1" />
          </tr>
        </thead>
        <tbody className="align-top">
          {domain.dns.map((record) => (
            <tr key={record.type + record.name} className="border-t border-gray-100">
              <td className="py-2 pr-3 font-mono text-gray-700">{record.type}</td>
              <td className="py-2 pr-3 font-mono text-gray-700 break-all">{record.name}</td>
              <td className="py-2 pr-3 font-mono text-gray-700 break-all">
                {record.value || <span className="text-rose-500">Not configured — contact support</span>}
                <span className="block font-sans text-gray-400 mt-0.5">{record.purpose}</span>
              </td>
              <td className="py-2">
                <button
                  type="button"
                  onClick={() => copy(record.value, record.type + record.name)}
                  disabled={!record.value}
                  className="px-2 py-1 text-[11px] font-semibold text-[#2548AB] border border-[#2548AB]/30 rounded hover:bg-[#2548AB]/5 disabled:opacity-40"
                >
                  {copied === record.type + record.name ? 'Copied' : 'Copy'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/** The favicon: upload a file and it applies at once, or paste a URL and save. */
const FaviconField: React.FC<{
  value: string | null;
  uploading: boolean;
  onUpload: (file: File) => void;
  onRemove: () => void;
  onUrlChange: (value: string) => void;
}> = ({ value, uploading, onUpload, onRemove, onUrlChange }) => (
  <div>
    <label className={LABEL_CLS}>Favicon</label>
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
        {value ? (
          <img src={value} alt="Favicon" className="h-6 w-6 object-contain" />
        ) : (
          <span className="text-[10px] text-gray-400">None</span>
        )}
      </div>
      <label className="inline-flex cursor-pointer items-center rounded-lg border border-[#2548AB]/30 px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] hover:bg-[#2548AB]/5">
        {uploading ? 'Uploading…' : value ? 'Replace' : 'Upload'}
        <input
          type="file"
          accept=".ico,.png,.svg,image/png,image/x-icon,image/svg+xml"
          className="hidden"
          aria-label="Upload a favicon"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onUpload(file);
          }}
        />
      </label>
      {value && (
        <button
          type="button"
          onClick={onRemove}
          disabled={uploading}
          className="text-[11px] font-semibold text-rose-600 hover:underline disabled:opacity-50"
        >
          Remove
        </button>
      )}
    </div>
    <input
      type="url"
      value={value ?? ''}
      onChange={(e) => onUrlChange(e.target.value)}
      placeholder="https://yourcompany.com/favicon.ico"
      className={`${INPUT_CLS} mt-2`}
      aria-label="Favicon URL"
    />
    <p className="text-[11px] text-gray-400 mt-1">
      Upload an .ico, .png or .svg and it applies straight away — or paste a URL and save. Shown in the browser tab
      on your portal.
    </p>
  </div>
);

/** The portal hero image: the merchant's own photo on the sign-in pages. */
const HeroField: React.FC<{
  value: string | null;
  uploading: boolean;
  onUpload: (file: File) => void;
  onRemove: () => void;
}> = ({ value, uploading, onUpload, onRemove }) => (
  <div>
    <label className={LABEL_CLS}>Portal hero image</label>
    {value ? (
      <img src={value} alt="Portal hero" className="h-32 w-full rounded-lg border border-gray-200 object-cover" />
    ) : (
      <div className="flex h-32 w-full items-center justify-center rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 text-center text-[11px] text-gray-400">
        No image yet — the standard Routeit photo is used instead
      </div>
    )}
    <div className="mt-2 flex items-center gap-3">
      <label className="inline-flex cursor-pointer items-center rounded-lg border border-[#2548AB]/30 px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] hover:bg-[#2548AB]/5">
        {uploading ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Upload a portal hero image"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onUpload(file);
          }}
        />
      </label>
      {value && (
        <button
          type="button"
          onClick={onRemove}
          disabled={uploading}
          className="text-[11px] font-semibold text-rose-600 hover:underline disabled:opacity-50"
        >
          Remove
        </button>
      )}
    </div>
    <p className="text-[11px] text-gray-400 mt-1">
      Shown on your customer and driver sign-in and registration pages, and as the banner on your portal home.
      Applies straight away.
    </p>
  </div>
);

/**
 * The portal home as a customer sees it, drawn from the form's current
 * values, so a merchant can see a colour, favicon or hero change before
 * anyone visits the real page. The name and logo are the business
 * profile's — that is the point of the preview: it shows what the portal
 * actually presents, not a second copy of it kept on this form.
 */
const BrandingPreview: React.FC<{
  name: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  heroUrl: string | null;
  color: string;
  hideRouteitBranding: boolean;
}> = ({ name, logoUrl, faviconUrl, heroUrl, color, hideRouteitBranding }) => (
  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
    <div>
      <h4 className="text-[13px] font-semibold text-gray-900">Live preview</h4>
      <p className="text-[11px] text-gray-500 mt-0.5">
        Your portal home as customers see it — updates as you edit. Your name and logo come from your business
        profile.
      </p>
    </div>
    <div className="overflow-hidden rounded-xl border border-gray-200">
      <div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50 px-3 py-2">
        <span className="flex gap-1" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-gray-300" />
          <span className="h-2 w-2 rounded-full bg-gray-300" />
          <span className="h-2 w-2 rounded-full bg-gray-300" />
        </span>
        <span className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2 py-0.5 text-[11px] text-gray-600">
          {faviconUrl && <img src={faviconUrl} alt="" className="h-3.5 w-3.5 object-contain" />}
          <span data-no-sentence-case="true">{name}</span>
        </span>
      </div>
      <div className="p-4">
        {heroUrl && <img src={heroUrl} alt="" className="mb-4 h-24 w-full rounded-lg object-cover" />}
        <div className="flex flex-col items-center text-center">
          {logoUrl ? (
            <img src={logoUrl} alt={name} data-no-sentence-case="true" className="h-9 max-w-[160px] object-contain" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 text-sm font-black text-gray-400">
              {name.charAt(0)}
            </div>
          )}
          <p data-no-sentence-case="true" className="mt-2 text-sm font-bold text-gray-900">{name}</p>
          <p className="text-[11px] text-gray-500">Welcome to your portal</p>
          <span
            className="mt-3 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white"
            style={{ backgroundColor: color }}
          >
            Customer sign in
          </span>
          <p className="mt-3 text-[10px] text-gray-400">
            {hideRouteitBranding ? `© ${new Date().getFullYear()} ${name}. All rights reserved.` : 'Powered by Routeit'}
          </p>
        </div>
      </div>
    </div>
  </div>
);

/**
 * Merchant Settings -> Branding.
 *
 * Two things live here: how the portal looks, and the domain it is served
 * from. Branding is editable whether or not Routeit has switched white-
 * labelling on for this merchant — the switch controls what gets APPLIED, not
 * what they may prepare, so someone can set their brand up before their plan
 * includes it and have it take effect the moment it does. The banner at the
 * top is what makes that distinction visible rather than confusing.
 */
export const BrandingTab: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [source, setSource] = useState<WhitelabelSource>('plan');
  const [settings, setSettings] = useState<WhitelabelSettings | null>(null);
  const [domains, setDomains] = useState<CustomDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  // The server's baseline, so "is this customised?" is answered by the same
  // constant the portal falls back to. Null until the first load.
  const [defaults, setDefaults] = useState<WhitelabelSettings | null>(null);
  const [showColorReset, setShowColorReset] = useState(false);
  const [resettingColor, setResettingColor] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // The merchant's business identity, for the preview: the portal presents
  // the business name and logo from the profile, so the preview reads them
  // from the same place rather than from anything on this form.
  const [profile, setProfile] = useState<{ name: string; logoUrl: string | null } | null>(null);
  const [uploading, setUploading] = useState<'favicon' | 'hero' | null>(null);

  const [hostname, setHostname] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [domainToRemove, setDomainToRemove] = useState<CustomDomain | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [state, merchantSettings] = await Promise.all([
        fetchWhitelabel(),
        // The preview's name + logo. A failure here must not take the whole
        // tab down — the preview just falls back to a placeholder.
        fetchMerchantSettings().catch(() => null),
      ]);
      setEnabled(state.enabled);
      setSource(state.source);
      setSettings(state.settings);
      setDomains(state.domains);
      setDefaults(state.defaults ?? null);
      if (merchantSettings) {
        setProfile({
          name: merchantSettings.profile.business_name,
          logoUrl: resolveMerchantLogoUrl(merchantSettings.profile.logo_url),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load branding settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const patch = (key: keyof WhitelabelSettings, value: string | boolean | null) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } as WhitelabelSettings : prev));
    setSaved(false);
    setNotice(null);
  };

  const handleSave = async () => {
    if (!settings) return;
    if (settings.primary_color?.trim() && !isValidHexColor(settings.primary_color)) {
      setError('Enter the primary color as a hex code, such as #2548AB.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await saveWhitelabel(settings);
      setSettings(result.settings);
      setEnabled(result.enabled);
      setSource(result.source);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  // Reset only the colour, and straight away: there is nothing to preview,
  // and a reset that waited for "Save branding" would leave the form looking
  // done while the portal still showed the old colour. Every other field —
  // saved or mid-edit — is left exactly as it is.
  const handleResetColor = async () => {
    setResettingColor(true);
    setError(null);
    try {
      const result = await resetWhitelabelColors();
      setSettings((prev) => (prev
        ? { ...prev, primary_color: result.settings.primary_color, accent_color: result.settings.accent_color }
        : result.settings));
      setEnabled(result.enabled);
      setSource(result.source);
      setNotice('Primary color reset to the default.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset the color');
    } finally {
      setResettingColor(false);
      setShowColorReset(false);
    }
  };

  // Branding images apply the moment they are uploaded — like the colour
  // reset, they do not wait for "Save branding", and the response carries
  // the full settings back so the form (and the preview) refresh from it.
  const applyImageResult = (result: WhitelabelSaveResult, message: string) => {
    setSettings(result.settings);
    setEnabled(result.enabled);
    setSource(result.source);
    setNotice(message);
  };

  const handleFaviconUpload = async (file: File) => {
    setUploading('favicon');
    setError(null);
    try {
      applyImageResult(await uploadWhitelabelFavicon(file), 'Favicon updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload that favicon');
    } finally {
      setUploading(null);
    }
  };

  const handleFaviconRemove = async () => {
    setUploading('favicon');
    setError(null);
    try {
      applyImageResult(await deleteWhitelabelFavicon(), 'Favicon removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the favicon');
    } finally {
      setUploading(null);
    }
  };

  const handleHeroUpload = async (file: File) => {
    setUploading('hero');
    setError(null);
    try {
      applyImageResult(await uploadWhitelabelHeroImage(file), 'Hero image updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload that image');
    } finally {
      setUploading(null);
    }
  };

  const handleHeroRemove = async () => {
    setUploading('hero');
    setError(null);
    try {
      applyImageResult(await deleteWhitelabelHeroImage(), 'Hero image removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the hero image');
    } finally {
      setUploading(null);
    }
  };

  const handleClaim = async () => {
    if (!hostname.trim()) return;
    setClaiming(true);
    setClaimError(null);
    try {
      const { domain } = await claimDomain(hostname.trim());
      setDomains((prev) => [domain, ...prev.filter((d) => d.id !== domain.id)]);
      setHostname('');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not add that domain');
    } finally {
      setClaiming(false);
    }
  };

  const handleVerify = async (domain: CustomDomain) => {
    setVerifyingId(domain.id);
    try {
      const { domain: updated } = await verifyDomain(domain.id);
      setDomains((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Verification check failed');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleRemove = async () => {
    if (!domainToRemove) return;
    const id = domainToRemove.id;
    setDomainToRemove(null);
    try {
      await deleteDomain(id);
      setDomains((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not remove that domain');
    }
  };

  // Named in the banner when the plan is what grants white-label, so the
  // merchant sees the feature tied to what they pay for rather than a switch.
  const planName = useSessionPlan()?.name ?? null;

  const defaultPrimary = defaults?.primary_color ?? ROUTEIT_PRIMARY_COLOR;
  const colorIsDefault = isDefaultBrandColor(settings?.primary_color, defaultPrimary);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 text-center">
        <p className="text-sm text-gray-500">Loading branding settings…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div data-setup-anchor="branding-form">
        <h3 className="text-sm font-semibold text-gray-900">Branding</h3>
        <p className="text-xs text-gray-500 mt-0.5">
          Make the portal your customers see look like yours, and serve it from your own domain
        </p>
      </div>

      {/* The grant is the platform's call, so say plainly what state we are in
          rather than silently disabling the form. */}
      <div
        className={`rounded-xl border px-4 py-3 text-xs ${
          enabled
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'border-amber-200 bg-amber-50 text-amber-800'
        }`}
      >
        {enabled ? (
          <>
            <span className="font-semibold">
              {source === 'plan' && planName
                ? `White-labeling is included in your ${planName} plan.`
                : 'White-labeling is active.'}
            </span>{' '}
            <span>Everything you set here is applied across your portal and emails.</span>
          </>
        ) : (
          <>
            <span className="font-semibold">White-labeling is not on your plan yet.</span>{' '}
            <span>You can set your branding up now — it stays saved and applies the moment it is switched on.</span>{' '}
            <span>Contact support to enable it.</span>
          </>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
      )}

      {settings && (
        <>
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <h4 className="text-[13px] font-semibold text-gray-900">Appearance</h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FaviconField
                value={settings.favicon_url}
                uploading={uploading === 'favicon'}
                onUpload={(file) => { void handleFaviconUpload(file); }}
                onRemove={() => { void handleFaviconRemove(); }}
                onUrlChange={(v) => patch('favicon_url', v)}
              />

              {/* One colour. The portal, the tracking page, both apps and
                  the email header all derive their tints from it; a second
                  "accent" field used to sit here but nothing read it. */}
              <ColorField
                label="Primary color"
                value={settings.primary_color}
                hint="Buttons, links, the customer portal and the email header."
                note={<LegibleShadeNote picked={settings.primary_color} />}
                action={!colorIsDefault && (
                  <button
                    type="button"
                    onClick={() => setShowColorReset(true)}
                    className="text-[11px] font-semibold text-[#2548AB] hover:underline"
                  >
                    Reset to default
                  </button>
                )}
                onChange={(v) => patch('primary_color', v)}
              />
            </div>

            <HeroField
              value={settings.hero_image_url}
              uploading={uploading === 'hero'}
              onUpload={(file) => { void handleHeroUpload(file); }}
              onRemove={() => { void handleHeroRemove(); }}
            />

            <div className="flex items-start justify-between gap-4 pt-2 border-t border-gray-100">
              <div>
                <p className="text-[13px] font-semibold text-gray-900">Hide Routeit branding</p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Removes “Powered by Routeit” from your customer portal and emails.
                </p>
              </div>
              <ToggleSwitch
                checked={settings.hide_routeit_branding}
                onChange={(v: boolean) => patch('hide_routeit_branding', v)}
              />
            </div>
          </div>

          <BrandingPreview
            name={profile?.name ?? 'Your business'}
            logoUrl={profile?.logoUrl ?? null}
            faviconUrl={settings.favicon_url}
            heroUrl={settings.hero_image_url}
            color={legibleUnderWhite(settings.primary_color) ?? settings.primary_color}
            hideRouteitBranding={settings.hide_routeit_branding}
          />

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <div>
              <h4 className="text-[13px] font-semibold text-gray-900">Email and support</h4>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Emails only send from your address once the domain it belongs to is verified below — that check is
                what stops anyone sending as a domain they do not own.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLS}>Sender name</label>
                <input
                  type="text"
                  value={settings.email_from_name ?? ''}
                  onChange={(e) => patch('email_from_name', e.target.value)}
                  placeholder="Acme Orders"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Sender address</label>
                <input
                  type="email"
                  value={settings.email_from_address ?? ''}
                  onChange={(e) => patch('email_from_address', e.target.value)}
                  placeholder="orders@yourcompany.com"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Support email</label>
                <input
                  type="email"
                  value={settings.support_email ?? ''}
                  onChange={(e) => patch('support_email', e.target.value)}
                  placeholder="help@yourcompany.com"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Support page</label>
                <input
                  type="url"
                  value={settings.support_url ?? ''}
                  onChange={(e) => patch('support_url', e.target.value)}
                  onBlur={(e) => patch('support_url', normalizeWebsiteUrl(e.target.value))}
                  placeholder="yourcompany.com/help"
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3a8a] disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save branding'}
            </button>
            {saved && <span className="text-xs text-emerald-600">Saved.</span>}
            {notice && <span className="text-xs text-emerald-600">{notice}</span>}
          </div>
        </>
      )}

      {/* ---------- Custom domains ---------- */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div>
          <h4 className="text-[13px] font-semibold text-gray-900">Your domain</h4>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Serve your portal from a domain you own, so your customers never see Routeit’s.
          </p>
        </div>

        {!enabled ? (
          <p className="text-xs text-gray-500">
            Adding a domain needs white-labeling enabled on your plan.
          </p>
        ) : (
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={hostname}
              onChange={(e) => setHostname(e.target.value)}
              placeholder="orders.yourcompany.com"
              className={INPUT_CLS}
            />
            <button
              type="button"
              onClick={handleClaim}
              disabled={claiming || !hostname.trim()}
              className="shrink-0 px-4 py-2 text-xs font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3a8a] disabled:opacity-50"
            >
              {claiming ? 'Adding…' : 'Add domain'}
            </button>
          </div>
        )}

        {claimError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {claimError}
          </div>
        )}

        {domains.length === 0 ? (
          <p className="text-xs text-gray-400">No domains added yet.</p>
        ) : (
          <div className="space-y-3">
            {domains.map((domain) => {
              const meta = domainStatusMeta(domain.status);
              return (
                <div key={domain.id} className="rounded-lg border border-gray-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gray-900">{domain.hostname}</span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {domain.status !== 'active' && (
                        <button
                          type="button"
                          onClick={() => handleVerify(domain)}
                          disabled={verifyingId === domain.id}
                          className="px-3 py-1.5 text-[11px] font-semibold text-[#2548AB] border border-[#2548AB]/30 rounded-lg hover:bg-[#2548AB]/5 disabled:opacity-50"
                        >
                          {verifyingId === domain.id ? 'Checking…' : 'Check DNS'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDomainToRemove(domain)}
                        className="px-3 py-1.5 text-[11px] font-semibold text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-50"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-gray-500 mt-1">{meta.hint}</p>
                  {domain.last_error && (
                    <p className="text-[11px] text-amber-700 mt-1">{domain.last_error}</p>
                  )}
                  {domain.status === 'active' && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                      <span className="font-semibold text-gray-500">Live at:</span>
                      {[
                        ['Portal', ''],
                        ['Merchant sign-in', '/login'],
                        ['Customer sign-in', '/customer/login'],
                        ['Customer register', '/customer/register'],
                        ['Driver sign-in', '/driver/login'],
                        ['Driver register', '/driver/register'],
                      ].map(([label, path]) => (
                        <a
                          key={label}
                          href={`https://${domain.hostname}${path}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[#2548AB] hover:underline"
                        >
                          {label}
                        </a>
                      ))}
                    </div>
                  )}

                  {domain.status !== 'active' && <DnsTable domain={domain} />}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={showColorReset}
        variant="primary"
        title="Reset the primary color?"
        message="Buttons, links, the customer portal, the tracking page, both apps and your email header go back to the Routeit blue. Your other branding settings are not changed."
        confirmLabel="Reset color"
        isBusy={resettingColor}
        onConfirm={() => { void handleResetColor(); }}
        onCancel={() => { if (!resettingColor) setShowColorReset(false); }}
      />

      <ConfirmDialog
        open={!!domainToRemove}
        variant="danger"
        title={domainToRemove ? `Remove ${domainToRemove.hostname}?` : 'Remove domain?'}
        message={
          domainToRemove?.status === 'active'
            ? 'This domain is currently serving your portal. Removing it will stop it resolving, and anyone using it will no longer reach you.'
            : 'You can add it again later, but you will need to publish the DNS records afresh.'
        }
        confirmLabel="Remove"
        onConfirm={handleRemove}
        onCancel={() => setDomainToRemove(null)}
      />
    </div>
  );
};
