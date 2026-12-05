import React from 'react';
import SharedToggleSwitch from '../../../../components/common/ToggleSwitch';
import { sectionIcon, sectionTitle, ToggleSwitch } from '../constants';

export const PreferencesSection: React.FC<{
  emailNotifications: boolean;
  smsNotifications: boolean;
  phone: string;
  onEmailChange: (v: boolean) => void;
  onSmsChange: (v: boolean) => void;
}> = ({ emailNotifications, smsNotifications, phone, onEmailChange, onSmsChange }) => {
  // SMS alerts need a destination — without a phone number on file the toggle
  // can't do anything, so we disable it and prompt the merchant to add one.
  const smsDisabled = phone.trim() === '';
  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center gap-2.5 border-b border-gray-100 px-5 py-3">
        <div className={sectionIcon}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" /></svg>
        </div>
        <h2 className={sectionTitle}>Preferences</h2>
      </div>
      <div className="px-5 py-1 divide-y divide-gray-100">
        <ToggleSwitch enabled={emailNotifications} onChange={onEmailChange} label="Email notifications" description="Order updates, delivery alerts, and reports." />
        {smsDisabled ? (
          // The local ToggleSwitch wrapper doesn't forward a disabled state, so
          // we mirror its row layout and use the shared switch directly with
          // disabled, plus an inline hint prompting the merchant to add a phone.
          <div className="flex items-center justify-between py-2.5">
            <div>
              <p className="text-[12px] font-medium text-gray-700">SMS notifications</p>
              <p className="mt-0.5 text-[11px] text-amber-600">Add a phone number first</p>
            </div>
            <SharedToggleSwitch checked={false} onChange={() => {}} disabled label="SMS notifications" />
          </div>
        ) : (
          <ToggleSwitch enabled={smsNotifications} onChange={onSmsChange} label="SMS notifications" description="Critical alerts via text message." />
        )}
      </div>
    </div>
  );
};
