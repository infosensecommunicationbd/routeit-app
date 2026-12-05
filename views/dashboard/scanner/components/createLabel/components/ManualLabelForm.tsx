import React from 'react';
import {
  EMAIL_REGEX,
  sanitizePhone,
  sanitizeName,
  sanitizeOrderNumber,
  sanitizeAddress,
  FIELD_LABEL_CLASS,
  FIELD_OPTIONAL_CLASS,
  FIELD_INPUT_CLASS,
  FIELD_INPUT_ERROR,
  FIELD_ERROR_TEXT,
} from '../../inputSanitisers';
import RequiredMark from '../../../../../../components/common/RequiredMark';
import { DELIVERY_TYPE_OPTIONS, HANDLING_TAGS } from '../constants';
import type { FieldErrors, ManualDraft, SetFieldErrors, SetManualDraft } from '../types';

interface ManualLabelFormProps {
  manualDraft: ManualDraft;
  setManualDraft: SetManualDraft;
  errors: FieldErrors;
  setErrors: SetFieldErrors;
}

const Optional = () => <span className={FIELD_OPTIONAL_CLASS}> (optional)</span>;

export const ManualLabelForm: React.FC<ManualLabelFormProps> = ({
  manualDraft,
  setManualDraft,
  errors,
  setErrors,
}) => (
  <div className="space-y-3">
    <div>
      <label className={FIELD_LABEL_CLASS}>Order number <Optional /></label>
      <input
        value={manualDraft.orderNumber}
        onChange={(e) => setManualDraft((prev) => ({ ...prev, orderNumber: sanitizeOrderNumber(e.target.value) }))}
        placeholder="e.g. #1061"
        className={`${FIELD_INPUT_CLASS} ${errors.orderNumber ? FIELD_INPUT_ERROR : ''}`}
      />
      {errors.orderNumber && <p className={FIELD_ERROR_TEXT}>{errors.orderNumber}</p>}
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={FIELD_LABEL_CLASS}>Pick up location<RequiredMark /></label>
        <input
          value={manualDraft.pickupAddress}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, pickupAddress: sanitizeAddress(e.target.value) }))}
          placeholder="e.g. 123 Store St, Downtown"
          className={`${FIELD_INPUT_CLASS} ${errors.pickupAddress ? FIELD_INPUT_ERROR : ''}`}
        />
        {errors.pickupAddress && <p className={FIELD_ERROR_TEXT}>{errors.pickupAddress}</p>}
      </div>
      <div>
        <label className={FIELD_LABEL_CLASS}>Drop off location<RequiredMark /></label>
        <input
          value={manualDraft.dropoffAddress}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, dropoffAddress: sanitizeAddress(e.target.value) }))}
          placeholder="e.g. 456 Customer Ave, Suburbs"
          className={`${FIELD_INPUT_CLASS} ${errors.dropoffAddress ? FIELD_INPUT_ERROR : ''}`}
        />
        {errors.dropoffAddress && <p className={FIELD_ERROR_TEXT}>{errors.dropoffAddress}</p>}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={FIELD_LABEL_CLASS}>Customer name<RequiredMark /></label>
        <input
          value={manualDraft.customerName}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, customerName: sanitizeName(e.target.value) }))}
          placeholder="e.g. John Smith"
          className={`${FIELD_INPUT_CLASS} ${errors.customerName ? FIELD_INPUT_ERROR : ''}`}
        />
        {errors.customerName && <p className={FIELD_ERROR_TEXT}>{errors.customerName}</p>}
      </div>
      <div>
        <label className={FIELD_LABEL_CLASS}>Phone <Optional /></label>
        <input
          value={manualDraft.customerPhone}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, customerPhone: sanitizePhone(e.target.value) }))}
          placeholder="e.g. +1 234 567 890"
          inputMode="tel"
          className={`${FIELD_INPUT_CLASS} ${errors.customerPhone ? FIELD_INPUT_ERROR : ''}`}
        />
        {errors.customerPhone && <p className={FIELD_ERROR_TEXT}>{errors.customerPhone}</p>}
      </div>
    </div>
    <div>
      <label className={FIELD_LABEL_CLASS}>Email <Optional /></label>
      <input
        value={manualDraft.customerEmail}
        onChange={(e) => setManualDraft((prev) => ({ ...prev, customerEmail: e.target.value }))}
        onBlur={() => {
          if (manualDraft.customerEmail && !EMAIL_REGEX.test(manualDraft.customerEmail)) {
            setErrors((prev) => ({ ...prev, customerEmail: 'Email format looks invalid.' }));
          } else {
            setErrors((prev) => ({ ...prev, customerEmail: undefined }));
          }
        }}
        placeholder="e.g. customer@email.com"
        type="email"
        className={`${FIELD_INPUT_CLASS} ${errors.customerEmail ? FIELD_INPUT_ERROR : ''}`}
      />
      {errors.customerEmail && <p className={FIELD_ERROR_TEXT}>{errors.customerEmail}</p>}
    </div>

    {/* Delivery type + priority — drive the badge in the label
        header and the dispatch priority on the row. */}
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={FIELD_LABEL_CLASS}>Delivery type</label>
        <select
          value={manualDraft.deliveryType}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, deliveryType: e.target.value as typeof prev.deliveryType }))}
          className={`${FIELD_INPUT_CLASS} cursor-pointer`}
        >
          {DELIVERY_TYPE_OPTIONS.map((v) => (
            <option key={v} value={v}>{v.charAt(0).toUpperCase() + v.slice(1)}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={FIELD_LABEL_CLASS}>Priority</label>
        <select
          value={manualDraft.priority}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, priority: e.target.value as typeof prev.priority }))}
          className={`${FIELD_INPUT_CLASS} cursor-pointer`}
        >
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>
    </div>

    {/* Payment method + total — cash flips the label's TOTAL
        cell to COD so the driver knows to collect. */}
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={FIELD_LABEL_CLASS}>Payment method</label>
        <select
          value={manualDraft.paymentMethod}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, paymentMethod: e.target.value as typeof prev.paymentMethod }))}
          className={`${FIELD_INPUT_CLASS} cursor-pointer`}
        >
          <option value="cash">Cash on delivery</option>
          <option value="card">Card</option>
          <option value="online">Online</option>
          <option value="other">Other</option>
        </select>
      </div>
      <div>
        <label className={FIELD_LABEL_CLASS}>Total amount <Optional /></label>
        <input
          type="number"
          min={0}
          step="any"
          value={manualDraft.totalAmount}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, totalAmount: e.target.value }))}
          placeholder="0.00"
          className={FIELD_INPUT_CLASS}
        />
      </div>
    </div>

    {/* Item count + weight — both print in the customer info box. */}
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={FIELD_LABEL_CLASS}>Item count</label>
        <input
          type="number"
          min={0}
          step={1}
          value={manualDraft.itemCount}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, itemCount: e.target.value }))}
          placeholder="1"
          className={FIELD_INPUT_CLASS}
        />
      </div>
      <div>
        <label className={FIELD_LABEL_CLASS}>Weight <Optional /></label>
        <input
          value={manualDraft.weight}
          onChange={(e) => setManualDraft((prev) => ({ ...prev, weight: e.target.value }))}
          placeholder="e.g. 2.4 kg"
          className={FIELD_INPUT_CLASS}
        />
      </div>
    </div>

    {/* Handling tags — chip toggles with a free-text fallback. */}
    <div>
      <label className={FIELD_LABEL_CLASS}>Handling tags <Optional /></label>
      <div className="flex flex-wrap gap-1.5">
        {HANDLING_TAGS.map((tag) => {
          const active = manualDraft.tags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setManualDraft((prev) => ({
                ...prev,
                tags: active ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
              }))}
              className={`text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors ${
                active
                  ? 'bg-[#2548AB] text-white border-[#2548AB]'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>
    </div>

    <div>
      <label className={FIELD_LABEL_CLASS}>Driver notes <Optional /></label>
      <textarea
        value={manualDraft.notes}
        onChange={(e) => setManualDraft((prev) => ({ ...prev, notes: e.target.value }))}
        rows={2}
        placeholder="e.g. Call on arrival, gate code 1234"
        className={`${FIELD_INPUT_CLASS} resize-none`}
      />
    </div>
  </div>
);
