import React from 'react';
import AvatarUpload from '../../../../../components/common/AvatarUpload';
import { getCachedMerchantBrand } from '../../../../../services/merchantBrand';
import { formatMoney } from '../../../../../utils/money';
import { pluralize } from '../../../../../utils/pluralize';
import type { AuthUser } from '../../../../../services/auth';
import type { ApiCustomer } from '../../../../../services/customers';
import type { EditableField } from '../types';
import InlineEditField from './InlineEditField';

interface ProfileHeaderSectionProps {
  currentUser: AuthUser;
  tenant: { name?: string; domain?: string } | null | undefined;
  avatar: string | null;
  customerRecord: ApiCustomer | null;
  enabledPreferenceCount: number;
  profileMessage: string;
  profileError: string;
  avatarError: string;
  avatarUploading: boolean;
  editingField: EditableField;
  nameDraft: string;
  emailDraft: string;
  phoneDraft: string;
  editSnapshot: string;
  onAvatarChange: (url: string | null, file?: File | null) => void;
  onNameDraftChange: (value: string) => void;
  onEmailDraftChange: (value: string) => void;
  onPhoneDraftChange: (value: string) => void;
  onStartInlineEdit: (field: Exclude<EditableField, null>) => void;
  onDiscardInlineEdit: (field: Exclude<EditableField, null>) => void;
  onSaveInlineField: (field: Exclude<EditableField, null>) => void;
}

const ProfileHeaderSection: React.FC<ProfileHeaderSectionProps> = ({
  currentUser,
  tenant,
  avatar,
  customerRecord,
  enabledPreferenceCount,
  profileMessage,
  profileError,
  avatarError,
  avatarUploading,
  editingField,
  nameDraft,
  emailDraft,
  phoneDraft,
  editSnapshot,
  onAvatarChange,
  onNameDraftChange,
  onEmailDraftChange,
  onPhoneDraftChange,
  onStartInlineEdit,
  onDiscardInlineEdit,
  onSaveInlineField,
}) => (
  <section className="overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_20px_60px_rgba(37,72,171,0.08)] dark:border-slate-800 dark:bg-slate-900">
    <div className="bg-linear-to-r from-[#f4f8ff] via-white to-[#eef4ff] px-5 pb-3 pt-4 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="rounded-xl border border-white/80 bg-white/80 p-2 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-800/80">
          <AvatarUpload name={currentUser.name || 'Customer'} avatar={avatar} onAvatarChange={onAvatarChange} size="md" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#2548AB] dark:text-blue-300">Customer profile</p>
              <h2 className="mt-0.5 truncate text-xl font-black tracking-tight text-slate-900 dark:text-slate-100">{currentUser.name || 'Customer'}</h2>
              <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">{tenant?.name || 'Customer workspace'}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-full bg-[#2548AB]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#2548AB] dark:bg-[#2548AB]/25 dark:text-blue-200">Workspace: {tenant?.domain || 'N/A'}</span>
                {customerRecord && (
                  <span className="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                    {customerRecord.type}
                  </span>
                )}
                {customerRecord && (
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                    {pluralize(customerRecord.total_orders ?? 0, 'order')} · {formatMoney(customerRecord.total_spent ?? 0, getCachedMerchantBrand().currency)} spent
                  </span>
                )}
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{enabledPreferenceCount} preferences active</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      {(profileMessage || profileError) && (
        <div className={`mt-3 rounded-xl border px-3 py-2 text-[12px] ${profileError ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          {profileError || profileMessage}
        </div>
      )}
      {avatarError && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
          {avatarError}
        </div>
      )}
      {avatarUploading && (
        <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[12px] text-blue-700">
          Uploading photo…
        </div>
      )}
    </div>

    <div className="grid gap-2.5 px-5 pb-4 pt-2 sm:grid-cols-2 lg:grid-cols-3">
      <InlineEditField
        field="name"
        label="Full name"
        displayValue={currentUser.name || ''}
        draft={nameDraft}
        snapshot={editSnapshot}
        isEditing={editingField === 'name'}
        onDraftChange={onNameDraftChange}
        onStartEdit={() => onStartInlineEdit('name')}
        onDiscard={() => onDiscardInlineEdit('name')}
        onSave={() => onSaveInlineField('name')}
      />
      <InlineEditField
        field="email"
        label="Email"
        displayValue={currentUser.email || ''}
        draft={emailDraft}
        snapshot={editSnapshot}
        isEditing={editingField === 'email'}
        onDraftChange={onEmailDraftChange}
        onStartEdit={() => onStartInlineEdit('email')}
        onDiscard={() => onDiscardInlineEdit('email')}
        onSave={() => onSaveInlineField('email')}
      />
      <InlineEditField
        field="phone"
        label="Phone"
        displayValue={currentUser.phone || ''}
        draft={phoneDraft}
        snapshot={editSnapshot}
        isEditing={editingField === 'phone'}
        onDraftChange={onPhoneDraftChange}
        onStartEdit={() => onStartInlineEdit('phone')}
        onDiscard={() => onDiscardInlineEdit('phone')}
        onSave={() => onSaveInlineField('phone')}
      />
    </div>
  </section>
);

export default ProfileHeaderSection;
