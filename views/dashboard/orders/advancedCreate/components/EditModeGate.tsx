import React from 'react';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Edit-mode loading / error screen — rendered by the view instead of the
// wizard while the order being edited is still fetching (or failed).
export const EditModeGate: React.FC<{
  modeGates: WizardGroups['modeGates'];
  edit: WizardGroups['edit'];
}> = ({ modeGates, edit }) => {
  const { isDashboardDark, navigate } = modeGates;
  const { editError } = edit;
  return (
    <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 ${isDashboardDark ? 'dark-mode dashboard-shell bg-slate-950 text-slate-200' : 'bg-[#f4f7fb] text-gray-600'}`}>
      {editError ? (
        <>
          <p className="text-[14px] font-semibold text-rose-600">{editError}</p>
          <button onClick={() => navigate('/dashboard/orders')} className="rounded-lg bg-[#2548AB] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1e3d8f]">Back to orders</button>
        </>
      ) : (
        <>
          <svg className="h-6 w-6 animate-spin text-[#2548AB]" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
          <p className="text-[13px] font-medium">Loading order…</p>
        </>
      )}
    </div>
  );
};

export default EditModeGate;
