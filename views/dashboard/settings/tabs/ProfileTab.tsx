import React from 'react';
import { getAuthSession } from '../../../../services/auth';
import CountryPhoneInput from '../../../../components/common/CountryPhoneInput';
import CountrySelect from '../../../../components/common/CountrySelect';
import TimezoneSelect from '../../../../components/common/TimezoneSelect';
import { CURRENCIES, formatCurrencyOption } from '../../../../utils/regional';
import { IconCamera } from '../components/Icons';
import { PortalLinkSection } from '../components/PortalLinks';
import { mockBusinessSettings } from '../../../../data/mockDashboardData';
import RequiredMark from '../../../../components/common/RequiredMark';
import { useMerchantPhoneCountryIso2 } from '../../../../utils/useMerchantCountry';
import { normalizeWebsiteUrl } from '../../../../utils/validation';

type Settings = typeof mockBusinessSettings;
type ProfileDraft = Settings['profile'];

interface Props {
  settings: Settings;
  profileDraft: ProfileDraft;
  setProfileDraft: React.Dispatch<React.SetStateAction<ProfileDraft>>;
  logoFileInputRef: React.RefObject<HTMLInputElement | null>;
  isUploadingLogo: boolean;
  logoUploadError: string | null;
  logoPreviewError: boolean;
  setLogoPreviewError: React.Dispatch<React.SetStateAction<boolean>>;
  handleLogoFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleLogoRemove: () => void;
  hasProfileChanges: boolean;
  isSavingProfile: boolean;
  profileMessage: string;
  handleProfileSave: () => void;
}

export const ProfileTab: React.FC<Props> = ({
  settings,
  profileDraft,
  setProfileDraft,
  logoFileInputRef,
  isUploadingLogo,
  logoUploadError,
  logoPreviewError,
  setLogoPreviewError,
  handleLogoFileChange,
  handleLogoRemove,
  hasProfileChanges,
  isSavingProfile,
  profileMessage,
  handleProfileSave,
}) => {
  // The business phone opens on the merchant's registered country. Read from
  // the session rather than `profileDraft.countryId` on this same form:
  // CountryPhoneInput preselects exactly once, so a draft value still
  // resolving would lose the race and leave the picker empty.
  const merchantIso2 = useMerchantPhoneCountryIso2();

  // The save banner reads green on success and red on failure. We only have
  // the message string, so treat anything that doesn't announce success as an
  // error (covers "Failed…" and any other non-success copy).
  const isProfileMessageError = !!profileMessage && !/success/i.test(profileMessage);

  // Business name + email are required by the API — gate Save locally so an
  // empty submit can't 422 the merchant. Optional fields stay ungated.
  const canSaveProfile =
    profileDraft.businessName.trim().length > 0 &&
    profileDraft.email.trim().length > 0 &&
    profileDraft.countryId != null;

  return (
    <div className="space-y-6">
      {/* Logo Section */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-[13px] font-semibold text-gray-900">Company logo</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">This will be displayed in dashboard sidebar/header, invoices, tracking pages, and communications.</p>
        </div>
        <div className="p-6">
          {/* data-setup-anchor: where the setup guide puts the focus. */}
          <div className="flex items-center gap-6" data-setup-anchor="profile-logo">
            <div className="relative group">
              {(() => {
                const hasLogoPreview =
                  !!profileDraft.logo &&
                  /^(https?:|data:|\/)/.test(profileDraft.logo) &&
                  !profileDraft.logo.startsWith('/api/placeholder') &&
                  !logoPreviewError;
                return (
                  <div
                    // A dark gradient behind the white logo image bleeds
                    // through the rounded anti-aliased edge as a dark rim, so
                    // the tile is plain white whenever an image is shown.
                    className={`w-24 h-24 rounded-2xl flex items-center justify-center text-3xl font-bold overflow-hidden ${
                      hasLogoPreview
                        ? 'bg-white shadow-sm'
                        : 'bg-linear-to-br from-[#2548AB] to-[#1a3278] text-white shadow-lg shadow-blue-500/20'
                    }`}
                  >
                    {hasLogoPreview ? (
                      <img
                        src={profileDraft.logo}
                        alt={`${profileDraft.businessName || 'Company'} logo preview`}
                        className="h-full w-full object-contain bg-white p-2"
                        onError={() => setLogoPreviewError(true)}
                      />
                    ) : (
                      (profileDraft.businessName || settings.profile.businessName || 'C').charAt(0).toUpperCase()
                    )}
                  </div>
                );
              })()}
              <button
                type="button"
                aria-label="Upload logo"
                onClick={() => logoFileInputRef.current?.click()}
                className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <IconCamera className="w-6 h-6 text-white" />
              </button>
            </div>
            <div>
              <input
                ref={logoFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml"
                className="hidden"
                onChange={handleLogoFileChange}
              />
              <div className="flex items-center gap-2">
                <button
                  onClick={() => logoFileInputRef.current?.click()}
                  disabled={isUploadingLogo}
                  className="px-4 py-2 text-[12px] font-medium bg-[#2548AB] text-white rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60 flex items-center gap-1.5"
                >
                  {isUploadingLogo && (
                    <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
                  )}
                  {isUploadingLogo ? 'Uploading…' : 'Upload logo'}
                </button>
                {profileDraft.logo && !profileDraft.logo.startsWith('data:') && (
                  <button
                    onClick={handleLogoRemove}
                    disabled={isUploadingLogo}
                    className="px-3 py-2 text-[12px] font-medium bg-white text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 hover:text-gray-800 transition-colors disabled:opacity-60"
                  >
                    Remove
                  </button>
                )}
              </div>
              {logoUploadError && (
                <p className="mt-2 text-[11px] font-medium text-red-600">{logoUploadError}</p>
              )}
              <p className="text-[11px] text-gray-500 mt-2">PNG, JPG or SVG. Max 5 MB.</p>
              <p className="text-[11px] text-gray-500 mt-1">
                Recommended sizes: sidebar/header logo <span className="font-semibold text-gray-500">240 × 64 px</span>, square brand mark <span className="font-semibold text-gray-500">512 × 512 px</span>.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Form */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-[13px] font-semibold text-gray-900">Business information</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">Update your business details and contact information</p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Business name<RequiredMark /></label>
              <div className="relative">
                <input
                  type="text"
                  required
                  readOnly
                  aria-readonly="true"
                  value={profileDraft.businessName}
                  className="w-full px-3.5 py-2 pr-9 bg-gray-100 border border-gray-200 rounded-lg text-[12px] text-gray-600 cursor-not-allowed focus:outline-none"
                />
                <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <p className="mt-1.5 text-[11px] text-gray-500">
                Your business name is locked — it's linked to your merchant code, orders, and billing. Contact Routeit support to change it.
              </p>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Email address<RequiredMark /></label>
              <input
                type="email"
                required
                value={profileDraft.email}
                onChange={(e) => setProfileDraft((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Phone number</label>
              <CountryPhoneInput
                value={profileDraft.phone}
                onChange={(v) => setProfileDraft((prev) => ({ ...prev, phone: v }))}
                defaultCountryIso2={merchantIso2}
                compact
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Website</label>
              <input
                type="url"
                value={profileDraft.website}
                onChange={(e) => setProfileDraft((prev) => ({ ...prev, website: e.target.value }))}
                onBlur={(e) => setProfileDraft((prev) => ({ ...prev, website: normalizeWebsiteUrl(e.target.value) }))}
                placeholder="yourcompany.com"
                className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all"
              />
            </div>
            <div className="sm:col-span-2" data-setup-anchor="profile-address">
              <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Address</label>
              <textarea
                value={profileDraft.address}
                onChange={(e) => setProfileDraft((prev) => ({ ...prev, address: e.target.value }))}
                rows={2}
                className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all resize-none"
              />
            </div>
            {/* Bill-to details for the invoices ROUTEIT sends this merchant.
                Every field is optional and falls back to the business field
                above, so a merchant who never touches these is billed to the
                name and address they already gave us. */}
            <div className="sm:col-span-2 rounded-xl border border-gray-200 bg-gray-50/60 p-4 space-y-3" data-setup-anchor="profile-billing">
              <div>
                <p className="text-[12px] font-semibold text-gray-900">Billing details</p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Shown on the invoices Routeit sends you. Leave a field blank to use your business details above.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Billing name</label>
                  <input
                    type="text"
                    value={profileDraft.billingName}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, billingName: e.target.value }))}
                    placeholder={profileDraft.businessName || 'Legal or trading name'}
                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Billing email</label>
                  <input
                    type="email"
                    value={profileDraft.billingEmail}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, billingEmail: e.target.value }))}
                    placeholder={profileDraft.email || 'accounts@yourcompany.com'}
                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Tax ID</label>
                  <input
                    type="text"
                    value={profileDraft.taxId}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, taxId: e.target.value }))}
                    placeholder="VAT, EIN or GST number"
                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Billing address</label>
                  <textarea
                    value={profileDraft.billingAddress}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, billingAddress: e.target.value }))}
                    rows={2}
                    placeholder={profileDraft.address || 'Same as business address'}
                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-[12px] text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all resize-none"
                  />
                </div>
              </div>
            </div>
            {/* Order prefix, optional merchant-set sub-prefix
                spliced into every new order number between the
                system code and the sequence (`#alca-urgnt-0001`).
                Empty falls back to plain `#alca-0001`. The
                system code itself stays locked, merchants can't
                change it; only the customisable middle. */}
            {(() => {
              const session = getAuthSession();
              // Real merchant code from the session (kept in sync by the
              // settings load/save). `CODE` is only a transient placeholder
              // shown for the brief moment before the session resolves —
              // never a hardcoded brand guess.
              const systemCode = (session?.tenant?.code ?? '').toLowerCase() || 'code';
              const customPart = (profileDraft.orderPrefix ?? '').toLowerCase();
              const previewSample = customPart
                ? `#${systemCode}-${customPart}-0001`
                : `#${systemCode}-0001`;
              return (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">
                    Order prefix <span className="text-gray-400 font-normal">· optional</span>
                  </label>
                  <div
                    // Opt the whole input group out of the
                    // global sentence-case pass so codes like
                    // `alca-urgnt-0001` stay fully lowercase end-
                    // to-end (without this the sentence-case pass
                    // would capitalise the chip's first letter).
                    data-no-sentence-case="true"
                    className="flex items-stretch overflow-hidden rounded-lg border border-gray-200 bg-gray-50 focus-within:border-[#2548AB] focus-within:ring-2 focus-within:ring-[#2548AB]/20 transition-all"
                  >
                    <span
                      className="flex shrink-0 items-center gap-1 border-r border-gray-200 bg-white px-3 text-[12px] font-semibold text-gray-600 select-none"
                      title="Your merchant code is set by the system and can't be changed."
                    >
                      <svg aria-hidden="true" className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 0h10.5a1.5 1.5 0 011.5 1.5v6a1.5 1.5 0 01-1.5 1.5H6.75a1.5 1.5 0 01-1.5-1.5v-6a1.5 1.5 0 011.5-1.5z" />
                      </svg>
                      {systemCode}-
                    </span>
                    <input
                      type="text"
                      value={profileDraft.orderPrefix ?? ''}
                      onChange={(e) =>
                        setProfileDraft((prev) => ({
                          ...prev,
                          // Normalise client-side to match what
                          // the API will store: lowercase, a-z
                          // and digits only, capped at 8 chars.
                          // Keeps the input field in sync with
                          // what the merchant actually saves.
                          orderPrefix: e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9]/g, '')
                            .slice(0, 8),
                        }))
                      }
                      maxLength={8}
                      placeholder="e.g. ICE"
                      className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[12px] font-semibold text-gray-900 placeholder-gray-400 focus:outline-none"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-500">
                    The locked code on the left is your fixed merchant code. Add an optional middle section that appears on every order number, like
                    {' '}<span data-no-sentence-case="true" className="font-semibold text-gray-700">#ICE-1001</span>.
                    Letters and digits only. Preview: <span data-no-sentence-case="true" className="font-semibold text-gray-700 tabular-nums">{previewSample}</span>
                  </p>
                </div>
              );
            })()}
            {/* SKU prefix — merchant-set stem the inventory form's
                "generate" helper uses to number new products
                (`ASD-0001`). Empty falls back to the tenant code.
                Mirrors the order-prefix control above but the prefix
                itself is the editable part (SKUs have no fixed system
                code in front), so the `-0001` sits on the right. */}
            {(() => {
              const session = getAuthSession();
              const code = (session?.tenant?.code ?? '').toUpperCase() || 'CODE';
              const custom = (profileDraft.skuPrefix ?? '').toUpperCase();
              const stem = custom || code;
              return (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">
                    SKU prefix <span className="text-gray-400 font-normal">· optional</span>
                  </label>
                  <div
                    // Opt out of the global sentence-case pass so the
                    // stem stays fully uppercase (`ASD-0001`).
                    data-no-sentence-case="true"
                    className="flex items-stretch overflow-hidden rounded-lg border border-gray-200 bg-gray-50 focus-within:border-[#2548AB] focus-within:ring-2 focus-within:ring-[#2548AB]/20 transition-all"
                  >
                    <input
                      type="text"
                      value={profileDraft.skuPrefix ?? ''}
                      onChange={(e) =>
                        setProfileDraft((prev) => ({
                          ...prev,
                          // Match what the API stores: uppercase, A-Z and
                          // digits only, capped at 12 chars.
                          skuPrefix: e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, '')
                            .slice(0, 12),
                        }))
                      }
                      maxLength={12}
                      placeholder="e.g. ASD"
                      className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[12px] font-semibold text-gray-900 placeholder-gray-400 focus:outline-none"
                    />
                    <span
                      className="flex shrink-0 items-center border-l border-gray-200 bg-white px-3 text-[12px] font-semibold text-gray-600 select-none"
                      title="Generated SKUs start from this stem plus a running number."
                    >
                      -0001
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-500">
                    Used by the inventory form's generate button to number new products, like
                    {' '}<span data-no-sentence-case="true" className="font-semibold text-gray-700 tabular-nums">{stem}-0001</span>.
                    Letters and digits only. Leave empty to use your merchant code.
                  </p>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Regional settings */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-[13px] font-semibold text-gray-900">Regional settings</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">Set your operating country, timezone and currency</p>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Country<RequiredMark /></label>
            <CountrySelect
              size="sm"
              required
              value={profileDraft.countryId ?? null}
              onChange={(c) => setProfileDraft((prev) => ({ ...prev, countryId: c?.id ?? null }))}
              placeholder="Select your country"
            />
            <p className="mt-1.5 text-[11px] text-gray-500">
              Customers and drivers find your store by country in the mobile apps, and new customers and drivers you add inherit this locked country.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5" data-setup-anchor="profile-regional">
            <div>
              <label htmlFor="business-timezone" className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Timezone</label>
              <TimezoneSelect
                id="business-timezone"
                value={profileDraft.timezone}
                onChange={(iana) => setProfileDraft((prev) => ({ ...prev, timezone: iana }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Currency</label>
              <select
                // Currency codes and names are reference data (USD, US Dollar)
                // — keep the global sentence-case pass away from them.
                data-no-sentence-case="true"
                value={(profileDraft.currency || '').toUpperCase()}
                onChange={(e) => setProfileDraft((prev) => ({ ...prev, currency: e.target.value }))}
                className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all appearance-none cursor-pointer"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{formatCurrencyOption(c)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-800 mb-1.5 tracking-wide">Language</label>
              <select
                value={profileDraft.language || 'en'}
                onChange={(e) => setProfileDraft((prev) => ({ ...prev, language: e.target.value }))}
                className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all appearance-none cursor-pointer"
              >
                <option value="en">English</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
                <option value="pt">Portuguese</option>
              </select>
            </div>
          </div>
        </div>
      </div>


      {/* Portal sign up links */}
      {(() => {
        const session = getAuthSession();
        const tenantDomain = session?.tenant?.domain;
        if (!tenantDomain) return null;
        const portalOrigin = `https://${tenantDomain}`;
        const customerUrl = `${portalOrigin}/customer/login`;
        const driverUrl = `${portalOrigin}/driver/login`;
        const merchantUrl = `${portalOrigin}/login`;
        return (
          <PortalLinkSection customerUrl={customerUrl} driverUrl={driverUrl} merchantUrl={merchantUrl} />
        );
      })()}

      {/* Save */}
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={handleProfileSave}
          disabled={isSavingProfile || !hasProfileChanges || !canSaveProfile}
          className="px-6 py-2 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSavingProfile ? 'Saving…' : 'Save'}
        </button>
        <button
          onClick={() => setProfileDraft(settings.profile)}
          disabled={!hasProfileChanges}
          className="px-6 py-2 text-[12px] font-medium text-gray-700 rounded-lg hover:bg-gray-100 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
        >
          Cancel
        </button>
      </div>
      {profileMessage && (
        <p className={`text-[12px] font-medium ${isProfileMessageError ? 'text-red-600' : 'text-emerald-700'}`}>{profileMessage}</p>
      )}
    </div>
  );
};
