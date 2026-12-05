import React, { useEffect, useState } from 'react';
import type { MerchantSummary } from '../../../../services/auth';
import { updateMerchant, type AdminMerchantProfile, type MerchantDetail, type MerchantProfilePatch } from '../../../../services/adminMerchants';
import { formatCentsAsCurrency } from '../../../../utils/money';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import MerchantDriversTab from '../MerchantDriversTab';
import MerchantCustomersTab from '../MerchantCustomersTab';
import MerchantDeliveryRatesTab from '../MerchantDeliveryRatesTab';
import {
  type DetailTab,
  normalizePlanTier,
  type ProfileDraft,
  buildProfileDraft,
} from './constants';
import { useMerchantActivity } from './useMerchantActivity';
import MerchantOverviewTab from './MerchantOverviewTab';
import MerchantActivityTab from './MerchantActivityTab';
import MerchantPlanTab from './MerchantPlanTab';
import MerchantLifecycleTab from '../../lifecycle/MerchantLifecycleTab';
import MerchantProfileEditForm from './MerchantProfileEditForm';
import { formatAdminDateTime } from '../../formatters';

// ---------------------------------------------------------------------------
// Merchant detail modal
// ---------------------------------------------------------------------------
// Two-column 80rem modal matching the visual contract used by
// CustomerDetailModal / OrderDetailModal / DriverDetailModal: profile +
// quick actions on the left, tabs on the right, amber edit-mode treatment.
// Overview metrics + activity feed are sourced from the platform-admin
// detail endpoints; only the plan tier still reflects a placeholder while
// billing is being built out server-side (see TODO below).
// ---------------------------------------------------------------------------

interface MerchantDetailModalProps {
  merchant: MerchantSummary;
  onClose: () => void;
  onToggleActive: (merchant: MerchantSummary) => void;
  isBusy: boolean;
  detail: MerchantDetail | null;
  detailLoading: boolean;
  detailError: string;
  onRetryDetail: () => void;
  /** Notify the parent after a successful profile save so it can refresh the
   *  merchants table (renamed / toggled merchant updates in the list) and
   *  reconcile the open modal's header/left column with the saved values. */
  onSaved?: (updated: AdminMerchantProfile) => void;
}

const MerchantDetailModal: React.FC<MerchantDetailModalProps> = ({
  merchant,
  onClose,
  onToggleActive,
  isBusy,
  detail,
  detailLoading,
  detailError,
  onRetryDetail,
  onSaved,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [editMode, setEditMode] = useState(false);
  // Editable business-profile draft — persisted via updateMerchant().
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(() =>
    buildProfileDraft(detail, merchant),
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  // Status flag is folded into the same patch (is_active).
  const [statusDraft, setStatusDraft] = useState<'active' | 'inactive'>(
    merchant.is_active ?? true ? 'active' : 'inactive'
  );
  // Rewards program toggle. Persisted on change via its own
  // PATCH (optimistic — rolled back if the save fails), mirroring the
  // immediate-save behaviour of the is_active status action.
  const [pointsEnabled, setPointsEnabled] = useState<boolean>(
    detail?.merchant.points_enabled ?? false,
  );
  const [pointsSaving, setPointsSaving] = useState(false);
  const [pointsError, setPointsError] = useState('');
  // Consequential changes routed through the shared ConfirmDialog before the
  // original handler fires: flipping the rewards program either way, and a
  // profile save that would deactivate a currently-active merchant (the
  // status select otherwise bypasses the Deactivate button's confirm).
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'toggle-points'; next: boolean }
    | { kind: 'deactivate-save' }
    | null
  >(null);
  // Plan tier is read-only here — it reflects whatever the detail endpoint
  // returns (defaulting to Starter). Editing/persisting it waits on the
  // billing system being built out server-side; until then there is no
  // editable draft for plan or support tier (nothing to write them to).

  // Re-init the profile draft when the async detail resolves and whenever the
  // operator (re-)enters edit mode, so the form always reflects the freshest
  // server values.
  useEffect(() => {
    if (editMode) return; // don't clobber in-flight edits
    setProfileDraft(buildProfileDraft(detail, merchant));
    setStatusDraft(merchant.is_active ?? true ? 'active' : 'inactive');
  }, [detail, merchant, editMode]);

  // Keep the loyalty toggle in sync with the freshest detail value (the
  // points flag is not part of the edit draft — it saves on its own).
  useEffect(() => {
    // Don't clobber an in-flight save, and don't sync while `detail` is absent
    // (the toggle's own success path busts the detail cache to force a refetch,
    // which transiently nulls `detail` — syncing then would snap the optimistic
    // value back to false until the refetch lands). Only adopt a real value.
    if (pointsSaving || !detail) return;
    setPointsEnabled(detail.merchant.points_enabled ?? false);
    setPointsError('');
  }, [detail, pointsSaving]);

  const {
    activityLoading,
    activityError,
    activityTypeFilter,
    setActivityTypeFilter,
    setActivityRefreshTick,
    visibleActivityEntries,
  } = useMerchantActivity({ merchant, activeTab });

  const isActive = merchant.is_active ?? true;
  const owner = merchant.owners[0];
  const ownerEmail = owner?.email || '';
  const createdLabel = formatAdminDateTime(merchant.created_at, 'Unknown');

  // Usage metrics now come straight off `detail.usage`. Show em-dashes
  // while the detail call is in flight so we never flash placeholder
  // numbers at the merchant.
  const totalOrders = detail?.usage.orders_30d ?? null;
  const activeDrivers = detail?.usage.active_drivers ?? null;
  const monthlyRevenueCents = detail?.usage.monthly_revenue_cents ?? null;
  const monthlyRevenueLabel = monthlyRevenueCents !== null
    ? formatCentsAsCurrency(monthlyRevenueCents, detail?.merchant.currency ?? undefined)
    : '-';

  const handleSave = async () => {
    setSaving(true);
    setSaveError('');
    const trimmed = (v: string) => v.trim();
    const orNull = (v: string) => {
      const t = v.trim();
      return t.length > 0 ? t : null;
    };
    const patch: MerchantProfilePatch = {
      name: trimmed(profileDraft.name) || merchant.name,
      domain: trimmed(profileDraft.domain) || merchant.domain,
      contact_email: orNull(profileDraft.contact_email),
      contact_phone: orNull(profileDraft.contact_phone),
      address: orNull(profileDraft.address),
      website: orNull(profileDraft.website),
      language: orNull(profileDraft.language),
      is_active: statusDraft === 'active',
    };
    // timezone / currency are non-nullable in the patch type — only send when set.
    const tz = trimmed(profileDraft.timezone);
    if (tz) patch.timezone = tz;
    const ccy = trimmed(profileDraft.currency);
    if (ccy) patch.currency = ccy;

    try {
      const updated = await updateMerchant(merchant.id, patch);
      onRetryDetail();
      onSaved?.(updated);
      setEditMode(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save merchant');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePoints = async (next: boolean) => {
    // Optimistic: flip the switch immediately, roll back if the PATCH fails.
    setPointsEnabled(next);
    setPointsSaving(true);
    setPointsError('');
    try {
      const updated = await updateMerchant(merchant.id, { points_enabled: next });
      onRetryDetail();
      onSaved?.(updated);
    } catch (err) {
      setPointsEnabled(!next);
      setPointsError(err instanceof Error ? err.message : 'Failed to update rewards');
    } finally {
      setPointsSaving(false);
    }
  };

  // Saving is unconfirmed EXCEPT when it would flip a currently-active
  // merchant to inactive — that path gets the same confirm as the dedicated
  // Deactivate quick action.
  const requestSave = () => {
    if (isActive && statusDraft === 'inactive') {
      setPendingAction({ kind: 'deactivate-save' });
      return;
    }
    void handleSave();
  };

  // Copy for the shared ConfirmDialog, derived from the pending action.
  const pendingCopy = (() => {
    if (!pendingAction) return null;
    switch (pendingAction.kind) {
      case 'toggle-points':
        return pendingAction.next
          ? {
              title: 'Enable rewards for this merchant?',
              message: `"${merchant.name}" can run a customer rewards program — their customers start earning points.`,
              confirmLabel: 'Enable rewards',
              variant: 'primary' as const,
            }
          : {
              title: 'Turn off rewards for this merchant?',
              message: `"${merchant.name}"'s whole loyalty program stops — their customers can no longer earn or redeem points.`,
              confirmLabel: 'Turn off rewards',
              variant: 'danger' as const,
            };
      case 'deactivate-save':
        return {
          title: 'Suspend this merchant?',
          message: `Saving sets "${merchant.name}" to suspended — they can no longer sign in.`,
          confirmLabel: 'Suspend and save',
          variant: 'danger' as const,
        };
    }
  })();

  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action.kind) {
      case 'toggle-points':
        void handleTogglePoints(action.next);
        break;
      case 'deactivate-save':
        void handleSave();
        break;
    }
  };

  const subjectLine = encodeURIComponent(`Routeit - about ${merchant.name}`);
  const mailto = ownerEmail
    ? `mailto:${ownerEmail}?subject=${subjectLine}`
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`flex w-full max-w-[80rem] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ${
          editMode ? 'ring-2 ring-amber-400/60' : ''
        }`}
        style={{ maxHeight: 'calc(100vh - 2rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex shrink-0 items-center justify-between border-b px-6 py-4 transition-colors ${
            editMode ? 'border-amber-200 bg-amber-50' : 'border-gray-100 bg-white'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2548AB]/10 text-[13px] font-bold text-[#2548AB]">
              {merchant.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                {editMode ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-800">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                    Editing
                  </span>
                ) : (
                  <>
                    <h2 className="text-[15px] font-bold text-gray-900">{merchant.name}</h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                        isActive
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      {isActive ? 'Active' : 'Suspended'}
                    </span>
                  </>
                )}
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-gray-500">{merchant.domain}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editMode ? (
              <>
                <button
                  onClick={() => {
                    setEditMode(false);
                    setSaveError('');
                    setProfileDraft(buildProfileDraft(detail, merchant));
                    setStatusDraft(isActive ? 'active' : 'inactive');
                  }}
                  disabled={isBusy || saving}
                  className="flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-[11px] font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Discard
                </button>
                <button
                  onClick={requestSave}
                  disabled={isBusy || saving}
                  className="flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d8f] disabled:opacity-60"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </>
            ) : (
              <button
                onClick={() => setEditMode(true)}
                className="flex items-center gap-1.5 rounded-lg border border-[#2548AB] bg-[#2548AB] px-3 py-1.5 text-[11px] font-medium text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"
                  />
                </svg>
                Edit
              </button>
            )}
            <div className="mx-1 h-6 w-px bg-gray-200" />
            <button
              onClick={onClose}
              className="rounded-xl p-2 text-gray-400 transition-all hover:bg-gray-100 hover:text-gray-600"
              aria-label="Close"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Two-column body */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left column — Profile + quick actions */}
          <div className="w-[380px] shrink-0 space-y-5 overflow-y-auto overflow-x-hidden border-r border-gray-100 p-5">
            {editMode ? (
              <MerchantProfileEditForm
                saveError={saveError}
                profileDraft={profileDraft}
                setProfileDraft={setProfileDraft}
                statusDraft={statusDraft}
                setStatusDraft={setStatusDraft}
              />
            ) : (
              <div className="rounded-xl bg-gray-50 p-4">
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <p className="text-gray-400">Domain</p>
                    <p className="mt-0.5 break-words font-semibold text-gray-900">{merchant.domain}</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Plan</p>
                    <p className="mt-0.5 font-semibold text-gray-900">
                      {detail?.plan?.tier ? normalizePlanTier(detail.plan.tier) : 'No plan'}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400">Support tier</p>
                    <p className="mt-0.5 font-semibold text-gray-900">Standard</p>
                  </div>
                  <div>
                    <p className="text-gray-400">Signed up</p>
                    <p className="mt-0.5 font-semibold text-gray-900">{createdLabel}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-gray-400">Owner</p>
                    <p className="mt-0.5 font-semibold text-gray-900">
                      {owner?.name || 'Unassigned'}
                    </p>
                    {ownerEmail && (
                      <p className="mt-0.5 break-all text-[10px] text-gray-500">{ownerEmail}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Quick actions */}
            {!editMode && (
              <div>
                <p className="mb-2.5 text-[10px] font-semibold tracking-wider text-gray-400">Quick actions</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('lifecycle')}
                    title="Start a support session from the Lifecycle tab"
                    className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-[11px] font-semibold text-gray-600 transition-colors hover:border-gray-400 hover:text-gray-900"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2m-9 0H5a2 2 0 01-2-2v-6a2 2 0 012-2h2m4-2v16m-4-8h8"
                      />
                    </svg>
                    Support session
                  </button>
                  <button
                    onClick={() => onToggleActive(merchant)}
                    disabled={isBusy}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                      isActive
                        ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5.636 5.636a9 9 0 1012.728 0M12 3v9"
                      />
                    </svg>
                    {isActive ? 'Suspend' : 'Reactivate'}
                  </button>
                  <a
                    href={mailto}
                    aria-disabled={!mailto}
                    onClick={(e) => {
                      if (!mailto) e.preventDefault();
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-gray-100 px-3 py-2.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-gray-200 ${
                      !mailto ? 'cursor-not-allowed opacity-50' : ''
                    }`}
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                    Email
                  </a>
                </div>
              </div>
            )}

            {/* Rewards */}
            {!editMode && (
              <div>
                <p className="mb-2.5 text-[10px] font-semibold tracking-wider text-gray-400">Rewards</p>
                <div className="rounded-xl border border-gray-100 bg-gray-50 p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] font-semibold text-gray-900">Rewards</span>
                    <ToggleSwitch
                      checked={pointsEnabled}
                      onChange={(next) => setPendingAction({ kind: 'toggle-points', next })}
                      disabled={pointsSaving || detailLoading}
                      label="Enable rewards for this merchant"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-500">
                    Let this merchant run a customer rewards program.
                  </p>
                  {pointsError && (
                    <p className="mt-2 text-[11px] font-medium text-rose-700">{pointsError}</p>
                  )}
                </div>
              </div>
            )}

            {/* Contact */}
            <div>
              <p className="mb-2.5 text-[10px] font-semibold tracking-wider text-gray-400">Contact</p>
              <div className="space-y-2">
                {ownerEmail ? (
                  <a
                    href={`mailto:${ownerEmail}`}
                    className="group flex cursor-pointer items-center gap-2.5 overflow-hidden rounded-lg border border-gray-100 bg-gray-50 px-3.5 py-2.5 transition-colors hover:border-[#2548AB]/20 hover:bg-blue-50"
                  >
                    <svg
                      className="h-4 w-4 shrink-0 text-gray-400 transition-colors group-hover:text-[#2548AB]"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                    <span className="min-w-0 truncate text-sm font-medium text-gray-700 transition-colors group-hover:text-[#2548AB]">
                      {ownerEmail}
                    </span>
                  </a>
                ) : (
                  <p className="text-[11px] italic text-gray-400">No owner email on file</p>
                )}
                {owner?.phone && (
                  <a
                    href={`tel:${owner.phone}`}
                    className="group flex cursor-pointer items-center gap-2.5 rounded-lg border border-gray-100 bg-gray-50 px-3.5 py-2.5 transition-colors hover:border-[#2548AB]/20 hover:bg-blue-50"
                  >
                    <svg
                      className="h-4 w-4 shrink-0 text-gray-400 transition-colors group-hover:text-[#2548AB]"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                      />
                    </svg>
                    <span className="min-w-0 truncate text-sm font-medium text-gray-700 transition-colors group-hover:text-[#2548AB]">
                      {owner.phone}
                    </span>
                  </a>
                )}
              </div>
            </div>

            {/* Tracking link */}
            <div>
              <p className="mb-2.5 text-[10px] font-semibold tracking-wider text-gray-400">Merchant ID</p>
              <div className="flex items-center gap-2 rounded-lg border border-gray-100 bg-gray-50 p-2.5">
                <code className="flex-1 truncate font-mono text-[11px] text-gray-600">{merchant.id}</code>
              </div>
            </div>
          </div>

          {/* Right column — Tabs */}
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="shrink-0 border-b border-gray-100 px-6">
              <div className="flex gap-0">
                {(
                  [
                    { key: 'overview' as const, label: 'Overview' },
                    { key: 'activity' as const, label: 'Activity', count: visibleActivityEntries.length },
                    { key: 'plan' as const, label: 'Plan' },
                    { key: 'drivers' as const, label: 'Drivers' },
                    { key: 'customers' as const, label: 'Customers' },
                    { key: 'delivery' as const, label: 'Delivery rates' },
                    { key: 'lifecycle' as const, label: 'Lifecycle' },
                  ]
                ).map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-[11px] font-medium transition-colors ${
                      activeTab === tab.key
                        ? 'border-[#2548AB] text-[#2548AB]'
                        : 'border-transparent text-gray-400 hover:text-gray-600'
                    }`}
                  >
                    {tab.label}
                    {typeof tab.count === 'number' && tab.count > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                          activeTab === tab.key
                            ? 'bg-[#2548AB]/10 text-[#2548AB]'
                            : 'bg-gray-100 text-gray-400'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {/* === OVERVIEW === */}
              {activeTab === 'overview' && (
                <MerchantOverviewTab
                  merchant={merchant}
                  detailError={detailError}
                  detailLoading={detailLoading}
                  onRetryDetail={onRetryDetail}
                  totalOrders={totalOrders}
                  activeDrivers={activeDrivers}
                  monthlyRevenueLabel={monthlyRevenueLabel}
                  createdLabel={createdLabel}
                  isActive={isActive}
                />
              )}

              {/* === ACTIVITY === */}
              {activeTab === 'activity' && (
                <MerchantActivityTab
                  activityLoading={activityLoading}
                  activityError={activityError}
                  activityTypeFilter={activityTypeFilter}
                  setActivityTypeFilter={setActivityTypeFilter}
                  setActivityRefreshTick={setActivityRefreshTick}
                  visibleActivityEntries={visibleActivityEntries}
                />
              )}

              {/* === PLAN === */}
              {activeTab === 'plan' && (
                <MerchantPlanTab merchantId={merchant.id} merchantName={merchant.name} />
              )}

              {/* === LIFECYCLE === */}
              {activeTab === 'lifecycle' && (
                <MerchantLifecycleTab
                  merchantId={merchant.id}
                  merchantName={merchant.name}
                  isActive={Boolean(merchant.is_active)}
                />
              )}

              {/* === DRIVERS === */}
              {activeTab === 'drivers' && <MerchantDriversTab merchantId={merchant.id} merchantCountryId={detail?.merchant.country_id ?? null} />}

              {/* === CUSTOMERS === */}
              {activeTab === 'customers' && <MerchantCustomersTab merchantId={merchant.id} merchantCountryId={detail?.merchant.country_id ?? null} />}

              {/* === DELIVERY RATES === */}
              {activeTab === 'delivery' && <MerchantDeliveryRatesTab merchantId={merchant.id} merchantName={merchant.name} />}
            </div>
          </div>
        </div>

        {/* Rendered inside the card so backdrop clicks don't bubble to the
            modal's own close-on-overlay handler; ConfirmDialog is fixed
            z-[200] and stacks above this modal's z-50 overlay. */}
        <ConfirmDialog
          open={pendingAction !== null}
          title={pendingCopy?.title ?? ''}
          message={pendingCopy?.message}
          confirmLabel={pendingCopy?.confirmLabel}
          variant={pendingCopy?.variant}
          onConfirm={runPendingAction}
          onCancel={() => setPendingAction(null)}
        />
      </div>
    </div>
  );
};

export default MerchantDetailModal;
