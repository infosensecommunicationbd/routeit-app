import React, { useEffect, useMemo, useState } from 'react';
import {
  fetchMerchantCustomers,
  updateMerchantCustomer,
} from '../../../services/adminMerchants';
import type {
  ApiCustomer,
  CustomerType,
  CustomerStatus,
  UpdateCustomerPayload,
} from '../../../services/customers';
import InlineLoader from '../../../components/common/InlineLoader';
import EmptyState from '../../../components/common/EmptyState';
import CountryPhoneInput from '../../../components/common/CountryPhoneInput';
import { useCountryIso2 } from '../../../utils/useMerchantCountry';
import ToggleSwitch from '../../../components/common/ToggleSwitch';

// ---------------------------------------------------------------------------
// Platform-admin: per-merchant customers tab
// ---------------------------------------------------------------------------
// Lists every customer belonging to one merchant (cross-tenant admin read)
// and lets the operator edit the full customer record inline. Addresses are
// rendered read-only. Matches the admin design tokens.
// ---------------------------------------------------------------------------

const INPUT_CLASS =
  'w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20';
const LABEL_CLASS = 'mb-1.5 block text-[11px] font-semibold text-gray-700';
const PILL_CLASS =
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[11px] font-bold';

const CUSTOMER_TYPE_OPTIONS: CustomerType[] = ['new', 'regular', 'vip'];
const CUSTOMER_STATUS_OPTIONS: CustomerStatus[] = ['active', 'inactive', 'blocked'];

const TODAY_ISO = new Date().toISOString().slice(0, 10);

function statusPillTone(status: CustomerStatus): string {
  switch (status) {
    case 'active':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'blocked':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case 'inactive':
    default:
      return 'border-gray-200 bg-gray-50 text-gray-600';
  }
}

function typePillTone(type: CustomerType): string {
  switch (type) {
    case 'vip':
      return 'border-amber-200 bg-amber-50 text-amber-700';
    case 'regular':
      return 'border-blue-200 bg-blue-50 text-blue-700';
    case 'new':
    default:
      return 'border-gray-200 bg-gray-50 text-gray-600';
  }
}

interface CustomerDraft {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  type: CustomerType;
  status: CustomerStatus;
  delivery_instructions: string;
  date_of_birth: string;
  tags: string;
  internal_notes: string;
  marketing_opt_in: boolean;
}

function draftFromCustomer(customer: ApiCustomer): CustomerDraft {
  return {
    first_name: customer.first_name ?? '',
    last_name: customer.last_name ?? '',
    email: customer.email ?? '',
    phone: customer.phone ?? '',
    type: customer.type,
    status: customer.status,
    delivery_instructions: customer.delivery_instructions ?? '',
    date_of_birth: customer.date_of_birth ?? '',
    tags: (customer.tags ?? []).join(', '),
    internal_notes: customer.internal_notes ?? '',
    marketing_opt_in: customer.marketing_opt_in ?? false,
  };
}

interface MerchantCustomersTabProps {
  merchantId: string;
  /** Operating country of the merchant being viewed. The console is
   *  cross-tenant, so the admin's own session cannot supply it. */
  merchantCountryId?: number | null;
}

const MerchantCustomersTab: React.FC<MerchantCustomersTabProps> = ({ merchantId, merchantCountryId }) => {
  const merchantIso2 = useCountryIso2(merchantCountryId);
  const [customers, setCustomers] = useState<ApiCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<CustomerDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchMerchantCustomers(merchantId)
      .then((rows) => {
        if (cancelled) return;
        setCustomers(rows);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load customers');
        setCustomers([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [merchantId, refreshTick]);

  const startEdit = (customer: ApiCustomer) => {
    setEditingId(customer.id);
    setDraft(draftFromCustomer(customer));
    setSaveError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(null);
    setSaveError('');
  };

  const patch = <K extends keyof CustomerDraft>(key: K, value: CustomerDraft[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = async (customer: ApiCustomer) => {
    if (!draft) return;
    setSaving(true);
    setSaveError('');
    const first = draft.first_name.trim();
    const last = draft.last_name.trim();
    const composedName = [first, last].filter(Boolean).join(' ').trim();
    const tags = draft.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const payload: UpdateCustomerPayload = {
      first_name: first,
      last_name: last,
      name: composedName || customer.name,
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      type: draft.type,
      status: draft.status,
      delivery_instructions: draft.delivery_instructions.trim(),
      date_of_birth: draft.date_of_birth ? draft.date_of_birth : null,
      tags,
      internal_notes: draft.internal_notes.trim(),
      marketing_opt_in: draft.marketing_opt_in,
    };
    try {
      const updated = await updateMerchantCustomer(merchantId, customer.id, payload);
      setCustomers((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      cancelEdit();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save customer');
    } finally {
      setSaving(false);
    }
  };

  const sortedCustomers = useMemo(
    () => [...customers].sort((a, b) => a.name.localeCompare(b.name)),
    [customers],
  );

  if (loading) {
    return <InlineLoader message="Loading customers…" />;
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

  if (sortedCustomers.length === 0) {
    return <EmptyState message="No customers yet" hint="Customers of this merchant will appear here." />;
  }

  return (
    <div className="space-y-2.5">
      {sortedCustomers.map((customer) => {
        const isEditing = editingId === customer.id;
        const initials = (customer.name || '?').slice(0, 2).toUpperCase();
        const addresses = customer.addresses ?? [];
        return (
          <div
            key={customer.id}
            className="rounded-xl border border-gray-200 bg-white p-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#2548AB]/10 text-[12px] font-bold text-[#2548AB]">
                  {customer.avatar_url ? (
                    <img src={customer.avatar_url} alt={customer.name} className="h-full w-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-gray-900">{customer.name}</p>
                  <p className="truncate text-[11px] text-gray-500">
                    {customer.email || customer.phone || 'No contact on file'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={`${PILL_CLASS} ${typePillTone(customer.type)} uppercase`}>
                  {customer.type}
                </span>
                <span className={`${PILL_CLASS} ${statusPillTone(customer.status)} capitalize`}>
                  {customer.status}
                </span>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => startEdit(customer)}
                    className="rounded-lg border border-[#2548AB] bg-[#2548AB] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
                  >
                    Edit
                  </button>
                )}
              </div>
            </div>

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
                    <label className={LABEL_CLASS}>Type</label>
                    <select
                      className={INPUT_CLASS}
                      value={draft.type}
                      onChange={(e) => patch('type', e.target.value as CustomerType)}
                    >
                      {CUSTOMER_TYPE_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t === 'vip' ? 'VIP' : t.charAt(0).toUpperCase() + t.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Status</label>
                    <select
                      className={INPUT_CLASS}
                      value={draft.status}
                      onChange={(e) => patch('status', e.target.value as CustomerStatus)}
                    >
                      {CUSTOMER_STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Date of birth</label>
                    <input
                      type="date"
                      max={TODAY_ISO}
                      className={INPUT_CLASS}
                      value={draft.date_of_birth}
                      onChange={(e) => patch('date_of_birth', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Tags</label>
                    <input
                      className={INPUT_CLASS}
                      value={draft.tags}
                      onChange={(e) => patch('tags', e.target.value)}
                      placeholder="Comma-separated, e.g. wholesale, priority"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className={LABEL_CLASS}>Delivery instructions</label>
                    <textarea
                      rows={2}
                      className={INPUT_CLASS}
                      value={draft.delivery_instructions}
                      onChange={(e) => patch('delivery_instructions', e.target.value)}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className={LABEL_CLASS}>Internal notes</label>
                    <textarea
                      rows={2}
                      className={INPUT_CLASS}
                      value={draft.internal_notes}
                      onChange={(e) => patch('internal_notes', e.target.value)}
                    />
                  </div>
                  <div className="col-span-2 flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5">
                    <div>
                      <p className="text-[12px] font-semibold text-gray-800">Marketing opt-in</p>
                      <p className="text-[11px] text-gray-500">Customer consents to promotional comms.</p>
                    </div>
                    <ToggleSwitch
                      checked={draft.marketing_opt_in}
                      onChange={(next) => patch('marketing_opt_in', next)}
                      tone="success"
                    />
                  </div>
                </div>

                {addresses.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-gray-400">
                      Addresses (read-only)
                    </p>
                    <div className="space-y-1.5">
                      {addresses.map((addr) => (
                        <div
                          key={addr.id}
                          className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-[11px] text-gray-600"
                        >
                          <span className="font-semibold text-gray-700">{addr.label}</span>
                          {addr.is_default && (
                            <span className="ml-1.5 rounded-full border border-blue-200 bg-blue-50 px-1.5 py-px text-[10px] font-bold text-blue-700">
                              Default
                            </span>
                          )}
                          <p className="mt-0.5 break-words">
                            {[addr.street, addr.city, addr.state, addr.postal_code, addr.country]
                              .filter(Boolean)
                              .join(', ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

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
                    onClick={() => handleSave(customer)}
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

export default MerchantCustomersTab;
