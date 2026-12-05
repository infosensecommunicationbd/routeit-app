import React from 'react';
import AvatarUpload from '../../../../../components/common/AvatarUpload';
import OwnedContactField from '../../../../../components/common/OwnedContactField';
import RequiredMark from '../../../../../components/common/RequiredMark';
import VerificationPill from '../../../../../components/common/VerificationPill';
import ToggleSwitch from '../../../../../components/common/ToggleSwitch';
import type { CustomerStatus, CustomerType } from '../../../../../services/customers';
import { inputClass, labelClass } from '../constants';

/** Dropoff-workflow options for the per-customer order default. Mirrors the
 *  order wizard's dropoffTypeLabels (advancedCreate/constants) — kept as a
 *  local copy so the customers area doesn't import from the orders feature. */
const DROPOFF_WORKFLOW_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'customer', label: 'Customer handoff' },
  { value: 'reception', label: 'Reception or front desk' },
  { value: 'safe_drop', label: 'Leave in safe place' },
  { value: 'call_before_arrival', label: 'Call before arrival' },
];

interface IdentitySectionProps {
  firstName: string;
  setFirstName: (v: string) => void;
  lastName: string;
  setLastName: (v: string) => void;
  /** Shown read-only — the customer owns their contact details. */
  email: string;
  phone: string;
  type: CustomerType;
  setType: (v: CustomerType) => void;
  status: CustomerStatus;
  setStatus: (v: CustomerStatus) => void;
  /** Merchant verification override — set/clear the customer's contact
   *  verification (mirrors the list's Verified/Pending dropdown). */
  verified: boolean;
  setVerified: (v: boolean) => void;
  deliveryInstructions: string;
  setDeliveryInstructions: (v: string) => void;
  /** Per-customer order defaults, prefilled into the Add-order wizard. */
  defaultDropoffWorkflow: string;
  setDefaultDropoffWorkflow: (v: string) => void;
  defaultProofRequired: boolean;
  setDefaultProofRequired: (v: boolean) => void;
  displayName: string;
  avatarUrl: string | undefined;
  onAvatarChange: (url: string | null, file?: File) => void;
  isUploadingAvatar: boolean;
  /** Whether the saved email/phone is verified AND still matches the current
   *  input — editing the value drops the badge, since the new value isn't
   *  verified yet. */
  emailVerified: boolean;
  phoneVerified: boolean;
}

const IdentitySection: React.FC<IdentitySectionProps> = ({
  firstName, setFirstName,
  lastName, setLastName,
  email,
  phone,
  type, setType,
  status, setStatus,
  verified, setVerified,
  deliveryInstructions, setDeliveryInstructions,
  defaultDropoffWorkflow, setDefaultDropoffWorkflow,
  defaultProofRequired, setDefaultProofRequired,
  displayName,
  avatarUrl,
  onAvatarChange,
  isUploadingAvatar,
  emailVerified,
  phoneVerified,
}) => {
  return (
  <>
    {/* Avatar */}
    <div className="flex items-center gap-4">
      <div className="relative">
        <AvatarUpload
          name={`${firstName} ${lastName}`.trim() || displayName}
          avatar={avatarUrl}
          onAvatarChange={onAvatarChange}
          size="md"
        />
        {isUploadingAvatar && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 rounded-full">
            <svg className="w-5 h-5 animate-spin text-[#2548AB]" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
          </div>
        )}
      </div>
      <div>
        <p className="text-[12px] font-medium text-gray-700">Profile photo</p>
        <p className="text-[11px] text-gray-500">Click the avatar to upload, change, or remove.</p>
      </div>
    </div>

    {/* Name */}
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={labelClass}>First name<RequiredMark /></label>
        <input value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputClass} placeholder="e.g. John" />
      </div>
      <div>
        <label className={labelClass}>Last name<RequiredMark /></label>
        <input value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputClass} placeholder="e.g. Smith" />
      </div>
    </div>

    {/* Email + Phone — the customer's own; read-only for staff. */}
    <OwnedContactField
      label="Email"
      value={email}
      owner="customer"
      labelClassName={labelClass}
      inputClassName={inputClass}
      trailing={email.trim() ? <VerificationPill verified={emailVerified} className="mb-1" /> : null}
    />
    <OwnedContactField
      label="Phone"
      value={phone}
      owner="customer"
      labelClassName={labelClass}
      inputClassName={inputClass}
      trailing={phone.trim() ? <VerificationPill verified={phoneVerified} className="mb-1" /> : null}
    />

    {/* Type + Status */}
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className={labelClass}>Customer type</label>
        <select value={type} onChange={(e) => setType(e.target.value as CustomerType)} className={inputClass}>
          <option value="new">New</option>
          <option value="regular">Regular</option>
          <option value="vip">VIP</option>
        </select>
      </div>
      <div>
        <label className={labelClass}>Status</label>
        <select value={status} onChange={(e) => setStatus(e.target.value as CustomerStatus)} className={inputClass}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>
      <div>
        <label className={labelClass}>Verification</label>
        <select value={verified ? 'verified' : 'pending'} onChange={(e) => setVerified(e.target.value === 'verified')} className={inputClass}>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
        </select>
        <p className="mt-1 text-[10px] text-gray-400">Auto-set when the customer confirms their email or phone; override it here.</p>
      </div>
    </div>

    {/* Delivery instructions */}
    <div>
      <label className={labelClass}>Notes for driver</label>
      <textarea
        value={deliveryInstructions}
        onChange={(e) => setDeliveryInstructions(e.target.value)}
        rows={3}
        placeholder="e.g. Leave at door, ring bell twice…"
        className={`${inputClass} resize-none`}
      />
    </div>

    {/* Order defaults — prefilled into a new order for this customer (still
        editable per order). Mirrors the Add-order Customer step fields. */}
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className={labelClass}>Dropoff workflow</label>
        <select
          value={defaultDropoffWorkflow}
          onChange={(e) => setDefaultDropoffWorkflow(e.target.value)}
          className={inputClass}
        >
          {DROPOFF_WORKFLOW_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClass}>Proof of delivery</label>
        <div className="flex min-h-[38px] items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-800">
          <span className="text-[13px] text-gray-900 dark:text-slate-100">Required</span>
          <ToggleSwitch checked={defaultProofRequired} onChange={setDefaultProofRequired} />
        </div>
      </div>
    </div>
  </>
);
};

export default IdentitySection;
