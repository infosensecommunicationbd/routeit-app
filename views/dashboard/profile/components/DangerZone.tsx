import React from 'react';
import { sectionTitle, helpText, btnDanger } from '../constants';

export const DangerZone: React.FC<{
  onDeleteClick: () => void;
}> = ({ onDeleteClick }) => (
  <div className="rounded-2xl border border-red-200 bg-white shadow-sm">
    <div className="flex items-center gap-2.5 border-b border-red-100 px-5 py-3">
      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-100 text-red-500">
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
      </div>
      <h2 className={sectionTitle}>Delete account</h2>
    </div>
    <div className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className={helpText}>Permanently delete your account and all associated data. This action cannot be undone.</p>
        </div>
        <button onClick={onDeleteClick} className={btnDanger}>
          Delete account
        </button>
      </div>
    </div>
  </div>
);
