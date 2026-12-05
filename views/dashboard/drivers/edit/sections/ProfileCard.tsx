import React from 'react';
import AvatarUpload from '../../../../../components/common/AvatarUpload';
import OwnedContactField from '../../../../../components/common/OwnedContactField';
import RequiredMark from '../../../../../components/common/RequiredMark';
import type { DriverStatus } from '../../../../../services/drivers';
import { DRIVER_STATUS_OPTIONS, driverStatusLabel, normalizeDriverStatus } from '../../../../../services/driverStatus';
import { INPUT_CLS, LABEL_CLS } from './constants';

interface ProfileCardProps {
  displayName: string;
  firstName: string;
  lastName: string;
  /** Shown read-only — the driver owns their contact details. */
  email: string;
  phone: string;
  status: DriverStatus;
  avatarUrl?: string;
  isUploadingAvatar: boolean;
  onFirstNameChange: (v: string) => void;
  onLastNameChange: (v: string) => void;
  onStatusChange: (v: DriverStatus) => void;
  onAvatarChange: (url: string | null, file?: File | null) => void;
}

const ProfileCard: React.FC<ProfileCardProps> = ({
  displayName,
  firstName,
  lastName,
  email,
  phone,
  status,
  avatarUrl,
  isUploadingAvatar,
  onFirstNameChange,
  onLastNameChange,
  onStatusChange,
  onAvatarChange,
}) => {
  return (
  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-visible">
    <div className="px-5 py-4 border-b border-gray-100">
      <h2 className="text-[13px] font-semibold text-gray-900">Profile</h2>
      <p className="text-[11px] text-gray-500 mt-0.5">Photo, name, contact, and dispatch status.</p>
    </div>
    <div className="p-5 space-y-4">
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
              <svg className="w-5 h-5 animate-spin text-[#2548AB]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
            </div>
          )}
        </div>
        <div>
          <p className="text-[12px] font-medium text-gray-700">Profile photo</p>
          <p className="text-[11px] text-gray-500">Click the avatar to upload, change, or remove.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={LABEL_CLS}>First name<RequiredMark /></label>
          <input value={firstName} onChange={(e) => onFirstNameChange(e.target.value)} className={INPUT_CLS} placeholder="e.g. John" />
        </div>
        <div>
          <label className={LABEL_CLS}>Last name<RequiredMark /></label>
          <input value={lastName} onChange={(e) => onLastNameChange(e.target.value)} className={INPUT_CLS} placeholder="e.g. Smith" />
        </div>
      </div>

      <OwnedContactField label="Email" value={email} owner="driver" labelClassName={LABEL_CLS} inputClassName={INPUT_CLS} />
      <OwnedContactField label="Phone" value={phone} owner="driver" labelClassName={LABEL_CLS} inputClassName={INPUT_CLS} />

      <div>
        <label className={LABEL_CLS}>Dispatch status</label>
        {/* The legacy 'available' spelling normalizes to online so the select
            always has a matching option. */}
        <select value={normalizeDriverStatus(status)} onChange={(e) => onStatusChange(e.target.value as DriverStatus)} className={`${INPUT_CLS} capitalize`}>
          {DRIVER_STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{driverStatusLabel(s)}</option>
          ))}
        </select>
        <p className="mt-1 text-[10px] text-gray-500">Drivers see status changes in the driver app immediately.</p>
      </div>
    </div>
  </div>
);
};

export default ProfileCard;
