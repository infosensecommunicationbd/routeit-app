import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { mockBusinessSettings } from '../../data/mockDashboardData';
import { getAuthSession, syncStoredTenant } from '../../services/auth';
import {
  fetchMerchantSettings,
  updateMerchantProfile,
  uploadMerchantLogo,
  deleteMerchantLogo,
  resolveMerchantLogoUrl,
  resetMerchantSettings,
} from '../../services/settings';
import { isOwnerSession } from '../../services/team';
import TeamManagementPanel from './team/TeamManagementPanel';
import {
  getMerchantMapProvider,
  hydrateMerchantMapProvider,
} from '../../services/mapProviderStore';
import { clearMerchantBrandCache } from '../../services/merchantBrand';
import type { MapProviderSlug } from '../../components/common/MapContainer';
import { emptyAddressInputValue, type AddressInputValue } from '../../components/common/AddressInput';
import { ImageCropModal, dataUrlToFile } from '../../components/common/ImageCropModal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { resizeImageFile } from '../../utils/resizeImage';

import {
  IconBell,
  IconBuilding,
  IconDollar,
  IconKey,
  IconMapPin,
  IconPuzzle,
  IconStar,
  IconTruck,
  IconUsers,
} from './settings/components/Icons';
import {
  COMPANY_LOGO_STORAGE_KEY,
  COMPANY_NAME_STORAGE_KEY,
} from './settings/constants';
import { apiLocationToUi, persistCompanyBrand } from './settings/helpers';
import type {
  LocationDraft,
  SettingsTab,
  UiLocation,
} from './settings/types';
import { useLocationHandlers } from './settings/hooks/useLocationHandlers';
import { allowedSettingsTabs, usePermissionsVersion } from './layout/permissions';
import { ProfileTab } from './settings/tabs/ProfileTab';
import { ResetSettingsCard } from './settings/components/ResetSettingsCard';
import { LocationsTab } from './settings/tabs/LocationsTab';
import { IntegrationsTab } from './settings/tabs/IntegrationsTab';
import { NotificationsTab } from './settings/tabs/NotificationsTab';
import { AuthenticationTab } from './settings/tabs/AuthenticationTab';
import { DeliveryTab } from './settings/tabs/DeliveryTab';
import { BannersTab } from './settings/tabs/BannersTab';
import { RewardsTab } from './settings/tabs/RewardsTab';
import { BrandingTab } from './settings/tabs/BrandingTab';
import { BillingTab } from './settings/tabs/billing/BillingTab';
import { CloneLocationDialog } from './settings/dialogs/CloneLocationDialog';

// Left-rail grouping for the settings nav. Labels + icons are resolved from
// the `tabs` list at render time; this just defines the sections + order.
const SETTINGS_GROUPS: Array<{ title: string; items: SettingsTab[] }> = [
  { title: 'Business', items: ['profile', 'locations', 'delivery'] },
  { title: 'Growth', items: ['banners', 'rewards'] },
  { title: 'Brand', items: ['branding'] },
  { title: 'Operations', items: ['integrations', 'notifications'] },
  { title: 'Account & security', items: ['users', 'authentication'] },
  { title: 'Billing', items: ['billing'] },
];

// Known tab ids — used to validate both the `location.state.tab` seed and the
// `?tab=` query param so an unrecognised value falls back to 'profile'.
const VALID_TABS: SettingsTab[] = [
  'profile', 'locations', 'users', 'integrations', 'notifications',
  'authentication', 'delivery', 'banners', 'rewards', 'branding', 'billing',
];
const isValidTab = (value: unknown): value is SettingsTab =>
  typeof value === 'string' && (VALID_TABS as string[]).includes(value);

const SettingsView: React.FC = () => {
  const location = useLocation();
  // Tabs the signed-in member's role unlocks. Owners see everything; staff
  // with a limited role only get the tabs their permissions cover (the
  // server enforces the matching endpoints too). Recomputed whenever the
  // session permissions refresh (DashboardLayout hydrates them from the
  // server on mount/focus) so a stale session can't keep extra tabs open.
  const permissionsVersion = usePermissionsVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const permittedTabs = useMemo(() => allowedSettingsTabs(VALID_TABS), [permissionsVersion]);
  const [activeTab, setActiveTab] = useState<SettingsTab>(() => {
    const permitted = allowedSettingsTabs(VALID_TABS);
    const seed = (location.state as any)?.tab;
    if (isValidTab(seed) && permitted.includes(seed)) return seed;
    // Deep links (?tab=billing from the plan chip and quota prompts) seed
    // the FIRST render only. This must never become an effect that
    // re-applies the param: the section buttons don't rewrite the URL, so
    // a stale ?tab= outlives the click, and re-applying it whenever the
    // tab list re-memoised — which happens on every permissions refresh,
    // i.e. every window focus — kept snapping merchants back to
    // Plan & billing mid-task (reviewer round 2, item 43).
    const querySeed = new URLSearchParams(location.search).get('tab');
    if (isValidTab(querySeed) && permitted.includes(querySeed)) return querySeed;
    return permitted[0] ?? 'profile';
  });
  // A navigation that names a tab in its state (the setup guide's "Add a
  // location" while Settings is already open) switches to it. Keyed on the
  // navigation itself, not on the tab list: a permissions refresh has the same
  // `location.key`, so this cannot snap anyone back mid-task the way
  // re-applying `?tab=` did.
  useEffect(() => {
    const requested = (location.state as { tab?: unknown } | null)?.tab;
    if (isValidTab(requested) && allowedSettingsTabs(VALID_TABS).includes(requested)) {
      setActiveTab(requested);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);
  // If a permissions refresh just revoked the tab the member is sitting on,
  // snap to their first allowed tab instead of leaving a dead surface up.
  useEffect(() => {
    if (!permittedTabs.includes(activeTab)) {
      setActiveTab(permittedTabs[0] ?? 'profile');
    }
  }, [permittedTabs, activeTab]);
  // Seed `mapProvider` from the persisted store so the toggle reflects the
  // merchant's previously saved choice on remount, not the static mock.
  // Profile identity fields seed from the auth session (tenant name, login
  // email) with contact fields empty — never from the QuickDeliver mock, so
  // a slow or failed settings fetch can't show dummy data as the merchant's.
  const [settings, setSettings] = useState(() => {
    const session = getAuthSession();
    return {
      ...mockBusinessSettings,
      profile: {
        ...mockBusinessSettings.profile,
        businessName: session?.tenant?.name ?? '',
        email: session?.user?.email ?? '',
        phone: '',
        address: '',
        website: '',
      },
      mapProvider: getMerchantMapProvider(),
    };
  });
  const [profileDraft, setProfileDraft] = useState(settings.profile);
  // Latest-committed mirror of profileDraft. The logo upload/remove handlers
  // await a network call, then persist the brand (name/colors) to localStorage;
  // reading `profileDraft` directly there captures the render-time closure, so a
  // color edit made during the upload would persist a stale value. Read through
  // this ref instead so the persisted brand always reflects the current draft.
  const profileDraftRef = useRef(profileDraft);
  useEffect(() => { profileDraftRef.current = profileDraft; }, [profileDraft]);
  const [isSettingsLoading, setIsSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  // "Reset all settings": bumping the epoch remounts every tab so each one
  // refetches instead of showing what it loaded before the reset; the notice
  // lives up here because the card that triggered it is inside that remount.
  const [tabsEpoch, setTabsEpoch] = useState(0);
  const [resetNotice, setResetNotice] = useState('');
  // Location state
  const [showCreateLocationForm, setShowCreateLocationForm] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [newLocationPhone, setNewLocationPhone] = useState('');
  const [newLocationAddressValue, setNewLocationAddressValue] = useState<AddressInputValue>(emptyAddressInputValue());
  const [isCreatingLocation, setIsCreatingLocation] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  // Explicit banner tone flag set by the location handlers, so the status line
  // colour is driven by intent rather than string-matching the copy.
  const [locationMessageIsError, setLocationMessageIsError] = useState(false);
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);
  const [locationDraft, setLocationDraft] = useState<LocationDraft | null>(null);
  const [isSavingLocation, setIsSavingLocation] = useState(false);
  const [deletingLocationId, setDeletingLocationId] = useState<string | null>(null);
  const [cloneSource, setCloneSource] = useState<UiLocation | null>(null);
  const [cloneName, setCloneName] = useState('');
  const [isCloning, setIsCloning] = useState(false);
  const [cloneError, setCloneError] = useState('');
  const [newDriverName, setNewDriverName] = useState('');
  const [showHolidayForm, setShowHolidayForm] = useState(false);
  const [newHoliday, setNewHoliday] = useState({ date: '', label: '', closed: true, open: '09:00', close: '17:00' });

  const [logoPreviewError, setLogoPreviewError] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  // Source dataURL for the shared crop dialog — set when the merchant picks
  // a raster logo, cleared on cancel/apply.
  const [logoCropSource, setLogoCropSource] = useState<string | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  /** Shared upload path for both the SVG passthrough and the cropped PNG. */
  const uploadLogoFile = async (file: File) => {
    // Show an instant base64 preview while we upload to the backend.
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setProfileDraft((prev) => ({ ...prev, logo: dataUrl }));
      setLogoPreviewError(false);
    };
    reader.readAsDataURL(file);

    setIsUploadingLogo(true);
    setLogoUploadError(null);
    try {
      // Shrink before upload so a large/photographic logo doesn't exceed the
      // reverse proxy's body limit — that 413 carries no CORS headers and the
      // browser reports it as a bare "Failed to fetch". Transparency is kept
      // only when the logo actually uses it (opaque art falls back to JPEG).
      const uploadFile = await resizeImageFile(file, { maxDim: 512, preserveAlpha: true });
      const result = await uploadMerchantLogo(uploadFile);
      const absoluteUrl = resolveMerchantLogoUrl(result.profile.logo_url) || '';
      setProfileDraft((prev) => ({ ...prev, logo: absoluteUrl }));
      setSettings((prev) => ({ ...prev, profile: { ...prev.profile, logo: absoluteUrl, businessName: result.profile.business_name || prev.profile.businessName } }));
      const latest = profileDraftRef.current;
      persistCompanyBrand(absoluteUrl, result.profile.business_name || latest.businessName || '');
      // Drop the cached merchant brand so logo-driven money/brand surfaces
      // re-fetch the new value without a full reload.
      clearMerchantBrandCache();
    } catch (err) {
      setLogoUploadError(err instanceof Error ? err.message : 'Failed to upload logo.');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset so picking the same file twice still triggers onChange — even if
    // the crop dialog is cancelled.
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setLogoUploadError('File must be under 5 MB.'); return; }
    if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type)) { setLogoUploadError('Only PNG, JPG, or SVG files are allowed.'); return; }
    setLogoUploadError(null);
    if (file.type === 'image/svg+xml') {
      // Vector passthrough — cropping via canvas would rasterize the asset.
      void uploadLogoFile(file);
      return;
    }
    // Raster logos go through the shared crop dialog (square mask; PNG
    // output keeps transparency intact).
    const reader = new FileReader();
    reader.onloadend = () => setLogoCropSource(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleLogoCropConfirm = (croppedDataUrl: string) => {
    setLogoCropSource(null);
    void uploadLogoFile(dataUrlToFile(croppedDataUrl, 'logo.png'));
  };

  // Logo removal awaits confirmation via the shared ConfirmDialog so a stray
  // click on "Remove" in ProfileTab can't wipe the brand asset.
  const [showLogoRemoveConfirm, setShowLogoRemoveConfirm] = useState(false);

  const handleLogoRemove = async () => {
    setIsUploadingLogo(true);
    setLogoUploadError(null);
    try {
      const result = await deleteMerchantLogo();
      const absoluteUrl = resolveMerchantLogoUrl(result.profile.logo_url) || '';
      setProfileDraft((prev) => ({ ...prev, logo: absoluteUrl }));
      setSettings((prev) => ({ ...prev, profile: { ...prev.profile, logo: absoluteUrl } }));
      const latest = profileDraftRef.current;
      persistCompanyBrand(absoluteUrl, latest.businessName || '');
      clearMerchantBrandCache();
    } catch (err) {
      setLogoUploadError(err instanceof Error ? err.message : 'Failed to remove logo.');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  // Personal-account 2FA lives on My profile (ProfileView → SecuritySection),
  // wired to the real /auth/2fa/* endpoints — Settings only carries
  // tenant-wide auth policy (AuthenticationTab), so it holds no 2FA state.
  const hasProfileChanges = JSON.stringify(profileDraft) !== JSON.stringify(settings.profile);

  // Auth settings (phone login + OTP) live in AuthenticationTab + IntegrationsTab
  // via the shared `useAuthSettings` hook. Integrations cards live in
  // IntegrationsTab via `useIntegrationsTab`. Security, Banners,
  // Rewards, Notifications, and Delivery are likewise self-contained, so
  // SettingsView holds none of their state.

  // The server clears every preference column; here we drop the client
  // caches that mirror them (brand, map provider) and remount the tabs. The
  // profile is identity, not a preference, so its draft is left alone.
  const handleResetAllSettings = async () => {
    const result = await resetMerchantSettings();
    clearMerchantBrandCache();
    // The store goes back to the platform's default map — Google Maps while
    // the platform key is set — which the server reports. An API build from
    // before that falls back to the keyless map.
    const resetProvider = (result.map_provider || 'openstreetmap') as typeof settings.mapProvider;
    hydrateMerchantMapProvider(resetProvider);
    setSettings((prev) => ({ ...prev, mapProvider: resetProvider }));
    setResetNotice('Settings reset to defaults: ' + result.areas.join(', ') + '.');
    setTabsEpoch((n) => n + 1);
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.FC<{ className?: string }> }> = useMemo(() => [
    { id: 'profile', label: 'Business profile', icon: IconBuilding },
    { id: 'locations', label: 'Locations', icon: IconMapPin },
    { id: 'delivery', label: 'Delivery rates', icon: IconTruck },
    { id: 'banners', label: 'Customer banners', icon: IconBell },
    { id: 'rewards', label: 'Rewards', icon: IconStar },
    { id: 'branding', label: 'Branding', icon: IconBuilding },
    { id: 'users', label: 'Users & roles', icon: IconUsers },
    { id: 'integrations', label: 'Integrations', icon: IconPuzzle },
    { id: 'notifications', label: 'Notifications', icon: IconBell },
    { id: 'authentication', label: 'Authentication', icon: IconKey },
    { id: 'billing', label: 'Plan & billing', icon: IconDollar },
  ].filter((tab) => permittedTabs.includes(tab.id as SettingsTab)) as Array<{ id: SettingsTab; label: string; icon: React.FC<{ className?: string }> }>, [permittedTabs]);

  // Seed localStorage with initial brand data so sidebar picks it up immediately
  useEffect(() => {
    const storedName = localStorage.getItem(COMPANY_NAME_STORAGE_KEY);
    const storedLogo = localStorage.getItem(COMPANY_LOGO_STORAGE_KEY);
    if (!storedName && !storedLogo && (settings.profile.businessName || settings.profile.logo)) {
      persistCompanyBrand(settings.profile.logo || '', settings.profile.businessName || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch the merchant's profile from the API on mount and seed both
  // the form state and localStorage so the sidebar reflects the latest logo.
  useEffect(() => {
    let cancelled = false;
    setIsSettingsLoading(true);
    setSettingsError('');
    fetchMerchantSettings()
      .then((data) => {
        if (cancelled) return;
        // Keep the stored session's tenant code + middle in sync with what
        // the server reports, so the order-number prefix derived elsewhere
        // (Add/Edit order, the preview below) uses the real `#CODE-MIDDLE-`
        // stem instead of falling back to a name-derived guess on sessions
        // that pre-date the `code` column.
        syncStoredTenant({
          code: data.tenant.code,
          order_prefix: data.tenant.order_prefix ?? null,
        });
        const absoluteLogo = resolveMerchantLogoUrl(data.profile.logo_url) || '';
        setProfileDraft((prev) => ({
          ...prev,
          businessName: data.profile.business_name || prev.businessName,
          email: data.profile.email || prev.email,
          // Company-specific contact fields: coalesce the server's NULL to '' so
          // we never fall back onto the QuickDeliver mock defaults (a phantom
          // "+1 (555)…" phone in particular fails the backend regex and 422s an
          // otherwise-unrelated profile save).
          phone: data.profile.phone ?? '',
          address: data.profile.address ?? '',
          website: data.profile.website ?? '',
          timezone: data.profile.timezone || prev.timezone,
          currency: data.profile.currency || prev.currency,
          language: data.profile.language || prev.language,
          logo: absoluteLogo || prev.logo,
          // Server returns NULL when the merchant hasn't set a custom
          // prefix; coerce to empty string so the input stays controlled.
          orderPrefix: data.profile.order_prefix ?? '',
          skuPrefix: data.profile.sku_prefix ?? '',
          countryId: data.profile.country_id ?? null,
          billingName: data.profile.billing_name ?? '',
          billingEmail: data.profile.billing_email ?? '',
          taxId: data.profile.tax_id ?? '',
          billingAddress: data.profile.billing_address ?? '',
        }));
        setSettings((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            businessName: data.profile.business_name || prev.profile.businessName,
            email: data.profile.email || prev.profile.email,
            // Same as the draft block above — never inherit the mock's phone /
            // address / website for these company-specific fields.
            phone: data.profile.phone ?? '',
            address: data.profile.address ?? '',
            website: data.profile.website ?? '',
            timezone: data.profile.timezone || prev.profile.timezone,
            currency: data.profile.currency || prev.profile.currency,
            language: data.profile.language || prev.profile.language,
            logo: absoluteLogo || prev.profile.logo,
            orderPrefix: data.profile.order_prefix ?? '',
            skuPrefix: data.profile.sku_prefix ?? '',
            countryId: data.profile.country_id ?? null,
            billingName: data.profile.billing_name ?? '',
            billingEmail: data.profile.billing_email ?? '',
            taxId: data.profile.tax_id ?? '',
            billingAddress: data.profile.billing_address ?? '',
          },
          // Reflect the API's location list verbatim, including when it's
          // empty. Keeping the mock seeds for fresh tenants used to mean the
          // Locations tab showed "Main branch" / "Downtown" rows that didn't
          // exist server-side; forcing both surfaces to read from the same
          // source keeps Settings and Add Order in lockstep.
          locations: Array.isArray(data.locations)
            ? data.locations.map((loc) => apiLocationToUi(loc))
            : prev.locations,
        }));
        persistCompanyBrand(absoluteLogo, data.profile.business_name || '');
        // Sync the map-provider cache from the authoritative tenant
        // record so every map renders the merchant's saved choice, not
        // whatever was lingering in localStorage from a previous session.
        if (data.map_settings?.map_provider) {
          hydrateMerchantMapProvider(data.map_settings.map_provider);
          setSettings((prev) => ({ ...prev, mapProvider: data.map_settings!.map_provider as MapProviderSlug }));
        }
      })
      .catch((err) => {
        // Leave local/mock data in place on API failure, but surface the
        // error so the banner isn't permanently dead state.
        if (!cancelled) setSettingsError(err instanceof Error ? err.message : 'Failed to load merchant settings.');
      })
      .finally(() => { if (!cancelled) setIsSettingsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Clear any stale clone error whenever the dialog opens for a (new) source,
  // so a previous failure doesn't bleed into the next clone attempt.
  useEffect(() => {
    if (cloneSource) setCloneError('');
  }, [cloneSource]);

  // Location handlers
  const locationHandlers = useLocationHandlers({
    settings,
    setSettings,
    newLocationName,
    setNewLocationName,
    newLocationPhone,
    setNewLocationPhone,
    newLocationAddressValue,
    setNewLocationAddressValue,
    setIsCreatingLocation,
    setShowCreateLocationForm,
    setLocationMessage,
    setLocationMessageIsError,
    cloneSource,
    cloneName,
    setCloneSource,
    setCloneName,
    setIsCloning,
    setCloneError,
    editingLocationId,
    setEditingLocationId,
    locationDraft,
    setLocationDraft,
    setIsSavingLocation,
    setDeletingLocationId,
    setShowHolidayForm,
    setNewDriverName,
  });

  const handleProfileSave = async () => {
    setIsSavingProfile(true);
    setProfileMessage('');
    try {
      // If the logo field holds a base64 preview (upload still in flight, or failed), don't
      // send it to the API — the API only accepts URLs or relative storage paths.
      const logoValue = profileDraft.logo && !profileDraft.logo.startsWith('data:') ? profileDraft.logo : undefined;

      const result = await updateMerchantProfile({
        business_name: profileDraft.businessName || '',
        email: profileDraft.email || '',
        phone: profileDraft.phone || null,
        address: profileDraft.address || null,
        website: profileDraft.website || null,
        timezone: profileDraft.timezone || 'America/New_York',
        currency: profileDraft.currency || 'USD',
        language: profileDraft.language || 'en',
        // Send order_prefix on every save — API normalises empty/whitespace
        // input to NULL, and letters+digits in uppercase otherwise. Sending
        // `null` explicitly when the field is empty lets the merchant clear
        // a previously-set prefix.
        order_prefix: profileDraft.orderPrefix?.trim() || null,
        // Same contract as order_prefix — API uppercases/filters and
        // treats empty as NULL (generator falls back to the tenant code).
        sku_prefix: profileDraft.skuPrefix?.trim() || null,
        // The merchant's operating country — round-trips so a Save from the
        // Profile tab persists the country selector's choice.
        country_id: profileDraft.countryId ?? null,
        // Bill-to overrides for Routeit's invoices; empty clears the
        // override so the invoice falls back to the business field.
        billing_name: profileDraft.billingName?.trim() || null,
        billing_email: profileDraft.billingEmail?.trim() || null,
        tax_id: profileDraft.taxId?.trim() || null,
        billing_address: profileDraft.billingAddress?.trim() || null,
        ...(logoValue !== undefined ? { logo_url: logoValue } : {}),
      });

      const absoluteLogo = resolveMerchantLogoUrl(result.profile.logo_url) || '';
      const nextProfile = {
        ...profileDraft,
        businessName: result.profile.business_name,
        email: result.profile.email,
        phone: result.profile.phone || '',
        address: result.profile.address || '',
        website: result.profile.website || '',
        timezone: result.profile.timezone,
        currency: result.profile.currency,
        language: result.profile.language,
        logo: absoluteLogo,
        orderPrefix: result.profile.order_prefix ?? '',
        skuPrefix: result.profile.sku_prefix ?? '',
        countryId: result.profile.country_id ?? null,
        billingName: result.profile.billing_name ?? '',
        billingEmail: result.profile.billing_email ?? '',
        taxId: result.profile.tax_id ?? '',
        billingAddress: result.profile.billing_address ?? '',
      };
      setProfileDraft(nextProfile);
      setSettings((prev) => ({ ...prev, profile: nextProfile }));
      persistCompanyBrand(absoluteLogo, nextProfile.businessName || '');
      // A currency / business-name / brand change must invalidate the cached
      // merchant brand so money + brand surfaces pick it up without a reload.
      clearMerchantBrandCache();
      // Mirror the merchant-set order_prefix + business name into the
      // persisted auth session so other surfaces (Add Order wizard's
      // prefix display in particular) pick up the change without
      // requiring a fresh login. Timezone + currency ride along for the
      // same reason — getMerchantTimezone()/getMerchantCurrency() read the
      // session tenant, so without this the My profile page (and every
      // clock/money surface) kept showing the login-time values until the
      // next sign-in.
      syncStoredTenant({
        code: result.tenant.code,
        name: result.profile.business_name,
        order_prefix: result.profile.order_prefix ?? null,
        timezone: result.profile.timezone,
        currency: result.profile.currency,
      });
      setProfileMessage('Profile saved successfully.');
    } catch (err) {
      setProfileMessage(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };


  const tabById = useMemo(() => Object.fromEntries(tabs.map((t) => [t.id, t])), [tabs]);

  return (
    <div className="dashboard-page">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Mobile: horizontal scrolling tab strip */}
        <div className="relative lg:hidden">
          <div className="bg-white rounded-xl border border-gray-200/80 p-1.5 flex gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  // The setup guide finds a tab by this name to put the focus on it.
                  data-settings-tab={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-2 px-4 py-2 text-[12px] font-medium rounded-lg whitespace-nowrap transition-all duration-200 ${
                    isActive ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white to-transparent rounded-r-xl" aria-hidden="true" />
        </div>

        {/* Desktop: grouped vertical nav rail */}
        <nav className="hidden lg:block lg:w-60 lg:shrink-0 lg:sticky lg:top-4 self-start rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
          {SETTINGS_GROUPS.filter((group) => group.items.some((id) => tabById[id])).map((group) => (
            <div key={group.title} className="mb-4 last:mb-0">
              <p className="px-2 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400">{group.title}</p>
              <div className="space-y-0.5">
                {group.items.map((id) => {
                  const tab = tabById[id];
                  if (!tab) return null;
                  const Icon = tab.icon;
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      data-settings-tab={id}
                      onClick={() => setActiveTab(id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12px] font-medium transition-colors ${
                        isActive ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div key={tabsEpoch} className="min-w-0 flex-1">
        {isSettingsLoading && (
          <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-[12px] font-medium text-blue-700">Loading merchant settings...</div>
        )}
        {settingsError && (
          <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700">{settingsError}</div>
        )}
        {resetNotice && (
          <div className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-700">
            <span>{resetNotice}</span>
            <button
              type="button"
              onClick={() => setResetNotice('')}
              className="shrink-0 text-emerald-700/70 hover:text-emerald-900"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        )}

        {activeTab === 'profile' && (
          <>
          <ProfileTab
            settings={settings}
            profileDraft={profileDraft}
            setProfileDraft={setProfileDraft}
            logoFileInputRef={logoFileInputRef}
            isUploadingLogo={isUploadingLogo}
            logoUploadError={logoUploadError}
            logoPreviewError={logoPreviewError}
            setLogoPreviewError={setLogoPreviewError}
            handleLogoFileChange={handleLogoFileChange}
            handleLogoRemove={() => setShowLogoRemoveConfirm(true)}
            hasProfileChanges={hasProfileChanges}
            isSavingProfile={isSavingProfile}
            profileMessage={profileMessage}
            handleProfileSave={handleProfileSave}
          />
          {/* Owner-only: staff may edit the tabs their role covers, but
              resetting all of them at once is the owner's call (the server
              refuses staff tokens too). */}
          {isOwnerSession() && (
            <div className="mt-6">
              <ResetSettingsCard onReset={handleResetAllSettings} />
            </div>
          )}
          </>
        )}

        {activeTab === 'locations' && (
          <LocationsTab
            settings={settings}
            showCreateLocationForm={showCreateLocationForm}
            setShowCreateLocationForm={setShowCreateLocationForm}
            newLocationName={newLocationName}
            setNewLocationName={setNewLocationName}
            newLocationPhone={newLocationPhone}
            setNewLocationPhone={setNewLocationPhone}
            newLocationAddressValue={newLocationAddressValue}
            setNewLocationAddressValue={setNewLocationAddressValue}
            isCreatingLocation={isCreatingLocation}
            handleCreateLocation={locationHandlers.handleCreateLocation}
            setLocationMessage={setLocationMessage}
            locationMessage={locationMessage}
            locationMessageIsError={locationMessageIsError}
            editingLocationId={editingLocationId}
            locationDraft={locationDraft}
            setLocationDraft={setLocationDraft}
            startEditLocation={locationHandlers.startEditLocation}
            cancelEditLocation={locationHandlers.cancelEditLocation}
            handleSaveLocation={locationHandlers.handleSaveLocation}
            isSavingLocation={isSavingLocation}
            handleDeleteLocation={locationHandlers.handleDeleteLocation}
            deletingLocationId={deletingLocationId}
            setCloneSource={setCloneSource}
            setCloneName={setCloneName}
            newDriverName={newDriverName}
            setNewDriverName={setNewDriverName}
            showHolidayForm={showHolidayForm}
            setShowHolidayForm={setShowHolidayForm}
            newHoliday={newHoliday}
            setNewHoliday={setNewHoliday}
            handleLocationHourChange={locationHandlers.handleLocationHourChange}
          />
        )}

        {activeTab === 'users' && <TeamManagementPanel />}

        {activeTab === 'integrations' && (
          <IntegrationsTab
            mapProvider={settings.mapProvider}
            onMapProviderChange={(provider) => setSettings((prev) => ({ ...prev, mapProvider: provider }))}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsTab />
        )}


        {activeTab === 'authentication' && <AuthenticationTab />}

        {activeTab === 'delivery' && <DeliveryTab />}

        {activeTab === 'banners' && <BannersTab />}

        {activeTab === 'rewards' && <RewardsTab />}

        {activeTab === 'branding' && <BrandingTab />}

        {activeTab === 'billing' && <BillingTab />}
        </div>
      </div>

      <CloneLocationDialog
        cloneSource={cloneSource}
        cloneName={cloneName}
        setCloneSource={setCloneSource}
        setCloneName={setCloneName}
        handleCloneLocation={locationHandlers.handleCloneLocation}
        isCloning={isCloning}
        cloneError={cloneError}
      />

      <ImageCropModal
        show={logoCropSource !== null}
        imageSrc={logoCropSource}
        shape="square"
        fit="contain"
        title="Crop your logo"
        subtitle="Your whole logo fits by default — drag to reposition or zoom in for a tighter square mark."
        outputMime="image/png"
        onCancel={() => setLogoCropSource(null)}
        onConfirm={handleLogoCropConfirm}
      />

      <ConfirmDialog
        open={showLogoRemoveConfirm}
        title="Remove company logo?"
        message="Your logo disappears from the dashboard, customer pages, and printed documents until you upload a new one."
        confirmLabel="Remove logo"
        variant="danger"
        onConfirm={() => { setShowLogoRemoveConfirm(false); void handleLogoRemove(); }}
        onCancel={() => setShowLogoRemoveConfirm(false)}
      />

    </div>
  );
};

export default SettingsView;
