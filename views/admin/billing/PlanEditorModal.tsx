import React, { useEffect, useMemo, useState } from 'react';
import ModalShell from '../../../components/common/ModalShell';
import RequiredMark from '../../../components/common/RequiredMark';
import {
  createPlan,
  updatePlan,
  type FeatureDefinition,
  type Plan,
  type PlanEnforcement,
  type PlanInput,
  type PlanInterval,
} from '../../../services/platformBilling';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

interface FeatureDraft {
  enabled: boolean;
  /** Empty string means unlimited, matching the input's cleared state. */
  limitValue: string;
  enforcement: PlanEnforcement;
  /**
   * Price per unit past the limit, in MAJOR units as typed.
   *
   * Empty means no overage — the limit stays a hard cap that warns or
   * blocks, which is how every limit behaved before allowances existed and
   * is still the default. Entering a figure turns the limit into a billed
   * allowance, which is a deliberate act rather than a default anyone
   * inherits.
   */
  overage: string;
}

/**
 * The badge beside a feature name, when it needs one.
 *
 * The catalog lists more than the product enforces — features go in so a plan
 * can state them and the pricing page can render them, ahead of the call site
 * that consults them. Saying so here is the whole point: an admin unticking
 * something marked "not enforced" should know they have changed what the
 * pricing page says and nothing else.
 *
 * Baseline features are on every plan and cannot be switched off; service
 * commitments are fulfilled by people and will never be enforced, so neither
 * is flagged as a gap.
 */
function featureNote(
  feature: FeatureDefinition,
): { text: string; title: string; className: string } | null {
  if (feature.is_baseline) {
    return {
      text: 'On every plan',
      title: 'Part of the platform working normally. It cannot be withheld, so this row is read-only.',
      className: 'bg-slate-100 text-slate-500',
    };
  }

  if (feature.is_service) {
    return {
      text: 'Delivered by us',
      title: 'A commitment the team fulfils rather than something the code switches on.',
      className: 'bg-sky-50 text-sky-700',
    };
  }

  if (!feature.is_enforced) {
    return {
      text: 'Not enforced yet',
      title: 'Listed on plans and on the pricing page, but no code consults it yet — turning it off changes what we advertise, not what the merchant can do.',
      className: 'bg-amber-50 text-amber-700',
    };
  }

  return null;
}

/**
 * Create or edit a plan, including everything it grants.
 *
 * Price is entered in major units and converted to cents on submit — an admin
 * types 49, the API stores 4900. Doing the conversion once here keeps float
 * rounding out of the money path entirely.
 *
 * A blank limit means unlimited rather than zero. Zero would mean "you may not
 * create a single one", which is never what an admin who cleared a field
 * intended.
 */
const PlanEditorModal: React.FC<{
  open: boolean;
  /** Null for create. */
  plan: Plan | null;
  features: FeatureDefinition[];
  enforcementModes: Array<{ value: PlanEnforcement; label: string }>;
  onClose: () => void;
  onSaved: (plan: Plan, wasCreate: boolean) => void;
}> = ({ open, plan, features, enforcementModes, onClose, onSaved }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('0');
  const [currency, setCurrency] = useState('USD');
  const [interval, setInterval] = useState<PlanInterval>('month');
  const [trialDays, setTrialDays] = useState('0');
  const [isPublic, setIsPublic] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, FeatureDraft>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;

    setError('');
    setBusy(false);
    setName(plan?.name ?? '');
    setDescription(plan?.description ?? '');
    setPrice(plan ? String(plan.price_cents / 100) : '0');
    setCurrency(plan?.currency ?? 'USD');
    setInterval(plan?.interval ?? 'month');
    setTrialDays(String(plan?.trial_days ?? 0));
    setIsPublic(plan?.is_public ?? true);
    setIsActive(plan?.is_active ?? true);
    setIsDefault(plan?.is_default ?? false);

    const next: Record<string, FeatureDraft> = {};
    for (const feature of features) {
      const existing = plan?.features[feature.key];
      next[feature.key] = {
        enabled: existing?.enabled ?? false,
        limitValue: existing?.limit_value === null || existing?.limit_value === undefined ? '' : String(existing.limit_value),
        enforcement: existing?.enforcement ?? feature.default_enforcement,
        // Stored in cents, typed in major units — converted once at each
        // boundary so no float rounding reaches the money path.
        overage:
          existing?.overage_cents === null || existing?.overage_cents === undefined
            ? ''
            : String(existing.overage_cents / 100),
      };
    }
    setDrafts(next);
  }, [open, plan, features]);

  const grouped = useMemo(() => {
    const map = new Map<string, FeatureDefinition[]>();
    for (const feature of features) {
      const list = map.get(feature.group) ?? [];
      list.push(feature);
      map.set(feature.group, list);
    }
    return Array.from(map.entries());
  }, [features]);

  const setDraft = (key: string, patch: Partial<FeatureDraft>) => {
    setDrafts((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!name.trim()) {
      setError('Give the plan a name.');
      return;
    }

    const priceValue = Number(price);
    if (!Number.isFinite(priceValue) || priceValue < 0) {
      setError('Enter a valid price.');
      return;
    }

    const featurePayload: PlanInput['features'] = {};
    for (const feature of features) {
      const draft = drafts[feature.key];
      if (!draft) continue;

      featurePayload[feature.key] = feature.is_limit
        ? {
            limit_value: draft.limitValue.trim() === '' ? null : Number(draft.limitValue),
            enforcement: draft.enforcement,
            overage_cents:
              draft.overage.trim() === '' ? null : Math.round(Number(draft.overage) * 100),
          }
        : { enabled: draft.enabled };
    }

    const payload: PlanInput = {
      name: name.trim(),
      description: description.trim() || null,
      // Rounded once, here, so the stored value is always a whole cent.
      price_cents: Math.round(priceValue * 100),
      currency: currency.trim().toUpperCase(),
      interval,
      trial_days: Number(trialDays) || 0,
      is_public: isPublic,
      is_active: isActive,
      is_default: isDefault,
      features: featurePayload,
    };

    setBusy(true);
    setError('');
    try {
      const saved = plan ? await updatePlan(plan.id, payload) : await createPlan(payload);
      onSaved(saved, plan === null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the plan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      title={plan ? `Edit ${plan.name}` : 'Create a plan'}
      subtitle="Limits and features here decide what every merchant on this plan may do."
      maxWidthClass="max-w-3xl"
      isBusy={busy}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="plan-editor-form"
            disabled={busy}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
          >
            {busy ? 'Saving…' : plan ? 'Save plan' : 'Create plan'}
          </button>
        </div>
      }
    >
      <form id="plan-editor-form" onSubmit={submit} className="space-y-5">
        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
            {error}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="plan-name" className={labelClass}>
              Plan name<RequiredMark />
            </label>
            <input
              id="plan-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Pro"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="plan-description" className={labelClass}>
              Description
            </label>
            <textarea
              id="plan-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What this plan is for."
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="plan-price" className={labelClass}>
              Price<RequiredMark />
            </label>
            <input
              id="plan-price"
              type="number"
              min="0"
              step="0.01"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-slate-400">Enter 0 for a free plan.</p>
          </div>

          <div>
            <label htmlFor="plan-currency" className={labelClass}>
              Currency<RequiredMark />
            </label>
            <input
              id="plan-currency"
              type="text"
              required
              maxLength={3}
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              placeholder="USD"
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-slate-400">Merchants are billed in this, not their own.</p>
          </div>

          <div>
            <label htmlFor="plan-interval" className={labelClass}>
              Billing interval<RequiredMark />
            </label>
            <select
              id="plan-interval"
              required
              value={interval}
              onChange={(e) => setInterval(e.target.value as PlanInterval)}
              className={inputClass}
            >
              <option value="month">Monthly</option>
              <option value="year">Yearly</option>
              <option value="none">Custom (billed out of band)</option>
            </select>
          </div>

          <div>
            <label htmlFor="plan-trial" className={labelClass}>
              Trial days
            </label>
            <input
              id="plan-trial"
              type="number"
              min="0"
              max="365"
              value={trialDays}
              onChange={(e) => setTrialDays(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex items-center gap-5 sm:col-span-2">
            <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="rounded border-slate-300" />
              Active
            </label>
            <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="rounded border-slate-300" />
              List on the public pricing page
            </label>
            <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
              <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="rounded border-slate-300" />
              Default for new merchants
            </label>
          </div>
        </div>

        {grouped.map(([group, items]) => (
          <fieldset key={group} className="rounded-xl border border-slate-200 p-4">
            <legend className="px-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{group}</legend>

            <div className="space-y-3">
              {items.map((feature) => {
                const draft = drafts[feature.key];
                if (!draft) return null;

                return (
                  <div key={feature.key} className="flex flex-wrap items-center gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-slate-800">
                        {feature.label}
                        {featureNote(feature) && (
                          <span
                            title={featureNote(feature)?.title}
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${featureNote(feature)?.className}`}
                          >
                            {featureNote(feature)?.text}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500">{feature.description}</p>
                    </div>

                    {feature.is_limit ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          value={draft.limitValue}
                          onChange={(e) => setDraft(feature.key, { limitValue: e.target.value })}
                          placeholder="Unlimited"
                          aria-label={`${feature.label} limit`}
                          className="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[13px] tabular-nums text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                        />
                        <select
                          value={draft.enforcement}
                          onChange={(e) => setDraft(feature.key, { enforcement: e.target.value as PlanEnforcement })}
                          aria-label={`${feature.label} enforcement`}
                          className="rounded-lg border border-slate-200 px-2 py-1.5 text-[12px] text-slate-700 focus:border-slate-900 focus:outline-none"
                        >
                          {enforcementModes.map((mode) => (
                            <option key={mode.value} value={mode.value}>
                              {mode.label}
                            </option>
                          ))}
                        </select>
                        {/* Leave blank to keep the limit a hard cap. A figure
                            turns it into an allowance billed per unit past it,
                            which beats refusing a merchant's 251st delivery
                            mid-day. */}
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.overage}
                          onChange={(e) => setDraft(feature.key, { overage: e.target.value })}
                          placeholder="No overage"
                          title="Price per unit past the limit. Blank keeps it a hard cap."
                          aria-label={`${feature.label} overage price per unit`}
                          className="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[13px] tabular-nums text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                    ) : (
                      <label className={`flex items-center gap-2 text-[12px] font-medium ${feature.is_baseline ? 'text-slate-400' : 'text-slate-600'}`}>
                        <input
                          type="checkbox"
                          checked={draft.enabled}
                          disabled={feature.is_baseline}
                          onChange={(e) => setDraft(feature.key, { enabled: e.target.checked })}
                          className="rounded border-slate-300 disabled:cursor-not-allowed disabled:opacity-60"
                        />
                        Included
                      </label>
                    )}
                  </div>
                );
              })}
            </div>

            {group === 'Limits' && (
              <p className="mt-3 text-[11px] text-slate-400">
                Leave a limit blank for unlimited. "Warn" lets the merchant past it and flags them; "block" refuses.
              </p>
            )}
          </fieldset>
        ))}
      </form>
    </ModalShell>
  );
};

export default PlanEditorModal;
