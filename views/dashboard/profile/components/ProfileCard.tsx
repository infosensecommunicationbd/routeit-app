import React from 'react';
import { helpText } from '../constants';
import { formatInMerchantTz } from '../../../../utils/date';
import type { AuthSession } from '../../../../services/auth';

const roleLabels: Record<string, string> = {
  merchant_owner: 'Owner',
  tenant_merchant: 'Merchant',
  tenant_owner: 'Owner',
  tenant_admin: 'Admin',
  tenant_driver: 'Driver',
  tenant_customer: 'Customer',
  platform_admin: 'Platform admin',
};

export const ProfileCard: React.FC<{
  session: AuthSession | null;
  profileImage: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: () => void;
  /** True while the photo is being uploaded/removed server-side — shows a
   *  spinner and blocks re-clicks so the request can't be fired twice. */
  uploading?: boolean;
}> = ({ session, profileImage, fileInputRef, onImageChange, onRemoveImage, uploading = false }) => {
  const userInitial = (session?.user?.name || 'U').charAt(0).toUpperCase();
  const roleLabel = session?.actorType ? (roleLabels[session.actorType] || 'Member') : 'Member';

  // Derive "Member since …" from the backend account-creation timestamp.
  // Hide the row entirely when the value is missing or unparseable rather
  // than showing a fabricated date.
  const memberSince = (() => {
    const createdAt = session?.user?.created_at;
    if (!createdAt) return null;
    // Render in the merchant's timezone (not the browser's) so the month/year
    // matches every other date on the page. Returns '' for missing/invalid.
    return formatInMerchantTz(createdAt, { month: 'short', year: 'numeric' }) || null;
  })();

  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-5">
      <div className="flex flex-col items-center text-center">
        <div className="group relative shrink-0" data-setup-anchor="profile-photo">
          {profileImage ? (
            <img src={profileImage} alt="Profile" className="h-20 w-20 rounded-full object-cover ring-2 ring-gray-100" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-linear-to-br from-[#2548AB] to-[#4b7cf3] text-2xl font-bold text-white ring-2 ring-gray-100">
              {userInitial}
            </div>
          )}
          {/* Change affordance — a centered, semi-transparent overlay that
           *  fades in on hover (or keyboard focus) and triggers the hidden
           *  file input. Replaces the cramped corner pencil badge so the
           *  edit and remove controls no longer stack on the same edge. */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 focus:outline-none disabled:opacity-0"
            aria-label="Change profile photo"
            title="Change photo"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
            </svg>
            <span className="text-[10px] font-medium leading-none">Change photo</span>
          </button>
          {/* Spinner overlay while the photo is being saved/removed
           *  server-side. Sits above the hover overlay so it stays visible
           *  even if the pointer leaves the avatar mid-request. */}
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
              <svg className="h-6 w-6 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
            </div>
          )}
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onImageChange} />
        </div>

        {/* Remove affordance — a very small text button beneath the avatar,
         *  shown only when a custom photo is set. Replaces the cramped corner
         *  × badge; reads gray and turns red on hover/focus to signal the
         *  destructive action without crowding the picture. */}
        {profileImage && (
          <button
            type="button"
            onClick={onRemoveImage}
            disabled={uploading}
            className="mt-1.5 text-[10px] font-medium text-gray-400 transition-colors hover:text-red-600 focus:text-red-600 focus:outline-none disabled:opacity-50"
          >
            Remove
          </button>
        )}

        <h1 className="mt-3 text-[14px] font-semibold text-gray-900 truncate max-w-full">
          {session?.user?.name || 'User'}
        </h1>
        <span className="mt-1 inline-block rounded-full bg-[#2548AB]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#2548AB]">
          {roleLabel}
        </span>
        <p className="text-xs text-gray-500 mt-1 truncate max-w-full">
          {session?.user?.email || 'No email provided'}
        </p>
      </div>

      {/* Quick Info */}
      <div className="mt-4 border-t border-gray-100 pt-4 space-y-2.5">
        {session?.user?.phone && (
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-400">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" /></svg>
            </div>
            <span className="text-[12px] text-gray-600 truncate">{session.user.phone}</span>
          </div>
        )}
        {session?.tenant && (
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-400">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" /></svg>
            </div>
            <span className="text-[12px] text-gray-600 truncate">{session.tenant.name}</span>
          </div>
        )}
        {memberSince && (
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-400">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" /></svg>
            </div>
            <span className={helpText}>Member since {memberSince}</span>
          </div>
        )}
      </div>
    </div>
  );
};
