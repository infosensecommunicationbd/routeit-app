import React, { useEffect, useRef, useState } from 'react';
import RequiredMark from '../../../../../components/common/RequiredMark';
import type { DiscountType, LoyaltyReward, RewardInput } from '../../../../../services/loyalty';

/**
 * Create / edit a single reward. Lives in its own modal so the
 * RewardCatalogSection table stays clean. Validates minimally (name required,
 * value ≥ 0, cost ≥ 1) and surfaces a thrown backend error inline.
 *
 * `discount_value` and `min_order` are authored in UI units (dollars for fixed,
 * percent number for percent) — the service converts to cents/basis points.
 */

interface RewardDialogProps {
  /** The reward being edited, or null when creating a new one. */
  reward: LoyaltyReward | null;
  onClose: () => void;
  onSave: (input: RewardInput) => Promise<void>;
}

const inputClass =
  'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all';
const labelClass = 'block text-xs font-medium text-gray-700 mb-1.5 tracking-wide';

// Numbers are edited as strings so the inputs stay controlled mid-edit.
const numOr = (value: string, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const RewardDialog: React.FC<RewardDialogProps> = ({ reward, onClose, onSave }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('fixed');
  const [discountValue, setDiscountValue] = useState('');
  const [minOrder, setMinOrder] = useState('');
  const [costPoints, setCostPoints] = useState('');
  const [expiryDays, setExpiryDays] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Mirror the ActionModal a11y pattern: Escape closes the dialog and focus
  // moves into the panel on open.
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    dialogRef.current?.focus();
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (reward) {
      setName(reward.name);
      setDescription(reward.description ?? '');
      setDiscountType(reward.discount_type);
      setDiscountValue(String(reward.discount_value));
      setMinOrder(reward.min_order != null ? String(reward.min_order) : '');
      setCostPoints(String(reward.cost_points));
      setExpiryDays(reward.coupon_expiry_days != null ? String(reward.coupon_expiry_days) : '');
      setIsActive(reward.is_active);
    } else {
      setName('');
      setDescription('');
      setDiscountType('fixed');
      setDiscountValue('');
      setMinOrder('');
      setCostPoints('');
      setExpiryDays('');
      setIsActive(true);
    }
    setError('');
  }, [reward]);

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter a name for this reward.');
      return;
    }
    const value = numOr(discountValue, -1);
    if (value < 0) {
      setError('Enter a discount value of 0 or more.');
      return;
    }
    if (discountType === 'percent' && value > 100) {
      setError('A percent discount cannot be more than 100.');
      return;
    }
    const cost = numOr(costPoints, 0);
    if (cost < 1) {
      setError('Each reward must cost at least 1.');
      return;
    }

    const input: RewardInput = {
      name: trimmedName,
      description: description.trim() ? description.trim() : null,
      discount_type: discountType,
      discount_value: value,
      min_order: minOrder.trim() ? numOr(minOrder) : null,
      cost_points: Math.round(cost),
      coupon_expiry_days: expiryDays.trim() ? Math.round(numOr(expiryDays)) : null,
      is_active: isActive,
    };

    setSaving(true);
    setError('');
    try {
      await onSave(input);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this reward.');
      setSaving(false);
    }
  };

  const valueSuffix = discountType === 'fixed' ? '$' : '%';

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={reward ? 'Edit reward' : 'Add reward'}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h4 className="text-sm font-semibold text-gray-900">
              {reward ? 'Edit reward' : 'Add reward'}
            </h4>
            <p className="text-xs text-gray-500 mt-0.5">
              An offer customers redeem with their rewards balance
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
          >
            <span className="text-lg leading-none">&times;</span>
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-6 space-y-4">
          <div>
            <label className={labelClass}>Name<RequiredMark /></label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="$5 off your order"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Description (optional)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Short note shown to customers"
              className={`${inputClass} resize-none`}
            />
          </div>

          <div>
            <label className={labelClass}>Discount type</label>
            <div className="grid grid-cols-2 gap-2">
              {(['fixed', 'percent'] as DiscountType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setDiscountType(type)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    discountType === type
                      ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB]'
                      : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {type === 'fixed' ? 'Fixed amount' : 'Percent off'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>
                {discountType === 'fixed' ? 'Amount ($)' : 'Percent (%)'}
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={discountType === 'percent' ? 100 : undefined}
                  step={discountType === 'fixed' ? '0.01' : '1'}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                  className={`${inputClass} pr-9`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-gray-400">
                  {valueSuffix}
                </span>
              </div>
            </div>
            <div>
              <label className={labelClass}>Cost (rewards)<RequiredMark /></label>
              <input
                type="number"
                min={1}
                step="1"
                value={costPoints}
                onChange={(e) => setCostPoints(e.target.value)}
                placeholder="100"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Minimum order ($, optional)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                placeholder="No minimum"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Coupon expiry (days, optional)</label>
              <input
                type="number"
                min={0}
                step="1"
                value={expiryDays}
                onChange={(e) => setExpiryDays(e.target.value)}
                placeholder="Tenant default"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
            <div>
              <p className="text-sm text-gray-700">Active</p>
              <p className="text-[11px] text-gray-500">Customers can only redeem active rewards</p>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600">{error}</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-medium text-gray-600 rounded-lg hover:bg-gray-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={saving}
            className="px-5 py-2.5 bg-[#2548AB] text-white text-xs font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-50"
          >
            {saving ? 'Saving…' : reward ? 'Save changes' : 'Add reward'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RewardDialog;
