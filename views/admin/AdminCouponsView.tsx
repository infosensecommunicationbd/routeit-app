import React, { useCallback, useEffect, useState } from 'react';
import EmptyState from '../../components/common/EmptyState';
import InlineLoader from '../../components/common/InlineLoader';
import ModalShell from '../../components/common/ModalShell';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import RequiredMark from '../../components/common/RequiredMark';
import AdminPageHeader from './components/AdminPageHeader';
import { formatAdminDateTime } from './formatters';
import { formatCentsAsCurrency } from '../../utils/money';
import { adminCan } from '../../services/platformAdmin';
import {
  createCoupon,
  deleteCoupon,
  fetchCoupons,
  updateCoupon,
  type Coupon,
  type CouponInput,
} from '../../services/platformBilling';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

const formatDate = (iso: string | null): string => formatAdminDateTime(iso, 'Never');

const AdminCouponsView: React.FC = () => {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [busy, setBusy] = useState(false);

  // Create form
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [amount, setAmount] = useState('10');
  const [currency, setCurrency] = useState('USD');
  const [duration, setDuration] = useState<'once' | 'repeating' | 'forever'>('once');
  const [durationMonths, setDurationMonths] = useState('3');
  const [maxRedemptions, setMaxRedemptions] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [formError, setFormError] = useState('');

  const canManage = adminCan('platform.billing.manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCoupons(await fetchCoupons());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load coupons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setCode('');
    setName('');
    setType('percent');
    setAmount('10');
    setCurrency('USD');
    setDuration('once');
    setDurationMonths('3');
    setMaxRedemptions('');
    setExpiresAt('');
    setFormError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!code.trim()) {
      setFormError('Enter a code.');
      return;
    }

    const amountValue = Number(amount);
    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      setFormError('Enter a discount amount.');
      return;
    }
    if (type === 'percent' && amountValue > 100) {
      setFormError('A percentage discount cannot exceed 100.');
      return;
    }

    const payload: CouponInput = {
      code: code.trim().toUpperCase(),
      name: name.trim() || null,
      type,
      // Percent is a whole number; fixed is entered in major units and stored
      // as cents, the same convention as plan prices.
      amount: type === 'percent' ? Math.round(amountValue) : Math.round(amountValue * 100),
      currency: type === 'fixed' ? currency.trim().toUpperCase() : null,
      duration,
      duration_months: duration === 'repeating' ? Number(durationMonths) || 1 : null,
      max_redemptions: maxRedemptions.trim() === '' ? null : Number(maxRedemptions),
      expires_at: expiresAt || null,
      is_active: true,
    };

    setBusy(true);
    setFormError('');
    try {
      const coupon = await createCoupon(payload);
      setCoupons((prev) => [coupon, ...prev]);
      setCreating(false);
      resetForm();
      setNotice(`Coupon ${coupon.code} created.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create the coupon.');
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (coupon: Coupon) => {
    setBusy(true);
    try {
      const updated = await updateCoupon(coupon.id, { is_active: !coupon.is_active });
      setCoupons((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      setNotice(`${updated.code} ${updated.is_active ? 'activated' : 'deactivated'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the coupon.');
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setDeleteError('');
    try {
      await deleteCoupon(deleteTarget.id);
      setCoupons((prev) => prev.filter((row) => row.id !== deleteTarget.id));
      setNotice(`Coupon ${deleteTarget.code} deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      // A redeemed coupon cannot be deleted — it is part of the billing
      // record for the invoices it discounted. Keep the reason visible.
      setDeleteError(err instanceof Error ? err.message : 'Could not delete the coupon.');
    } finally {
      setBusy(false);
    }
  };

  const describeDiscount = (coupon: Coupon): string =>
    coupon.type === 'percent'
      ? `${coupon.amount}% off`
      : `${formatCentsAsCurrency(coupon.amount, coupon.currency ?? 'USD')} off`;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Revenue"
        title="Coupons"
        description="Discounts against a merchant's subscription. Separate from the promo codes a merchant's own customers use on deliveries."
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setCreating(true);
              }}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700"
            >
              Create coupon
            </button>
          ) : undefined
        }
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

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8">
            <InlineLoader message="Loading coupons…" />
          </div>
        ) : coupons.length === 0 ? (
          <div className="p-8">
            <EmptyState
              message="No coupons yet."
              hint="Create one to discount a merchant's subscription when you raise their next invoice."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Code</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Discount</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Duration</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Redeemed</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Expires</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</th>
                  {canManage && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody>
                {coupons.map((coupon) => (
                  <tr key={coupon.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <span className="font-mono text-[13px] font-semibold text-slate-900">{coupon.code}</span>
                      {coupon.name && <div className="text-[11px] text-slate-500">{coupon.name}</div>}
                      {/* A coupon that never reached Stripe discounts locally raised
                          invoices only — a card-paying merchant would type it and be
                          told it is invalid. Silent failure here is worse than an
                          ugly row, so it is called out where the code is. */}
                      {coupon.works_at_checkout === false && (
                        <div className="mt-1 text-[11px] font-semibold text-amber-700">
                          {coupon.stripe_sync_error
                            ? `Not live at checkout — ${coupon.stripe_sync_error}`
                            : 'Invoiced merchants only — not accepted at card checkout.'}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-slate-700">{describeDiscount(coupon)}</td>
                    <td className="px-4 py-3 text-[13px] text-slate-600">
                      {coupon.duration === 'repeating'
                        ? `${coupon.duration_months} months`
                        : coupon.duration === 'once'
                          ? 'One invoice'
                          : 'Forever'}
                    </td>
                    <td className="px-4 py-3 text-right text-[13px] tabular-nums text-slate-700">
                      {coupon.redeemed_count}
                      {coupon.max_redemptions !== null && (
                        <span className="text-slate-400"> / {coupon.max_redemptions}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-[12px] text-slate-500">{formatDate(coupon.expires_at)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          coupon.is_redeemable
                            ? 'bg-emerald-50 text-emerald-700'
                            : coupon.is_active
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {coupon.is_redeemable ? 'Redeemable' : coupon.is_active ? 'Exhausted' : 'Inactive'}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleActive(coupon)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-400 disabled:opacity-40"
                          >
                            {coupon.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setDeleteTarget(coupon);
                              setDeleteError('');
                            }}
                            className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 transition hover:border-rose-400 disabled:opacity-40"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ModalShell
        open={creating}
        title="Create a coupon"
        subtitle="Applied when raising an invoice for a merchant's subscription."
        isBusy={busy}
        onClose={() => setCreating(false)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              disabled={busy}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="coupon-form"
              disabled={busy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {busy ? 'Creating…' : 'Create coupon'}
            </button>
          </div>
        }
      >
        <form id="coupon-form" onSubmit={submit} className="space-y-4">
          {formError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
              {formError}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="coupon-code" className={labelClass}>
                Code<RequiredMark />
              </label>
              <input
                id="coupon-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="LAUNCH20"
                className={`${inputClass} font-mono`}
              />
              <p className="mt-1 text-[11px] text-slate-400">Cannot be changed once created.</p>
            </div>

            <div>
              <label htmlFor="coupon-name" className={labelClass}>
                Internal name
              </label>
              <input
                id="coupon-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Launch promotion"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="coupon-type" className={labelClass}>
                Discount type<RequiredMark />
              </label>
              <select
                id="coupon-type"
                required
                value={type}
                onChange={(e) => setType(e.target.value as 'percent' | 'fixed')}
                className={inputClass}
              >
                <option value="percent">Percentage</option>
                <option value="fixed">Fixed amount</option>
              </select>
            </div>

            <div>
              <label htmlFor="coupon-amount" className={labelClass}>
                Amount<RequiredMark />
              </label>
              <div className="flex gap-2">
                <input
                  id="coupon-amount"
                  type="number"
                  min="1"
                  max={type === 'percent' ? 100 : undefined}
                  step={type === 'percent' ? '1' : '0.01'}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={inputClass}
                />
                {type === 'fixed' && (
                  <input
                    type="text"
                    maxLength={3}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                    aria-label="Discount currency"
                    className="w-20 rounded-lg border border-slate-200 px-2 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                )}
              </div>
            </div>

            <div>
              <label htmlFor="coupon-duration" className={labelClass}>
                Applies to
              </label>
              <select
                id="coupon-duration"
                value={duration}
                onChange={(e) => setDuration(e.target.value as 'once' | 'repeating' | 'forever')}
                className={inputClass}
              >
                <option value="once">One invoice</option>
                <option value="repeating">A number of months</option>
                <option value="forever">Every invoice</option>
              </select>
            </div>

            {duration === 'repeating' && (
              <div>
                <label htmlFor="coupon-months" className={labelClass}>
                  Months<RequiredMark />
                </label>
                <input
                  id="coupon-months"
                  type="number"
                  min="1"
                  max="120"
                  required
                  value={durationMonths}
                  onChange={(e) => setDurationMonths(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label htmlFor="coupon-max" className={labelClass}>
                Maximum redemptions
              </label>
              <input
                id="coupon-max"
                type="number"
                min="1"
                value={maxRedemptions}
                onChange={(e) => setMaxRedemptions(e.target.value)}
                placeholder="Unlimited"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="coupon-expires" className={labelClass}>
                Expires
              </label>
              <input
                id="coupon-expires"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </form>
      </ModalShell>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete ${deleteTarget.code}?` : ''}
        message="A coupon that has already been redeemed is part of the billing record for the invoices it discounted, so the API refuses to delete it. Deactivate it instead to stop new redemptions."
        error={deleteError || undefined}
        confirmLabel="Delete coupon"
        variant="danger"
        isBusy={busy}
        onConfirm={() => void runDelete()}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError('');
        }}
      />
    </div>
  );
};

export default AdminCouponsView;
