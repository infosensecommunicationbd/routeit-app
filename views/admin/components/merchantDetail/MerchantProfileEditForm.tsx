import React from 'react';
import TimezoneSelect from '../../../../components/common/TimezoneSelect';
import type { ProfileDraft } from './constants';

interface MerchantProfileEditFormProps {
  saveError: string;
  profileDraft: ProfileDraft;
  setProfileDraft: React.Dispatch<React.SetStateAction<ProfileDraft>>;
  statusDraft: 'active' | 'inactive';
  setStatusDraft: React.Dispatch<React.SetStateAction<'active' | 'inactive'>>;
}

const MerchantProfileEditForm: React.FC<MerchantProfileEditFormProps> = ({
  saveError,
  profileDraft,
  setProfileDraft,
  statusDraft,
  setStatusDraft,
}) => (
  <div className="space-y-4">
    {saveError && (
      <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
        {saveError}
      </p>
    )}
    <p className="text-[10px] font-semibold tracking-wider text-gray-400">Business profile</p>
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold text-gray-700">Business name</label>
      <input
        value={profileDraft.name}
        onChange={(e) => setProfileDraft((d) => ({ ...d, name: e.target.value }))}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
      />
    </div>
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold text-gray-700">Domain</label>
      <input
        value={profileDraft.domain}
        onChange={(e) => setProfileDraft((d) => ({ ...d, domain: e.target.value }))}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
      />
    </div>
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold text-gray-700">Contact email</label>
      <input
        type="email"
        value={profileDraft.contact_email}
        onChange={(e) => setProfileDraft((d) => ({ ...d, contact_email: e.target.value }))}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
      />
    </div>
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold text-gray-700">Contact phone</label>
      <input
        value={profileDraft.contact_phone}
        onChange={(e) => setProfileDraft((d) => ({ ...d, contact_phone: e.target.value }))}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
      />
    </div>
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold text-gray-700">Address</label>
      <input
        value={profileDraft.address}
        onChange={(e) => setProfileDraft((d) => ({ ...d, address: e.target.value }))}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
      />
    </div>
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold text-gray-700">Website</label>
      <input
        value={profileDraft.website}
        onChange={(e) => setProfileDraft((d) => ({ ...d, website: e.target.value }))}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
      />
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label htmlFor="merchant-timezone" className="mb-1.5 block text-[11px] font-semibold text-gray-700">Timezone</label>
        <TimezoneSelect
          id="merchant-timezone"
          value={profileDraft.timezone}
          onChange={(iana) => setProfileDraft((d) => ({ ...d, timezone: iana }))}
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
        />
      </div>
      <div>
        <label className="mb-1.5 block text-[11px] font-semibold text-gray-700">Currency</label>
        <input
          value={profileDraft.currency}
          onChange={(e) => setProfileDraft((d) => ({ ...d, currency: e.target.value }))}
          placeholder="e.g. USD"
          className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
        />
      </div>
    </div>
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold text-gray-700">Language</label>
      <input
        value={profileDraft.language}
        onChange={(e) => setProfileDraft((d) => ({ ...d, language: e.target.value }))}
        placeholder="e.g. English"
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
      />
    </div>
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold text-gray-700">Status</label>
      <select
        value={statusDraft}
        onChange={(e) => setStatusDraft(e.target.value as 'active' | 'inactive')}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[12px] focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
      >
        <option value="active">Active</option>
        <option value="inactive">Suspended</option>
      </select>
    </div>
    <p className="text-[10px] italic text-amber-700">
      Business profile and status persist. Plan and support tiers are read-only until the billing system ships.
    </p>
  </div>
);

export default MerchantProfileEditForm;
