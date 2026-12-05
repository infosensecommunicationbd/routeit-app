import React, { useEffect, useMemo, useState } from 'react';
import {
  fetchMerchantDrivers,
  updateMerchantDriver,
} from '../../../services/adminMerchants';
import type {
  ApiDriver,
  DriverStatus,
  DriverVehicleType,
  UpdateDriverPayload,
} from '../../../services/drivers';
import InlineLoader from '../../../components/common/InlineLoader';
import EmptyState from '../../../components/common/EmptyState';
import CountryPhoneInput from '../../../components/common/CountryPhoneInput';
import { useCountryIso2 } from '../../../utils/useMerchantCountry';
import RequiredMark from '../../../components/common/RequiredMark';

// ---------------------------------------------------------------------------
// Platform-admin: per-merchant drivers tab
// ---------------------------------------------------------------------------
// Lists every driver belonging to one merchant (cross-tenant admin read) and
// lets the operator edit the full driver record inline. Matches the admin
// design tokens used across AdminMerchantsView's detail modal.
// ---------------------------------------------------------------------------

const INPUT_CLASS =
  'w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20';
const LABEL_CLASS = 'mb-1.5 block text-[11px] font-semibold text-gray-700';
const PILL_CLASS =
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[11px] font-bold';

const DRIVER_STATUS_OPTIONS: DriverStatus[] = ['online', 'offline', 'busy', 'idle', 'available'];
const VEHICLE_TYPE_OPTIONS: DriverVehicleType[] = ['bicycle', 'bike', 'car', 'van', 'truck'];
const VEHICLE_STATUS_OPTIONS: Array<'pending' | 'verified' | 'rejected'> = [
  'pending',
  'verified',
  'rejected',
];

function statusPillTone(status: DriverStatus): string {
  switch (status) {
    case 'online':
    case 'available':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'busy':
      return 'border-amber-200 bg-amber-50 text-amber-700';
    case 'idle':
      return 'border-blue-200 bg-blue-50 text-blue-700';
    case 'offline':
    default:
      return 'border-gray-200 bg-gray-50 text-gray-600';
  }
}

function vehicleStatusTone(status: string | null | undefined): string {
  switch (status) {
    case 'verified':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'rejected':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case 'pending':
    default:
      return 'border-amber-200 bg-amber-50 text-amber-700';
  }
}

interface DriverDraft {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  status: DriverStatus;
  vehicle_type: DriverVehicleType;
  vehicle_model: string;
  vehicle_plate: string;
  vehicle_status: 'pending' | 'verified' | 'rejected';
  /** Mandatory when rejecting — it's the only thing telling the driver what to
   *  fix before resubmitting, and the API rejects a note-less rejection. */
  vehicle_review_notes: string;
  zones: string;
  home_address: string;
}

function draftFromDriver(driver: ApiDriver): DriverDraft {
  return {
    first_name: driver.first_name ?? '',
    last_name: driver.last_name ?? '',
    email: driver.email ?? '',
    phone: driver.phone ?? '',
    status: driver.status,
    vehicle_type: driver.vehicle?.type ?? 'car',
    vehicle_model: driver.vehicle?.model ?? '',
    vehicle_plate: driver.vehicle?.plate ?? '',
    vehicle_status: driver.vehicle_status ?? 'pending',
    vehicle_review_notes: driver.vehicle_review_notes ?? '',
    zones: (driver.zones ?? []).join(', '),
    home_address: driver.home_address ?? '',
  };
}

interface MerchantDriversTabProps {
  merchantId: string;
  /** Operating country of the merchant being viewed. The console is
   *  cross-tenant, so the admin's own session cannot supply it. */
  merchantCountryId?: number | null;
}

const MerchantDriversTab: React.FC<MerchantDriversTabProps> = ({ merchantId, merchantCountryId }) => {
  const merchantIso2 = useCountryIso2(merchantCountryId);
  const [drivers, setDrivers] = useState<ApiDriver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<DriverDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchMerchantDrivers(merchantId)
      .then((rows) => {
        if (cancelled) return;
        setDrivers(rows);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load drivers');
        setDrivers([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [merchantId, refreshTick]);

  const startEdit = (driver: ApiDriver) => {
    setEditingId(driver.id);
    setDraft(draftFromDriver(driver));
    setSaveError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(null);
    setSaveError('');
  };

  const patch = <K extends keyof DriverDraft>(key: K, value: DriverDraft[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = async (driver: ApiDriver) => {
    if (!draft) return;
    if (draft.vehicle_status === 'rejected' && !draft.vehicle_review_notes.trim()) {
      setSaveError('Add a rejection reason so the driver knows what to fix.');
      return;
    }
    setSaving(true);
    setSaveError('');
    const first = draft.first_name.trim();
    const last = draft.last_name.trim();
    const composedName = [first, last].filter(Boolean).join(' ').trim();
    const zones = draft.zones
      .split(',')
      .map((z) => z.trim())
      .filter(Boolean);
    const payload: UpdateDriverPayload = {
      first_name: first,
      last_name: last,
      name: composedName || driver.name,
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      status: draft.status,
      vehicle_type: draft.vehicle_type,
      vehicle_model: draft.vehicle_model.trim(),
      vehicle_plate: draft.vehicle_plate.trim(),
      vehicle_status: draft.vehicle_status,
      // Cleared on anything but a rejection so a stale reason doesn't stay
      // attached to a since-approved vehicle.
      vehicle_review_notes: draft.vehicle_status === 'rejected' ? draft.vehicle_review_notes.trim() : '',
      zones,
      home_address: draft.home_address.trim(),
    };
    try {
      const updated = await updateMerchantDriver(merchantId, driver.id, payload);
      setDrivers((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      cancelEdit();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save driver');
    } finally {
      setSaving(false);
    }
  };

  const sortedDrivers = useMemo(
    () => [...drivers].sort((a, b) => a.name.localeCompare(b.name)),
    [drivers],
  );

  if (loading) {
    return <InlineLoader message="Loading drivers…" />;
  }

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium">{error}</span>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="text-[11px] font-semibold text-rose-700 underline hover:text-rose-900"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (sortedDrivers.length === 0) {
    return <EmptyState message="No drivers yet" hint="Drivers added by this merchant will appear here." />;
  }

  return (
    <div className="space-y-2.5">
      {sortedDrivers.map((driver) => {
        const isEditing = editingId === driver.id;
        const initials = (driver.name || '?').slice(0, 2).toUpperCase();
        return (
          <div
            key={driver.id}
            className="rounded-xl border border-gray-200 bg-white p-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#2548AB]/10 text-[12px] font-bold text-[#2548AB]">
                  {driver.avatar_url ? (
                    <img src={driver.avatar_url} alt={driver.name} className="h-full w-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-gray-900">{driver.name}</p>
                  <p className="truncate text-[11px] text-gray-500">
                    {driver.email || driver.phone || 'No contact on file'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={`${PILL_CLASS} ${statusPillTone(driver.status)} capitalize`}>
                  {driver.status}
                </span>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => startEdit(driver)}
                    className="rounded-lg border border-[#2548AB] bg-[#2548AB] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
                  >
                    Edit
                  </button>
                )}
              </div>
            </div>

            {!isEditing && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                <span className="capitalize">{driver.vehicle?.type || 'vehicle'}</span>
                {driver.vehicle?.model && <span>· {driver.vehicle.model}</span>}
                {driver.vehicle?.plate && (
                  <span className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[10px] text-gray-600">
                    {driver.vehicle.plate}
                  </span>
                )}
                {driver.vehicle_status && (
                  <span className={`${PILL_CLASS} ${vehicleStatusTone(driver.vehicle_status)} capitalize`}>
                    {driver.vehicle_status}
                  </span>
                )}
              </div>
            )}

            {isEditing && draft && (
              <div className="mt-3.5 space-y-3 border-t border-gray-100 pt-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLASS}>First name</label>
                    <input
                      className={INPUT_CLASS}
                      value={draft.first_name}
                      onChange={(e) => patch('first_name', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Last name</label>
                    <input
                      className={INPUT_CLASS}
                      value={draft.last_name}
                      onChange={(e) => patch('last_name', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Email</label>
                    <input
                      type="email"
                      className={INPUT_CLASS}
                      value={draft.email}
                      onChange={(e) => patch('email', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Phone</label>
                    <CountryPhoneInput
                      defaultCountryIso2={merchantIso2}
                      value={draft.phone}
                      onChange={(v) => patch('phone', v)}
                      compact
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Status</label>
                    <select
                      className={INPUT_CLASS}
                      value={draft.status}
                      onChange={(e) => patch('status', e.target.value as DriverStatus)}
                    >
                      {DRIVER_STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s} className="capitalize">
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Vehicle type</label>
                    <select
                      className={INPUT_CLASS}
                      value={draft.vehicle_type}
                      onChange={(e) => patch('vehicle_type', e.target.value as DriverVehicleType)}
                    >
                      {VEHICLE_TYPE_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t.charAt(0).toUpperCase() + t.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Vehicle model</label>
                    <input
                      className={INPUT_CLASS}
                      value={draft.vehicle_model}
                      onChange={(e) => patch('vehicle_model', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Vehicle plate</label>
                    <input
                      className={INPUT_CLASS}
                      value={draft.vehicle_plate}
                      onChange={(e) => patch('vehicle_plate', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Vehicle status</label>
                    <select
                      className={INPUT_CLASS}
                      value={draft.vehicle_status}
                      onChange={(e) =>
                        patch('vehicle_status', e.target.value as 'pending' | 'verified' | 'rejected')
                      }
                    >
                      {VEHICLE_STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {/* The driver reads this note in their app and resubmits
                      against it, so a rejection can't be saved without one. */}
                  {draft.vehicle_status === 'rejected' && (
                    <div>
                      <label className={LABEL_CLASS}>Rejection reason<RequiredMark /></label>
                      <input
                        className={INPUT_CLASS}
                        value={draft.vehicle_review_notes}
                        onChange={(e) => patch('vehicle_review_notes', e.target.value)}
                        placeholder="e.g. Upload a photo of the back of the vehicle"
                      />
                    </div>
                  )}
                  <div>
                    <label className={LABEL_CLASS}>Zones</label>
                    <input
                      className={INPUT_CLASS}
                      value={draft.zones}
                      onChange={(e) => patch('zones', e.target.value)}
                      placeholder="Comma-separated, e.g. North, Downtown"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className={LABEL_CLASS}>Home address</label>
                    <input
                      className={INPUT_CLASS}
                      value={draft.home_address}
                      onChange={(e) => patch('home_address', e.target.value)}
                      placeholder="Driver base / home address"
                    />
                  </div>
                </div>

                {saveError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                    {saveError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={cancelEdit}
                    disabled={saving}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-[11px] font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSave(driver)}
                    disabled={saving}
                    className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1e3d8f] disabled:opacity-60"
                  >
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default MerchantDriversTab;
