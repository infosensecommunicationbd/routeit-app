import React, { useMemo } from 'react';
import { getAuthSession } from '../../services/auth';

interface RoleProfileViewProps {
  roleLabel: string;
  accentFrom: string;
  accentTo: string;
}

const RoleProfileView: React.FC<RoleProfileViewProps> = ({ roleLabel, accentFrom, accentTo }) => {
  const session = useMemo(() => getAuthSession(), []);
  const user = session?.user;
  const tenant = session?.tenant;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-black text-white shadow-sm"
            style={{ background: `linear-gradient(135deg, ${accentFrom}, ${accentTo})` }}
          >
            {user?.name?.charAt(0).toUpperCase() || '?'}
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">{roleLabel}</p>
            <h2 className="text-2xl font-bold text-slate-900">{user?.name || 'User'}</h2>
            <p className="text-sm font-medium text-slate-500">{tenant?.name}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">Email</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{user?.email || '-'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">Phone</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{user?.phone || '-'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">Workspace</p>
            <p className="mt-1 truncate text-sm font-bold text-slate-900">{tenant?.domain || '-'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">User ID</p>
            <p className="mt-1 text-sm font-bold text-slate-900">#{user?.id}</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-base font-bold text-slate-900">Account</h3>
        <p className="mt-1 text-xs font-medium text-slate-500">Manage your personal information and security.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-bold text-slate-900 transition hover:border-slate-300 hover:bg-slate-50">
            Update profile
            <p className="mt-0.5 text-xs font-medium text-slate-500">Name, email, phone</p>
          </button>
          <button className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-bold text-slate-900 transition hover:border-slate-300 hover:bg-slate-50">
            Change password
            <p className="mt-0.5 text-xs font-medium text-slate-500">Update your credentials</p>
          </button>
        </div>
      </section>
    </div>
  );
};

export default RoleProfileView;
