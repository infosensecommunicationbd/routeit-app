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
import type { InvoicePaymentMethod } from '../../../../../../services/invoices';
import RequiredMark from '../../../../../../components/common/RequiredMark';
import { PAYMENT_METHODS } from '../constants';
import type { FieldErrors, ManualDraft, ManualItem } from '../types';
import { ManualItemsEditor } from './ManualItemsEditor';

interface ManualEntrySectionProps {
  manualDraft: ManualDraft;
  setManualDraft: React.Dispatch<React.SetStateAction<ManualDraft>>;
  manualItems: ManualItem[];
  addManualItem: () => void;
  removeManualItem: (idx: number) => void;
  updateManualItem: (idx: number, patch: Partial<ManualItem>) => void;
  errors: FieldErrors;
  setErrors: React.Dispatch<React.SetStateAction<FieldErrors>>;
}

const renderOptional = () => <span className={FIELD_OPTIONAL_CLASS}> (optional)</span>;

export const ManualEntrySection: React.FC<ManualEntrySectionProps> = ({
  manualDraft,
  setManualDraft,
  manualItems,
  addManualItem,
  removeManualItem,
  updateManualItem,
  errors,
  setErrors,
}) => (
  <div className="space-y-3">
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={FIELD_LABEL_CLASS}>Reference {renderOptional()}</label>
        <input
          value={manualDraft.orderReference}
          onChange={(e) => setManualDraft((p) => ({ ...p, orderReference: sanitizeOrderNumber(e.target.value) }))}
          placeholder="e.g. #1061"
          className={`${FIELD_INPUT_CLASS} ${errors.orderReference ? FIELD_INPUT_ERROR : ''}`}
        />
        {errors.orderReference && <p className={FIELD_ERROR_TEXT}>{errors.orderReference}</p>}
      </div>
      <div>
        <label className={FIELD_LABEL_CLASS}>Payment method</label>
        <select
          value={manualDraft.paymentMethod}
          onChange={(e) => setManualDraft((p) => ({ ...p, paymentMethod: e.target.value as InvoicePaymentMethod }))}
          className={`${FIELD_INPUT_CLASS} cursor-pointer`}
        >
          {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={FIELD_LABEL_CLASS}>Customer name<RequiredMark /></label>
        <input
          value={manualDraft.customerName}
          onChange={(e) => setManualDraft((p) => ({ ...p, customerName: sanitizeName(e.target.value) }))}
          placeholder="e.g. John Smith"
          className={`${FIELD_INPUT_CLASS} ${errors.customerName ? FIELD_INPUT_ERROR : ''}`}
        />
        {errors.customerName && <p className={FIELD_ERROR_TEXT}>{errors.customerName}</p>}
      </div>
      <div>
        <label className={FIELD_LABEL_CLASS}>Phone {renderOptional()}</label>
        <input
          value={manualDraft.customerPhone}
          onChange={(e) => setManualDraft((p) => ({ ...p, customerPhone: sanitizePhone(e.target.value) }))}
          inputMode="tel"
          placeholder="e.g. +1 234 567 890"
          className={`${FIELD_INPUT_CLASS} ${errors.customerPhone ? FIELD_INPUT_ERROR : ''}`}
        />
        {errors.customerPhone && <p className={FIELD_ERROR_TEXT}>{errors.customerPhone}</p>}
      </div>
    </div>

    <div>
      <label className={FIELD_LABEL_CLASS}>Email {renderOptional()}</label>
      <input
        value={manualDraft.customerEmail}
        onChange={(e) => setManualDraft((p) => ({ ...p, customerEmail: e.target.value }))}
        onBlur={() => {
          if (manualDraft.customerEmail && !EMAIL_REGEX.test(manualDraft.customerEmail)) {
            setErrors((p) => ({ ...p, customerEmail: 'Email format looks invalid.' }));
          } else {
            setErrors((p) => ({ ...p, customerEmail: undefined }));
          }
        }}
        type="email"
        placeholder="e.g. customer@email.com"
        className={`${FIELD_INPUT_CLASS} ${errors.customerEmail ? FIELD_INPUT_ERROR : ''}`}
      />
      {errors.customerEmail && <p className={FIELD_ERROR_TEXT}>{errors.customerEmail}</p>}
    </div>

    <div>
      <label className={FIELD_LABEL_CLASS}>Address {renderOptional()}</label>
      <input
        value={manualDraft.customerAddress}
        onChange={(e) => setManualDraft((p) => ({ ...p, customerAddress: sanitizeAddress(e.target.value) }))}
        placeholder="e.g. 103 Main St, City, State 12345"
        className={`${FIELD_INPUT_CLASS} ${errors.customerAddress ? FIELD_INPUT_ERROR : ''}`}
      />
    </div>

    <ManualItemsEditor
      manualItems={manualItems}
      addManualItem={addManualItem}
      removeManualItem={removeManualItem}
      updateManualItem={updateManualItem}
      errors={errors}
    />

    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={FIELD_LABEL_CLASS}>Shipping fee {renderOptional()}</label>
        <input
          type="number"
          min={0}
          step="any"
          value={manualDraft.shippingFee}
          onChange={(e) => setManualDraft((p) => ({ ...p, shippingFee: e.target.value }))}
          placeholder="0.00"
          className={FIELD_INPUT_CLASS}
        />
      </div>
    </div>

    <div>
      <label className={FIELD_LABEL_CLASS}>Notes {renderOptional()}</label>
      <textarea
        value={manualDraft.notes}
        onChange={(e) => setManualDraft((p) => ({ ...p, notes: e.target.value }))}
        rows={2}
        placeholder="Customer note that prints under the totals."
        className={`${FIELD_INPUT_CLASS} resize-none`}
      />
    </div>
  </div>
);
