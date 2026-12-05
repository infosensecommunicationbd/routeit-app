import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AddressInput, { emptyAddressInputValue, type AddressInputValue } from '../../../components/common/AddressInput';
import DriverDocumentsPanel from './components/DriverDocumentsPanel';
import {
  fetchDriver as apiFetchDriver,
  updateDriver as apiUpdateDriver,
  suspendDriver as apiSuspendDriver,
  reinstateDriver as apiReinstateDriver,
  uploadDriverAvatar as apiUploadAvatar,
  deleteDriverAvatar as apiDeleteAvatar,
  sendDriverPasswordReset as apiSendDriverPasswordReset,
  reissueDriverTemporaryPassword as apiReissueTemporaryPassword,
  resolveDriverAvatarUrl,
  coerceDocumentStatuses,
  type ApiDriver,
  type DriverStatus,
  type DriverVehicleType,
} from '../../../services/drivers';
import { fetchDeliveryPricing } from '../../../services/settings';
import { useActiveBranch } from '../../../components/common/ActiveBranchProvider';
import { fullName } from './detail/formatters';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import StatusToggleConfirmDialog from './detail/StatusToggleConfirmDialog';
import PageHeader from './edit/PageHeader';
import ProfileCard from './edit/sections/ProfileCard';
import VehicleCard from './edit/sections/VehicleCard';
import ResetPasswordCard from './edit/sections/ResetPasswordCard';
import ZonesCard from './edit/sections/ZonesCard';
import DispatcherNotesCard, { MAX_TAGS, MAX_TAG_LENGTH } from './edit/sections/DispatcherNotesCard';

const DriverEditPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const driverId = Number(id);

  const [driver, setDriver] = useState<ApiDriver | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<DriverStatus>('available');

  const [vehicleType, setVehicleType] = useState<DriverVehicleType>('car');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleYear, setVehicleYear] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [vehicleFuelType, setVehicleFuelType] = useState('');

  const [zones, setZones] = useState<string[]>([]);
  const [newZone, setNewZone] = useState('');
  const [availableZones, setAvailableZones] = useState<string[]>([]);

  // Internal-only dispatcher notes + tags (merchant dashboard).
  const [dispatcherNotes, setDispatcherNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');

  // Branch the driver belongs to (null = tenant-wide).
  const { locations } = useActiveBranch();
  const [locationId, setLocationId] = useState<number | null>(null);
  // Branch-request decision state — separate from the main form because it
  // saves on its own (see handleBranchDecision).
  const [branchDeclineNote, setBranchDeclineNote] = useState('');
  const [branchDecisionMsg, setBranchDecisionMsg] = useState<string | null>(null);
  const [isDecidingBranch, setIsDecidingBranch] = useState(false);

  const [homeAddressValue, setHomeAddressValue] = useState<AddressInputValue>(emptyAddressInputValue());

  // A photo change is part of the form: picking or removing one stages it
  // here, enables Save, and is committed by handleSave (Cancel discards it).
  // It used to upload on pick, which left Save disabled and looked broken.
  const [pendingAvatar, setPendingAvatar] = useState<
    { kind: 'upload'; file: File; preview: string } | { kind: 'remove' } | null
  >(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [isSendingResetEmail, setIsSendingResetEmail] = useState(false);
  const [resetEmailFeedback, setResetEmailFeedback] = useState<string | null>(null);
  const [isReissuingTemporaryPassword, setIsReissuingTemporaryPassword] = useState(false);
  const [reissuedTemporaryPassword, setReissuedTemporaryPassword] = useState<{ password: string; expiresAt: string | null } | null>(null);
  const [reissueError, setReissueError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Transient "changes saved" confirmation for the primary Save action. Every
  // other action on this page (verify/suspend/vehicle/reset) confirms inline;
  // the main save previously showed nothing on success, so a merchant had no
  // signal the edit persisted. Auto-dismissed by the effect below.
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  const [verifyActionBusy, setVerifyActionBusy] = useState<null | 'suspend'>(null);
  const [verifyActionMsg, setVerifyActionMsg] = useState<string | null>(null);

  // Header actions (block/unblock) and the avatar removal queue here and
  // only fire after the merchant confirms in the shared dialog — a stray
  // click must not block a driver or drop their photo.
  const [pendingAction, setPendingAction] = useState<null | 'block' | 'unblock' | 'remove-photo'>(null);

  useEffect(() => {
    let cancelled = false;
    fetchDeliveryPricing()
      .then((pricing) => {
        if (cancelled) return;
        const names = (pricing.zones || []).map((z) => z.name).filter(Boolean);
        setAvailableZones(names);
      })
      .catch(() => { if (!cancelled) setAvailableZones([]); });
    return () => { cancelled = true; };
  }, []);

  const isFormDirty = useMemo(() => {
    if (!driver) return false;
    const origFirst = driver.first_name ?? driver.name?.split(/\s+/)[0] ?? '';
    const origLast = driver.last_name ?? driver.name?.split(/\s+/).slice(1).join(' ') ?? '';
    const origZones = Array.isArray(driver.zones) ? driver.zones : [];
    const zonesEqual = origZones.length === zones.length && origZones.every((z, i) => z === zones[i]);
    const origTags = Array.isArray(driver.tags) ? driver.tags : [];
    const tagsEqual = origTags.length === tags.length && origTags.every((t, i) => t === tags[i]);
    const origStreet = driver.home_address ?? driver.default_address ?? '';
    const origLat = driver.home_latitude ?? driver.default_latitude ?? null;
    const origLng = driver.home_longitude ?? driver.default_longitude ?? null;
    // Email and phone are read-only here — the driver owns them (the API
    // refuses a merchant change), so they never count as a pending edit.
    return (
      pendingAvatar !== null ||
      firstName !== origFirst ||
      lastName !== origLast ||
      status !== driver.status ||
      vehicleType !== driver.vehicle.type ||
      vehicleModel !== (driver.vehicle.model ?? '') ||
      vehiclePlate !== (driver.vehicle.plate ?? '') ||
      locationId !== (driver.location_id ?? null) ||
      !zonesEqual ||
      dispatcherNotes !== (driver.dispatcher_notes ?? '') ||
      !tagsEqual ||
      homeAddressValue.street !== origStreet ||
      homeAddressValue.latitude !== origLat ||
      homeAddressValue.longitude !== origLng ||
      newPassword.length > 0 ||
      newPasswordConfirm.length > 0
    );
  }, [driver, pendingAvatar, firstName, lastName, status, vehicleType, vehicleModel, vehiclePlate, locationId, zones, dispatcherNotes, tags, homeAddressValue, newPassword, newPasswordConfirm]);

  const hydrateFromDriver = useCallback((normalized: ApiDriver) => {
    setDriver(normalized);
    setFirstName(normalized.first_name ?? normalized.name?.split(/\s+/)[0] ?? '');
    setLastName(normalized.last_name ?? normalized.name?.split(/\s+/).slice(1).join(' ') ?? '');
    setEmail(normalized.email ?? '');
    setPhone(normalized.phone ?? '');
    setStatus(normalized.status);
    setVehicleType(normalized.vehicle.type);
    setVehicleMake(normalized.vehicle.make ?? '');
    setVehicleModel(normalized.vehicle.model ?? '');
    setVehicleYear(normalized.vehicle.year ?? '');
    setVehicleColor(normalized.vehicle.color ?? '');
    setVehiclePlate(normalized.vehicle.plate ?? '');
    setVehicleFuelType(normalized.vehicle.fuel_type ?? '');
    setZones(Array.isArray(normalized.zones) ? normalized.zones : []);
    setDispatcherNotes(normalized.dispatcher_notes ?? '');
    setTags(Array.isArray(normalized.tags) ? normalized.tags : []);
    setLocationId(normalized.location_id ?? null);
    setHomeAddressValue({
      ...emptyAddressInputValue(),
      street: normalized.home_address ?? normalized.default_address ?? '',
      latitude: normalized.home_latitude ?? normalized.default_latitude ?? null,
      longitude: normalized.home_longitude ?? normalized.default_longitude ?? null,
    });
  }, []);

  const reload = useCallback(async () => {
    if (!Number.isFinite(driverId)) {
      // A non-numeric :id (e.g. /dashboard/drivers/foo/edit) would otherwise
      // leave the page stuck on the spinner forever — surface the error card.
      setLoadError('Invalid driver ID');
      setIsLoading(false);
      return;
    }
    try {
      const { driver } = await apiFetchDriver(driverId);
      const normalized: ApiDriver = { ...driver, documents: coerceDocumentStatuses(driver.documents) };
      hydrateFromDriver(normalized);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load driver');
    } finally {
      setIsLoading(false);
    }
  }, [driverId, hydrateFromDriver]);

  useEffect(() => {
    setIsLoading(true);
    reload();
  }, [reload]);

  // Auto-dismiss the save confirmation so it reads as a transient toast rather
  // than a sticky label.
  useEffect(() => {
    if (!saveSuccessMsg) return;
    const timer = setTimeout(() => setSaveSuccessMsg(null), 3000);
    return () => clearTimeout(timer);
  }, [saveSuccessMsg]);

  /** Decide the driver's branch request. Sent on its own rather than folded
   *  into the main Save — approving rewrites `location_id` server-side, and
   *  posting a stale `location_id` alongside it would undo the move. */
  const handleBranchDecision = async (decision: 'approved' | 'declined') => {
    if (!driver) return;
    setIsDecidingBranch(true);
    setBranchDecisionMsg(null);
    try {
      const { driver: updated } = await apiUpdateDriver(driverId, {
        location_request_status: decision,
        location_request_note: decision === 'declined' ? branchDeclineNote.trim() || null : null,
      });
      const normalized: ApiDriver = { ...updated, documents: coerceDocumentStatuses(updated.documents) };
      setDriver(normalized);
      setLocationId(normalized.location_id ?? null);
      setBranchDeclineNote('');
      setBranchDecisionMsg(decision === 'approved' ? 'Branch approved.' : 'Request declined.');
    } catch (err) {
      setBranchDecisionMsg(err instanceof Error ? err.message : 'Could not save the decision.');
    } finally {
      setIsDecidingBranch(false);
    }
  };

  const handleSave = async () => {
    if (!driver) return;
    if (!firstName.trim() || !lastName.trim()) {
      setSaveError('First name and last name are required.');
      return;
    }
    const wantsPasswordReset = newPassword.length > 0 || newPasswordConfirm.length > 0;
    if (wantsPasswordReset) {
      const ok = newPassword.length >= 8 && /[A-Za-z]/.test(newPassword) && /[0-9]/.test(newPassword) && !/\s/.test(newPassword);
      if (!ok) {
        setSaveError('Password must be at least 8 characters and include a letter and a number.');
        return;
      }
      if (newPassword !== newPasswordConfirm) {
        setSaveError('Passwords do not match.');
        return;
      }
    }
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccessMsg(null);
    try {
      const { driver: updated } = await apiUpdateDriver(driverId, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        name: `${firstName.trim()} ${lastName.trim()}`.trim(),
        // No email / phone: the driver owns them (OwnedContactGuard server-side).
        status,
        vehicle_type: vehicleType,
        vehicle_model: vehicleModel.trim() || undefined,
        vehicle_plate: vehiclePlate.trim() || undefined,
        location_id: locationId,
        zones,
        dispatcher_notes: dispatcherNotes.trim() || null,
        tags,
        home_address: homeAddressValue.street.trim() || undefined,
        home_latitude: homeAddressValue.latitude,
        home_longitude: homeAddressValue.longitude,
        ...(wantsPasswordReset ? { password: newPassword, password_confirmation: newPasswordConfirm } : {}),
      });
      // The fields are saved: reflect that before the photo step, so a photo
      // failure below cannot leave the page showing stale data.
      hydrateFromDriver({ ...updated, documents: coerceDocumentStatuses(updated.documents) });
      setNewPassword('');
      setNewPasswordConfirm('');

      // The staged photo change goes last, so a field validation error above
      // keeps it pending instead of half-applying the edit. If the photo
      // fails, it stays staged (Save stays enabled to retry it) and the
      // message says the rest went through.
      if (pendingAvatar) {
        setIsUploadingAvatar(true);
        try {
          const { driver: withPhoto } = pendingAvatar.kind === 'upload'
            ? await apiUploadAvatar(driverId, pendingAvatar.file)
            : await apiDeleteAvatar(driverId);
          hydrateFromDriver({ ...withPhoto, documents: coerceDocumentStatuses(withPhoto.documents) });
          setPendingAvatar(null);
        } catch (photoErr) {
          const reason = photoErr instanceof Error ? photoErr.message : 'Please try again.';
          setSaveError(`Your other changes were saved, but the photo could not be ${pendingAvatar.kind === 'upload' ? 'uploaded' : 'removed'}: ${reason}`);
          return;
        } finally {
          setIsUploadingAvatar(false);
        }
      }

      setSaveSuccessMsg('Changes saved.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!driver) return;
    setIsSendingResetEmail(true);
    setResetEmailFeedback(null);
    try {
      const { email: sentTo } = await apiSendDriverPasswordReset(driverId);
      setResetEmailFeedback(`Reset email sent to ${sentTo}.`);
    } catch (err) {
      setResetEmailFeedback(err instanceof Error ? err.message : 'Failed to send password reset email.');
    } finally {
      setIsSendingResetEmail(false);
    }
  };

  /** Re-issue a temporary password for a driver who never activated. The
   *  API refuses (422) once the driver has set their own password — its
   *  message, directing the merchant to the reset email, is shown as-is.
   *  On success the fresh password is held ONLY in this state for the
   *  card's show-once panel; the local driver row picks up the new
   *  expiry/flag from the response. */
  const handleReissueTemporaryPassword = async () => {
    if (!driver) return;
    setIsReissuingTemporaryPassword(true);
    setReissueError(null);
    setReissuedTemporaryPassword(null);
    try {
      const { driver: updated } = await apiReissueTemporaryPassword(driverId);
      if (updated.temporary_password) {
        setReissuedTemporaryPassword({
          password: updated.temporary_password,
          expiresAt: updated.temp_password_expires_at ?? null,
        });
      }
      setDriver((prev) => (prev ? {
        ...prev,
        must_change_password: updated.must_change_password ?? true,
        temp_password_expires_at: updated.temp_password_expires_at ?? null,
      } : prev));
    } catch (err) {
      setReissueError(err instanceof Error ? err.message : 'Failed to re-issue temporary password.');
    } finally {
      setIsReissuingTemporaryPassword(false);
    }
  };

  /** Stage a photo pick or removal; handleSave commits it. */
  const handleAvatarChange = (url: string | null, file?: File | null) => {
    if (file && url) {
      setPendingAvatar({ kind: 'upload', file, preview: url });
    } else if (url === null) {
      // Removing a photo the driver never had (or one only staged) just
      // clears the staging; otherwise it is staged for removal.
      setPendingAvatar(driver?.avatar_url ? { kind: 'remove' } : null);
    }
  };

  // Account-level verification is decided on the detail page's Verification
  // tab — the one place every review control lives. The header only shows
  // the state and links there.
  const isVerified = !!driver?.is_verified;
  // Real suspension flag (is_suspended) — distinct from a merely-offline driver.
  // Suspending sets the flag server-side, which drives the driver app's
  // account-suspended block and excludes them from auto-dispatch.
  const isSuspended = !!driver?.is_suspended;

  const handleToggleSuspend = async () => {
    if (!driver) return;
    setVerifyActionBusy('suspend');
    setVerifyActionMsg(null);
    try {
      if (isSuspended) {
        await apiReinstateDriver(driverId);
        setDriver({ ...driver, is_suspended: false, suspended_at: null });
        setVerifyActionMsg('Driver unblocked.');
      } else {
        const { suspended_at } = await apiSuspendDriver(driverId);
        // Blocking (suspension) also forces the driver hard-offline server-side.
        setDriver({ ...driver, is_suspended: true, suspended_at, status: 'offline' });
        setStatus('offline');
        setVerifyActionMsg('Driver blocked — they are hard-offline and off dispatch.');
      }
    } catch (err) {
      setVerifyActionMsg(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setVerifyActionBusy(null);
    }
  };

  /** Avatar changes pass straight through except the removal branch, which
   *  routes through the confirm dialog first (uploads keep their own flow). */
  const requestAvatarChange = (url: string | null, file?: File | null) => {
    if (url === null && !file) {
      setPendingAction('remove-photo');
      return;
    }
    handleAvatarChange(url, file);
  };

  /** Confirm handler for the queued header/avatar action: close the dialog,
   *  then invoke the original handler unchanged. */
  const runPendingAction = () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    switch (action) {
      case 'block':
      case 'unblock': void handleToggleSuspend(); break;
      case 'remove-photo': handleAvatarChange(null); break;
    }
  };

  const addZone = () => {
    const trimmed = newZone.trim();
    if (!trimmed || zones.includes(trimmed)) return;
    setZones((prev) => [...prev, trimmed]);
    setNewZone('');
  };
  const removeZone = (zone: string) => setZones((prev) => prev.filter((z) => z !== zone));

  const addTag = () => {
    const trimmed = newTag.trim();
    if (!trimmed || trimmed.length > MAX_TAG_LENGTH || tags.includes(trimmed) || tags.length >= MAX_TAGS) return;
    setTags((prev) => [...prev, trimmed]);
    setNewTag('');
  };
  const removeTag = (tag: string) => setTags((prev) => prev.filter((t) => t !== tag));

  if (isLoading) {
    return (
      <div className="dashboard-page min-h-screen flex items-center justify-center">
        <div className="text-center">
          <svg className="w-8 h-8 animate-spin text-[#2548AB] mx-auto" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
          <p className="text-[12px] text-gray-500 mt-3">Loading driver…</p>
        </div>
      </div>
    );
  }

  if (loadError || !driver) {
    return (
      <div className="dashboard-page min-h-screen p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 max-w-xl">
          <h2 className="text-[14px] font-semibold text-red-800">Driver not found</h2>
          <p className="text-[12px] text-red-700 mt-1">{loadError || 'No driver with that ID'}</p>
          <button onClick={() => navigate('/dashboard/drivers')} className="mt-4 px-4 py-2 text-[12px] font-medium text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f]">
            Back to drivers
          </button>
        </div>
      </div>
    );
  }

  const displayName = fullName(driver);
  const avatarUrl = pendingAvatar?.kind === 'upload'
    ? pendingAvatar.preview
    : pendingAvatar?.kind === 'remove'
      ? undefined
      : (resolveDriverAvatarUrl(driver.avatar_url) || undefined);

  // Copy for the verify/unverify/remove-photo confirm, derived from whichever
  // action is queued. Block/unblock reuses the detail page's dialog instead.
  const confirmCopy = (() => {
    switch (pendingAction) {
      case 'remove-photo':
        return {
          title: 'Remove profile photo?',
          message: "The driver's photo is removed when you save your changes. You can upload a new one anytime.",
          confirmLabel: 'Remove photo',
          variant: 'danger' as const,
        };
      default:
        return null;
    }
  })();

  return (
    <div className="dashboard-page min-h-screen pb-12">
      <PageHeader
        displayName={displayName}
        driverId={driverId}
        isSaving={isSaving}
        isFormDirty={isFormDirty}
        isVerified={isVerified}
        isSuspended={isSuspended}
        isFlagged={!!driver?.is_flagged}
        flagReason={driver?.flag_reason}
        verifyActionBusy={verifyActionBusy}
        verifyActionMsg={verifyActionMsg}
        saveSuccessMsg={saveSuccessMsg}
        onBackToList={() => navigate('/dashboard/drivers')}
        onBackToDetail={() => navigate(`/dashboard/drivers/${driver.id}`)}
        onCancel={() => navigate(`/dashboard/drivers/${driver.id}`)}
        onSave={handleSave}
        onReviewVerification={() => navigate(`/dashboard/drivers/${driver.id}?tab=verification`)}
        onToggleSuspend={() => setPendingAction(isSuspended ? 'unblock' : 'block')}
      />

      {saveError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[12px] font-medium text-red-700 flex items-center gap-2 mb-4">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {saveError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <ProfileCard
            displayName={displayName}
            firstName={firstName}
            lastName={lastName}
            email={email}
            phone={phone}
            status={status}
            avatarUrl={avatarUrl}
            isUploadingAvatar={isUploadingAvatar}
            onFirstNameChange={setFirstName}
            onLastNameChange={setLastName}
            onStatusChange={setStatus}
            onAvatarChange={requestAvatarChange}
          />
        </div>

        <div className="lg:col-span-2 space-y-4">
          <VehicleCard
            driverId={driverId}
            vehicleType={vehicleType}
            vehicleMake={vehicleMake}
            vehicleModel={vehicleModel}
            vehicleYear={vehicleYear}
            vehicleColor={vehicleColor}
            vehiclePlate={vehiclePlate}
            vehicleFuelType={vehicleFuelType}
            onVehicleTypeChange={setVehicleType}
            onVehicleModelChange={setVehicleModel}
            onVehiclePlateChange={setVehiclePlate}
            vehicleStatus={driver?.vehicle_status ?? null}
            onReviewVehicle={() => navigate(`/dashboard/drivers/${driver.id}?tab=verification`)}
          />

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-visible">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-[13px] font-semibold text-gray-900">Home location</h2>
              <p className="text-[11px] text-gray-500 mt-0.5">Used as the driver's starting position when GPS isn't available.</p>
            </div>
            <div className="p-5">
              <AddressInput hideStructuredFields value={homeAddressValue} onChange={setHomeAddressValue} />
            </div>
          </div>

          {locations.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-visible">
              <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="text-[13px] font-semibold text-gray-900">Branch</h2>
                <p className="text-[11px] text-gray-500 mt-0.5">The branch this driver works out of.</p>
              </div>
              <div className="p-5">
                <select
                  value={locationId ?? ''}
                  onChange={(e) => setLocationId(e.target.value ? Number(e.target.value) : null)}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-[12px] text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40"
                >
                  <option value="">No branch (all)</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>{loc.name}</option>
                  ))}
                </select>

                {/* Driver-initiated request. Approving is what actually moves
                    them — the driver's own pick never writes location_id. */}
                {driver?.location_request_status === 'pending' && driver.requested_location_name && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="text-[12px] font-semibold text-amber-900">
                      This driver asked to work from {driver.requested_location_name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-amber-800">
                      Approving moves them to that branch. Declining keeps them where they are.
                    </p>
                    <input
                      type="text"
                      value={branchDeclineNote}
                      onChange={(e) => setBranchDeclineNote(e.target.value)}
                      placeholder="Reason (only sent if you decline)"
                      className="mt-2.5 w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-[11px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
                    />
                    {branchDecisionMsg && (
                      <p className="mt-2 text-[11px] font-medium text-amber-900">{branchDecisionMsg}</p>
                    )}
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isDecidingBranch}
                        onClick={() => void handleBranchDecision('approved')}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {isDecidingBranch ? 'Saving…' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={isDecidingBranch}
                        onClick={() => void handleBranchDecision('declined')}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <DriverDocumentsPanel
            driverId={driverId}
            vehicleType={vehicleType}
            onReview={() => navigate(`/dashboard/drivers/${driver.id}?tab=verification`)}
          />

          <ResetPasswordCard
            newPassword={newPassword}
            newPasswordConfirm={newPasswordConfirm}
            isSendingResetEmail={isSendingResetEmail}
            resetEmailFeedback={resetEmailFeedback}
            driverHasEmail={!!driver?.email}
            onNewPasswordChange={setNewPassword}
            onNewPasswordConfirmChange={setNewPasswordConfirm}
            onSendResetEmail={handleSendResetEmail}
            isTempPassword={!!driver?.must_change_password}
            tempPasswordExpiresAt={driver?.temp_password_expires_at ?? null}
            isReissuingTemporaryPassword={isReissuingTemporaryPassword}
            reissuedTemporaryPassword={reissuedTemporaryPassword}
            reissueError={reissueError}
            onReissueTemporaryPassword={handleReissueTemporaryPassword}
          />

          <ZonesCard
            zones={zones}
            newZone={newZone}
            availableZones={availableZones}
            onNewZoneChange={setNewZone}
            onAddZone={addZone}
            onRemoveZone={removeZone}
          />

          <DispatcherNotesCard
            dispatcherNotes={dispatcherNotes}
            tags={tags}
            newTag={newTag}
            onDispatcherNotesChange={setDispatcherNotes}
            onNewTagChange={setNewTag}
            onAddTag={addTag}
            onRemoveTag={removeTag}
          />
        </div>
      </div>

      {/* Confirm before block/unblock — same dialog + copy as the detail page. */}
      {(pendingAction === 'block' || pendingAction === 'unblock') && (
        <StatusToggleConfirmDialog
          mode={pendingAction}
          displayName={displayName}
          isSubmitting={false}
          onCancel={() => setPendingAction(null)}
          onConfirm={runPendingAction}
        />
      )}

      {/* Confirm before verify/unverify/remove-photo. */}
      <ConfirmDialog
        open={confirmCopy !== null}
        variant={confirmCopy?.variant}
        title={confirmCopy?.title ?? ''}
        message={confirmCopy?.message}
        confirmLabel={confirmCopy?.confirmLabel}
        onConfirm={runPendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};

export default DriverEditPage;
