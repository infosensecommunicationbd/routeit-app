import React from 'react';
import {
  sanitizePhone,
  sanitizeName,
  sanitizeAddress,
  FIELD_LABEL_CLASS,
  FIELD_OPTIONAL_CLASS,
  FIELD_INPUT_CLASS,
  FIELD_INPUT_ERROR,
  FIELD_ERROR_TEXT,
} from '../../inputSanitisers';
import type { FieldErrors, ShipToDraft } from '../types';

interface ShipToSectionProps {
  shipToSameAsBill: boolean;
  setShipToSameAsBill: (v: boolean) => void;
  shipToDraft: ShipToDraft;
  setShipToDraft: React.Dispatch<React.SetStateAction<ShipToDraft>>;
  errors: FieldErrors;
}

const renderOptional = () => <span className={FIELD_OPTIONAL_CLASS}> (optional)</span>;

export const ShipToSection: React.FC<ShipToSectionProps> = ({
  shipToSameAsBill,
  setShipToSameAsBill,
  shipToDraft,
  setShipToDraft,
  errors,
}) => (
  <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">
    <label className="flex items-center gap-2 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={shipToSameAsBill}
        onChange={(e) => setShipToSameAsBill(e.target.checked)}
        className="h-4 w-4 rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/30"
      />
      <span className="text-[12px] font-semibold text-gray-700">Ship to is the same as bill to</span>
    </label>
    {!shipToSameAsBill && (
      <div className="mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={FIELD_LABEL_CLASS}>Ship-to name {renderOptional()}</label>
            <input
              value={shipToDraft.name}
              onChange={(e) => setShipToDraft((p) => ({ ...p, name: sanitizeName(e.target.value) }))}
              placeholder="e.g. Recipient name"
              className={`${FIELD_INPUT_CLASS} ${errors.shipToName ? FIELD_INPUT_ERROR : ''}`}
            />
            {errors.shipToName && <p className={FIELD_ERROR_TEXT}>{errors.shipToName}</p>}
          </div>
          <div>
            <label className={FIELD_LABEL_CLASS}>Ship-to phone {renderOptional()}</label>
            <input
              value={shipToDraft.phone}
              onChange={(e) => setShipToDraft((p) => ({ ...p, phone: sanitizePhone(e.target.value) }))}
              inputMode="tel"
              placeholder="e.g. +1 234 567 890"
              className={`${FIELD_INPUT_CLASS} ${errors.shipToPhone ? FIELD_INPUT_ERROR : ''}`}
            />
            {errors.shipToPhone && <p className={FIELD_ERROR_TEXT}>{errors.shipToPhone}</p>}
          </div>
        </div>
        <div>
          <label className={FIELD_LABEL_CLASS}>Ship-to address</label>
          <input
            value={shipToDraft.address}
            onChange={(e) => setShipToDraft((p) => ({ ...p, address: sanitizeAddress(e.target.value) }))}
            placeholder="e.g. 103 Main St, City, State 12345"
            className={`${FIELD_INPUT_CLASS} ${errors.shipToAddress ? FIELD_INPUT_ERROR : ''}`}
          />
          {errors.shipToAddress && <p className={FIELD_ERROR_TEXT}>{errors.shipToAddress}</p>}
        </div>
      </div>
    )}
  </div>
);
