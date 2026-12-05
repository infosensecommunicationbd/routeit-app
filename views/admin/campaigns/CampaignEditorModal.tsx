import React, { useEffect, useMemo, useState } from 'react';
import ModalShell from '../../../components/common/ModalShell';
import RequiredMark from '../../../components/common/RequiredMark';
import CampaignRulesFields from './CampaignRulesFields';
import type {
  Campaign,
  CampaignAudience,
  CampaignCountsOn,
  CampaignInput,
  CampaignOption,
} from '../../../services/platformCampaigns';
import type { CampaignDuration, CampaignType, PlanSummary } from '../../../services/platformBilling';

interface CampaignEditorModalProps {
  open: boolean;
  /** Null when creating. */
  campaign: Campaign | null;
  plans: PlanSummary[];
  types: Array<{ value: CampaignType; label: string }>;
  durations: Array<{ value: CampaignDuration; label: string }>;
  audiences: CampaignOption<CampaignAudience>[];
  countsOnOptions: CampaignOption<CampaignCountsOn>[];
  busy: boolean;
  onClose: () => void;
  onSave: (input: CampaignInput) => void;
}

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

/** ISO in, `yyyy-MM-dd` out, for the date inputs. */
const toDateInput = (iso: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

/** Priced per contract, so there is no checkout for a discount to ride on. */
const soldOnline = (plan: PlanSummary): boolean =>
  plan.price_cents > 0 && (plan.interval === 'month' || plan.interval === 'year');

/**
 * Creating and editing an offer.
 *
 * The form changes shape with the offer type, because the three types genuinely
 * need different things and showing all the fields at once would invite an
 * admin to fill in a currency for a campaign measured in days.
 *
 * - **Extra free days** needs a number of days and nothing else. It never
 *   touches Stripe: free days are applied as `trial_period_days` when the
 *   checkout session is built, so there is no coupon, no duration and no
 *   currency to set.
 * - **Percentage off** needs a percentage and how long the discount rides
 *   along — first invoice, a set number of months, or forever.
 * - **Fixed amount off** needs the same plus a currency, since an amount
 *   without one is not a figure.
 *
 * ## Auto-apply and codes are exclusive in practice
 *
 * An auto-applied campaign is attached server-side and wins over the code box
 * at checkout; Stripe will not accept both a discount and a promo-code field on
 * one session. The form says so rather than letting an admin configure a code
 * that silently never gets used.
 */
export const CampaignEditorModal: React.FC<CampaignEditorModalProps> = ({
  open,
  campaign,
  plans,
  types,
  durations,
  audiences,
  countsOnOptions,
  busy,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');
  const [type, setType] = useState<CampaignType>('extra_trial_days');
  const [value, setValue] = useState('30');
  const [currency, setCurrency] = useState('USD');
  const [duration, setDuration] = useState<CampaignDuration>('once');
  const [durationMonths, setDurationMonths] = useState('3');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [maxRedemptions, setMaxRedemptions] = useState('');
  const [planIds, setPlanIds] = useState<number[]>([]);
  const [autoApply, setAutoApply] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [audience, setAudience] = useState<CampaignAudience>('everyone');
  const [countsOn, setCountsOn] = useState<CampaignCountsOn>('checkout');
  const [formError, setFormError] = useState('');

  // Anyone who has had the offer — paying, reserved or since released —
  // was placed under the current rule and given the current terms.
  const hasTakers = campaign !== null
    && campaign.places.confirmed + campaign.places.pending + campaign.places.released > 0;
  const countsOnLocked = hasTakers;
  // Stripe never edits a coupon, so a discount's terms stay what merchants
  // were given; the server refuses a change, the form does not offer one.
  const termsLocked = hasTakers && campaign?.type !== 'extra_trial_days';

  // Reset from the campaign every time the dialog opens, so a cancelled edit
  // does not leak into the next one.
  useEffect(() => {
    if (!open) return;
    setFormError('');
    setName(campaign?.name ?? '');
    setDescription(campaign?.description ?? '');
    setCode(campaign?.code ?? '');
    setType(campaign?.type ?? 'extra_trial_days');
    setValue(String(campaign?.value ?? 30));
    setCurrency(campaign?.currency ?? 'USD');
    setDuration(campaign?.duration ?? 'once');
    setDurationMonths(String(campaign?.duration_months ?? 3));
    setStartsAt(toDateInput(campaign?.starts_at ?? null));
    setEndsAt(toDateInput(campaign?.ends_at ?? null));
    setMaxRedemptions(campaign?.max_redemptions === null || campaign?.max_redemptions === undefined ? '' : String(campaign.max_redemptions));
    setPlanIds(campaign?.plan_ids ?? []);
    setAutoApply(campaign?.auto_apply ?? true);
    setIsActive(campaign?.is_active ?? true);
    setAudience(campaign?.audience ?? 'everyone');
    setCountsOn(campaign?.counts_on ?? 'checkout');
  }, [open, campaign]);

  const isTrialDays = type === 'extra_trial_days';
  const isFixed = type === 'amount_off';

  // Switching to a discount drops plans it cannot apply to, rather than
  // leaving a selection the server will refuse.
  // Re-run on open too: a saved campaign can carry a plan that has since
  // stopped being sold online.
  useEffect(() => {
    if (!open || isTrialDays) return;
    const offline = new Set(plans.filter((plan) => !soldOnline(plan)).map((plan) => plan.id));
    setPlanIds((current) => (current.some((id) => offline.has(id)) ? current.filter((id) => !offline.has(id)) : current));
  }, [open, campaign, isTrialDays, plans]);

  const valueLabel = useMemo(() => {
    if (isTrialDays) return 'Free days';
    if (isFixed) return 'Amount off (in cents)';
    return 'Percentage off';
  }, [isTrialDays, isFixed]);

  const preview = useMemo(() => {
    const n = Number(value) || 0;
    if (isTrialDays) return `${n} extra free day${n === 1 ? '' : 's'}`;
    if (isFixed) return `${(n / 100).toFixed(2)} ${currency} off`;
    return `${n}% off`;
  }, [value, isTrialDays, isFixed, currency]);

  const submit = () => {
    setFormError('');

    if (!name.trim()) {
      setFormError('Give the campaign a name.');
      return;
    }

    const numericValue = Number(value);
    if (!Number.isFinite(numericValue) || numericValue < 1) {
      setFormError(`${valueLabel} must be at least 1.`);
      return;
    }
    if (type === 'percent_off' && numericValue > 100) {
      setFormError('A percentage discount cannot be more than 100%.');
      return;
    }
    if (isTrialDays && numericValue > 730) {
      setFormError('Free days are capped at 730. For anything longer, set up a private plan.');
      return;
    }
    if (!autoApply && !code.trim()) {
      setFormError('A campaign that is not applied automatically needs a code merchants can type.');
      return;
    }

    onSave({
      name: name.trim(),
      description: description.trim() || null,
      code: code.trim() ? code.trim().toUpperCase() : null,
      type,
      value: Math.round(numericValue),
      currency: isFixed ? currency.toUpperCase() : null,
      duration: isTrialDays ? 'once' : duration,
      duration_months: !isTrialDays && duration === 'repeating' ? Number(durationMonths) || 1 : null,
      starts_at: startsAt || null,
      ends_at: endsAt || null,
      max_redemptions: maxRedemptions.trim() ? Number(maxRedemptions) : null,
      counts_on: countsOn,
      audience,
      plan_ids: planIds.length > 0 ? planIds : null,
      auto_apply: autoApply,
      is_active: isActive,
    });
  };

  const togglePlan = (planId: number) => {
    setPlanIds((current) =>
      current.includes(planId) ? current.filter((id) => id !== planId) : [...current, planId],
    );
  };

  return (
    <ModalShell
      open={open}
      title={campaign ? `Edit ${campaign.name}` : 'New campaign'}
      subtitle="Offers apply at checkout. Merchants already on a campaign keep what they were given."
      maxWidthClass="max-w-2xl"
      isBusy={busy}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            {campaign ? 'Save campaign' : 'Start campaign'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {formError && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] font-semibold text-rose-700">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="campaign-name">
              Name<RequiredMark />
            </label>
            <input
              id="campaign-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Opening offer"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="campaign-type">
              Offer type<RequiredMark />
            </label>
            <select
              id="campaign-type"
              disabled={termsLocked}
              required
              value={type}
              onChange={(e) => setType(e.target.value as CampaignType)}
              className={inputClass}
            >
              {types.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="campaign-description">
            What merchants see
          </label>
          <input
            id="campaign-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Three extra months on us, for everyone who joins in launch month."
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className={labelClass} htmlFor="campaign-value">
              {valueLabel}<RequiredMark />
            </label>
            <input
              id="campaign-value"
              disabled={termsLocked}
              required
              type="number"
              min={1}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] font-semibold text-emerald-700">{preview}</p>
          </div>

          {isFixed && (
            <div>
              <label className={labelClass} htmlFor="campaign-currency">
                Currency<RequiredMark />
              </label>
              <input
                id="campaign-currency"
                disabled={termsLocked}
                required
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                className={inputClass}
              />
            </div>
          )}

          {!isTrialDays && (
            <div>
              <label className={labelClass} htmlFor="campaign-duration">
                Applies to
              </label>
              <select
                id="campaign-duration"
                disabled={termsLocked}
                value={duration}
                onChange={(e) => setDuration(e.target.value as CampaignDuration)}
                className={inputClass}
              >
                {durations.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isTrialDays && duration === 'repeating' && (
            <div>
              <label className={labelClass} htmlFor="campaign-months">
                Number of months<RequiredMark />
              </label>
              <input
                id="campaign-months"
                disabled={termsLocked}
                required
                type="number"
                min={1}
                max={36}
                value={durationMonths}
                onChange={(e) => setDurationMonths(e.target.value)}
                className={inputClass}
              />
            </div>
          )}
        </div>

        {termsLocked && (
          <p className="text-[12px] font-semibold text-slate-500">
            Merchants already have this discount, so what it gives is fixed. End it and start a new campaign to
            offer something different.
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className={labelClass} htmlFor="campaign-starts">
              Starts
            </label>
            <input
              id="campaign-starts"
              type="date"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="campaign-ends">
              Ends
            </label>
            <input
              id="campaign-ends"
              type="date"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="campaign-cap">
              Limit to how many merchants
            </label>
            <input
              id="campaign-cap"
              type="number"
              min={1}
              value={maxRedemptions}
              onChange={(e) => setMaxRedemptions(e.target.value)}
              placeholder="No limit"
              className={inputClass}
            />
          </div>
        </div>

        <fieldset className="rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            How merchants get it
          </legend>

          <label className="flex items-start gap-2 text-[13px] font-medium text-slate-700">
            <input
              type="checkbox"
              checked={autoApply}
              onChange={(e) => setAutoApply(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              Apply automatically to everyone who subscribes while it runs.
              <span className="mt-0.5 block text-[12px] text-slate-500">
                The offer shows on their billing page before they buy. No code to remember, and it takes
                priority over any code they might type. A free-days offer and a discount both apply
                together; of several running of one kind, the most generous wins.
              </span>
            </span>
          </label>

          <div className="mt-3">
            <label className={labelClass} htmlFor="campaign-code">
              {autoApply ? 'Code (optional)' : 'Code merchants type'}
              {!autoApply && <RequiredMark />}
            </label>
            <input
              id="campaign-code"
              data-no-sentence-case="true"
              required={!autoApply}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="LAUNCH2026"
              className={inputClass}
            />
          </div>
        </fieldset>

        <CampaignRulesFields
          audience={audience}
          countsOn={countsOn}
          audiences={audiences}
          countsOnOptions={countsOnOptions}
          hasLimit={maxRedemptions.trim() !== ''}
          countsOnLocked={countsOnLocked}
          onAudienceChange={setAudience}
          onCountsOnChange={setCountsOn}
        />

        {plans.length > 0 && (
          <fieldset className="rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Which plans
            </legend>
            <p className="mb-2 text-[12px] font-medium text-slate-500">
              Leave all unticked to offer it on every plan.
              {!isTrialDays && ' A discount follows these plans in Stripe: a merchant who moves to a plan outside them stops getting it.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {plans.map((plan) => {
                const unavailable = !isTrialDays && !soldOnline(plan);

                return (
                  <label
                    key={plan.id}
                    title={unavailable ? 'Not sold online, so a discount cannot apply to it' : undefined}
                    className={`rounded-lg border px-3 py-1.5 text-[12px] font-bold transition ${
                      unavailable
                        ? 'cursor-not-allowed border-dashed border-slate-200 text-slate-300'
                        : planIds.includes(plan.id)
                          ? 'cursor-pointer border-slate-900 bg-slate-900 text-white'
                          : 'cursor-pointer border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      disabled={unavailable}
                      checked={planIds.includes(plan.id)}
                      onChange={() => togglePlan(plan.id)}
                    />
                    {plan.name}
                    {unavailable && <span className="ml-1 font-medium">· not sold online</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Switched on
        </label>

        {isTrialDays && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] font-medium text-slate-600">
            Free days are applied at checkout on top of whatever the plan already trials for. There is nothing
            to create in Stripe for this type.
          </p>
        )}
      </div>
    </ModalShell>
  );
};

export default CampaignEditorModal;
