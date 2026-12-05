import React, { useEffect, useRef, useState } from 'react';
import ToggleSwitch from '../../../../../components/common/ToggleSwitch';
import RequiredMark from '../../../../../components/common/RequiredMark';
import type { CouponAppliesTo, DiscountType, PublicCode, PublicCodeInput } from '../../../../../services/loyalty';

/**
 * Create / edit a single shared promo code. Same modal shape as RewardDialog.
 * Validates minimally (code required, value ≥ 0) and surfaces a thrown backend
 * error inline (e.g. a duplicate code maps to "That code already exists.").
 *
 * `discount_value` / `min_order` are authored in UI units; `valid_from` and
 * `valid_until` come straight from <input type="date"> (YYYY-MM-DD) and are sent
 * as-is or null.
 */

interface PublicCodeDialogProps {
  /** The code being edited, or null when creating a new one. */
  code: PublicCode | null;
  onClose: () => void;
  onSave: (input: PublicCodeInput) => Promise<void>;
}

const inputClass =
  'w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all';
const labelClass = 'block text-xs font-medium text-gray-700 mb-1.5 tracking-wide';

const numOr = (value: string, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const PublicCodeDialog: React.FC<PublicCodeDialogProps> = ({ code, onClose, onSave }) => {
  const [codeValue, setCodeValue] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('fixed');
  const [discountValue, setDiscountValue] = useState('');
  const [minOrder, setMinOrder] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isPublic, setIsPublic] = useState(true);
  const [appliesTo, setAppliesTo] = useState<CouponAppliesTo>('total');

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
    if (code) {
      setCodeValue(code.code);
      setName(code.name ?? '');
      setDescription(code.description ?? '');
      setDiscountType(code.discount_type);
      setDiscountValue(String(code.discount_value));
      setMinOrder(code.min_order != null ? String(code.min_order) : '');
      setUsageLimit(code.usage_limit != null ? String(code.usage_limit) : '');
      setValidFrom(code.valid_from ? code.valid_from.slice(0, 10) : '');
      setValidUntil(code.valid_until ? code.valid_until.slice(0, 10) : '');
      setIsActive(code.is_active);
      setIsPublic(code.is_public);
      setAppliesTo(code.applies_to ?? 'total');
    } else {
      setCodeValue('');
      setName('');
      setDescription('');
      setDiscountType('fixed');
      setDiscountValue('');
      setMinOrder('');
      setUsageLimit('');
      setValidFrom('');
      setValidUntil('');
      setIsActive(true);
      setIsPublic(true);
      setAppliesTo('total');
    }
    setError('');
  }, [code]);

  const handleSubmit = async () => {
    const trimmedCode = codeValue.trim().toUpperCase();
    if (!trimmedCode) {
      setError('Enter a code customers will type at checkout.');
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

    const input: PublicCodeInput = {
      code: trimmedCode,
      name: name.trim() ? name.trim() : null,
      description: description.trim() ? description.trim() : null,
      discount_type: discountType,
      discount_value: value,
      min_order: minOrder.trim() ? numOr(minOrder) : null,
      usage_limit: usageLimit.trim() ? Math.round(numOr(usageLimit)) : null,
      valid_from: validFrom.trim() ? validFrom : null,
      valid_until: validUntil.trim() ? validUntil : null,
      is_active: isActive,
      is_public: isPublic,
      applies_to: appliesTo,
    };

    setSaving(true);
    setError('');
    try {
      await onSave(input);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this code.');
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
      aria-label={code ? 'Edit coupon code' : 'Add coupon code'}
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
              {code ? 'Edit coupon code' : 'Add coupon code'}
            </h4>
            <p className="text-xs text-gray-500 mt-0.5">
              A shared coupon code customers apply at checkout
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
            <label className={labelClass}>Code<RequiredMark /></label>
            <input
              type="text"
              value={codeValue}
              onChange={(e) => setCodeValue(e.target.value.toUpperCase())}
              placeholder="SUMMER10"
              className={`${inputClass} font-mono tracking-wide`}
            />
          </div>

          <div>
            <label className={labelClass}>Name (optional)</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Summer sale"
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

          <div>
            <label className={labelClass}>Applies to</label>
            <div className="grid grid-cols-2 gap-2">
              {([
                { value: 'total', label: 'Whole order' },
                { value: 'delivery_fee', label: 'Delivery fee' },
              ] as { value: CouponAppliesTo; label: string }[]).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAppliesTo(opt.value)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    appliesTo === opt.value
                      ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB]'
                      : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-gray-500">
              {appliesTo === 'delivery_fee'
                ? 'The discount comes off the delivery fee only — set 100% off for free delivery.'
                : 'The discount comes off the whole order (items plus delivery).'}
            </p>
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
          </div>

          <div>
            <label className={labelClass}>Usage limit (optional)</label>
            <input
              type="number"
              min={1}
              step="1"
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
              placeholder="Unlimited"
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-gray-500">Total redemptions allowed across all customers.</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Valid from (optional)</label>
              <input
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Valid until (optional)</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
              <div>
                <p className="text-sm text-gray-700">Active</p>
                <p className="text-[11px] text-gray-500">Turn off to stop accepting this code</p>
              </div>
              <ToggleSwitch checked={isActive} onChange={setIsActive} label="Code is active" />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
              <div>
                <p className="text-sm text-gray-700">Advertise on the customer dashboard</p>
                <p className="text-[11px] text-gray-500">Show this code to customers so they can copy it</p>
              </div>
              <ToggleSwitch checked={isPublic} onChange={setIsPublic} label="Advertise this code" />
            </div>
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
            {saving ? 'Saving…' : code ? 'Save changes' : 'Add coupon code'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PublicCodeDialog;
