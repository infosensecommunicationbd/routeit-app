import React, { useCallback, useEffect, useState } from 'react';
import InlineLoader from '../../components/common/InlineLoader';
import AdminPageHeader from './components/AdminPageHeader';
import { adminCan } from '../../services/platformAdmin';
import {
  fetchPlatformSettings,
  updatePlatformSettings,
  type BillingIdentity,
  type PlatformSettings,
  type SettingsPayload,
} from '../../services/platformConfig';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

/**
 * A switch with its consequence spelled out.
 *
 * Every setting on this page changes what happens to real merchants, and
 * several of them do it silently — closing signups produces no visible change
 * anywhere in the console. The description is not decoration; it is the only
 * feedback some of these give.
 */
const Toggle: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  tone?: 'default' | 'warning';
  onChange: (value: boolean) => void;
}> = ({ label, description, checked, disabled, tone = 'default', onChange }) => (
  <div
    className={`flex items-start justify-between gap-4 rounded-xl border p-4 ${
      checked && tone === 'warning' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'
    }`}
  >
    <div className="min-w-0">
      <p className="text-[13px] font-semibold text-slate-900">{label}</p>
      <p className="mt-0.5 text-[12px] leading-relaxed text-slate-600">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${
        checked ? (tone === 'warning' ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-slate-300'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? 'left-[22px]' : 'left-0.5'
        }`}
      />
    </button>
  </div>
);

const AdminPlatformSettingsView: React.FC = () => {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [draft, setDraft] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const canManage = adminCan('platform.settings.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await fetchPlatformSettings();
      setData(payload);
      setDraft(payload.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load platform settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * Toggles save immediately; text fields save on an explicit action.
   *
   * A switch that needs a separate Save is a switch people leave half-flipped
   * — and for maintenance mode that means believing the site is down when it
   * is not. Free text is different: saving on every keystroke would write a
   * partial sentence.
   */
  const patch = async (changes: Partial<PlatformSettings>, message: string) => {
    if (!draft) return;
    const next = { ...draft, ...changes };
    setDraft(next);
    setBusy(true);
    setError('');
    try {
      await updatePlatformSettings(changes);
      setNotice(message);
    } catch (err) {
      setDraft(draft); // roll back the optimistic flip
      setError(err instanceof Error ? err.message : 'Could not save that setting.');
    } finally {
      setBusy(false);
    }
  };

  // The identity is one object saved with one button, so its fields edit the
  // draft locally and `patch` sends the whole block.
  const setBillingField = (key: keyof BillingIdentity, value: string) => {
    setDraft((prev) => (prev
      ? {
        ...prev,
        billing_identity: {
          ...prev.billing_identity,
          [key]: key === 'terms_days' ? (value === '' ? 0 : Number(value)) : value,
        },
      }
      : prev));
  };

  if (loading || !draft) {
    return (
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Platform" title="Settings" description="Platform-wide switches." />
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <InlineLoader message="Loading platform settings…" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Platform"
        title="Settings"
        description="Switches that affect every merchant. Toggles save as you flip them; text saves when you press the button next to it."
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-medium text-emerald-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-[12px] font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[13px] font-medium text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="text-[12px] font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* ---- Availability ---- */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Availability</h3>

        <Toggle
          label="Maintenance mode"
          description="Apps and portals show a maintenance message instead of failing in whatever way a half-available backend fails."
          checked={draft.maintenance_mode}
          disabled={!canManage || busy}
          tone="warning"
          onChange={(value) =>
            void patch({ maintenance_mode: value }, value ? 'Maintenance mode is ON.' : 'Maintenance mode off.')
          }
        />

        {draft.maintenance_mode && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <label htmlFor="maintenance-message" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Maintenance message
            </label>
            <div className="flex gap-2">
              <input
                id="maintenance-message"
                type="text"
                value={draft.maintenance_message ?? ''}
                onChange={(e) => setDraft({ ...draft, maintenance_message: e.target.value })}
                placeholder="Back at 03:00 UTC."
                disabled={!canManage}
                className={inputClass}
              />
              <button
                type="button"
                disabled={!canManage || busy}
                onClick={() => void patch({ maintenance_message: draft.maintenance_message }, 'Message saved.')}
                className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        )}

        <Toggle
          label="Signups open"
          description="When closed, the merchant signup form is refused. Existing merchants are unaffected — this stops the estate growing without taking anyone down."
          checked={draft.signups_open}
          disabled={!canManage || busy}
          onChange={(value) =>
            void patch({ signups_open: value }, value ? 'Signups opened.' : 'Signups are now CLOSED.')
          }
        />

        <Toggle
          label="Require approval for new merchants"
          description="New signups land in the approval queue and cannot operate until an admin decides. Off means they are approved on arrival, which is how it works today."
          checked={draft.require_merchant_approval}
          disabled={!canManage || busy}
          onChange={(value) =>
            void patch(
              { require_merchant_approval: value },
              value ? 'New signups now need approval.' : 'New signups are approved automatically.',
            )
          }
        />
      </section>

      {/* ---- Announcement ---- */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Announcement banner</h3>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-[12px] text-slate-600">
            Shown across signed-in surfaces. Leave the message blank to remove it.
          </p>

          <div className="mt-3 space-y-3">
            <input
              type="text"
              value={draft.announcement ?? ''}
              onChange={(e) => setDraft({ ...draft, announcement: e.target.value })}
              placeholder="Planned maintenance this Sunday 02:00–04:00 UTC."
              aria-label="Announcement message"
              disabled={!canManage}
              className={inputClass}
            />

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="announcement-level" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Level
                </label>
                <select
                  id="announcement-level"
                  value={draft.announcement_level}
                  onChange={(e) =>
                    setDraft({ ...draft, announcement_level: e.target.value as PlatformSettings['announcement_level'] })
                  }
                  disabled={!canManage}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-[13px] text-slate-800 focus:border-slate-900 focus:outline-none"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </select>
              </div>

              <div>
                <label htmlFor="announcement-until" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Hide after
                </label>
                <input
                  id="announcement-until"
                  type="datetime-local"
                  value={draft.announcement_until ? draft.announcement_until.slice(0, 16) : ''}
                  onChange={(e) => setDraft({ ...draft, announcement_until: e.target.value || null })}
                  disabled={!canManage}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-[13px] text-slate-800 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={!canManage || busy}
                onClick={() =>
                  void patch(
                    {
                      announcement: draft.announcement || null,
                      announcement_level: draft.announcement_level,
                      announcement_until: draft.announcement_until,
                    },
                    draft.announcement ? 'Announcement published.' : 'Announcement cleared.',
                  )
                }
                className="rounded-lg bg-slate-900 px-4 py-2 text-[11px] font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
              >
                Save banner
              </button>
            </div>

            <p className="text-[11px] text-slate-400">
              An announcement past its hide-after time stops showing on its own — no need to come back and clear it.
            </p>
          </div>
        </div>
      </section>

      {/* ---- Signup defaults ---- */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Signup defaults</h3>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <label htmlFor="default-plan" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Plan for merchants you create
          </label>
          <div className="flex gap-2">
            <select
              id="default-plan"
              value={draft.default_plan_id ?? ''}
              onChange={(e) => setDraft({ ...draft, default_plan_id: e.target.value ? Number(e.target.value) : null })}
              disabled={!canManage}
              className={inputClass}
            >
              <option value="">No plan</option>
              {(data?.plans ?? []).map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!canManage || busy}
              onClick={() => void patch({ default_plan_id: draft.default_plan_id }, 'Default plan saved.')}
              className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
            >
              Save
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Applies to merchants created from the console. Merchants who sign up themselves pick a plan on the pricing step and stay locked until a trial or paid plan is running. A merchant with no plan is locked.
          </p>
        </div>
      </section>

      {/* ---- Billing identity ---- */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Billing identity</h3>
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
          <p className="text-[12px] leading-relaxed text-slate-600">
            Who the platform invoices as. Printed on every subscription invoice from the moment it is issued; an
            invoice already issued keeps the details it was issued with. Leave a field blank to keep its default.
          </p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {BILLING_IDENTITY_FIELDS.map((field) => (
              <div key={field.key} className={field.wide ? 'md:col-span-2' : ''}>
                <label htmlFor={`billing-${field.key}`} className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {field.label}
                </label>
                {field.multiline ? (
                  <textarea
                    id={`billing-${field.key}`}
                    rows={3}
                    value={draft.billing_identity[field.key] ?? ''}
                    onChange={(e) => setBillingField(field.key, e.target.value)}
                    disabled={!canManage}
                    className={inputClass}
                  />
                ) : (
                  <input
                    id={`billing-${field.key}`}
                    type={field.key === 'terms_days' ? 'number' : 'text'}
                    min={field.key === 'terms_days' ? 0 : undefined}
                    max={field.key === 'terms_days' ? 180 : undefined}
                    value={draft.billing_identity[field.key] ?? ''}
                    onChange={(e) => setBillingField(field.key, e.target.value)}
                    disabled={!canManage}
                    className={inputClass}
                  />
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={!canManage || busy}
            onClick={() => void patch({ billing_identity: draft.billing_identity }, 'Billing identity saved.')}
            className="rounded-lg bg-slate-900 px-4 py-2 text-[11px] font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
          >
            Save billing identity
          </button>
        </div>
      </section>
    </div>
  );
};

/** The identity form, in print order. Wide fields take the whole row. */
const BILLING_IDENTITY_FIELDS: Array<{
  key: keyof BillingIdentity;
  label: string;
  wide?: boolean;
  multiline?: boolean;
}> = [
  { key: 'legal_name', label: 'Legal name' },
  { key: 'trade_name', label: 'Trading name' },
  { key: 'address_line1', label: 'Address line 1' },
  { key: 'address_line2', label: 'Address line 2' },
  { key: 'city', label: 'City' },
  { key: 'region', label: 'State or region' },
  { key: 'postal_code', label: 'Postal code' },
  { key: 'country', label: 'Country' },
  { key: 'tax_id', label: 'Tax ID' },
  { key: 'terms_days', label: 'Payment terms (days)' },
  { key: 'email', label: 'Billing email' },
  { key: 'phone', label: 'Phone' },
  { key: 'website', label: 'Website', wide: true },
  { key: 'payment_instructions', label: 'Payment instructions', wide: true, multiline: true },
  { key: 'footer_note', label: 'Footer note', wide: true },
];

export default AdminPlatformSettingsView;
