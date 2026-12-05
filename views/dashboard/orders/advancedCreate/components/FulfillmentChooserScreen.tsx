import React from 'react';
import { FulfillmentModeChooser } from '../../components/FulfillmentModeChooser';
import type { useAdvancedCreateOrder } from '../hooks/useAdvancedCreateOrder';

type WizardGroups = ReturnType<typeof useAdvancedCreateOrder>;

// Fullscreen Takeaway / Store-pickup chooser — the first step of the
// merchant create flow, rendered by the view before the wizard mounts.
export const FulfillmentChooserScreen: React.FC<{
  modeGates: WizardGroups['modeGates'];
  route: WizardGroups['route'];
  drivers: WizardGroups['drivers'];
}> = ({ modeGates, route, drivers }) => {
  const { isDashboardDark, navigate, setFulfillment } = modeGates;
  const { setDeliverTo } = route;
  const { setDriverAssignment } = drivers;
  return (
    <div className={`fixed inset-0 z-50 overflow-y-auto ${isDashboardDark ? 'dark-mode dashboard-shell bg-slate-950' : 'bg-[#f4f7fb]'}`}>
      <div className="flex items-center gap-3 border-b border-gray-200 bg-white px-5 py-3.5 dark:border-slate-700 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => navigate('/dashboard/orders')}
          aria-label="Back to orders"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition-all hover:bg-gray-100 hover:text-gray-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          title="Back to orders"
        >
          <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
        </button>
        <h1 className="text-[16px] font-bold text-gray-900 dark:text-slate-100">Add new order</h1>
        <button
          type="button"
          onClick={() => navigate('/dashboard/orders')}
          aria-label="Close"
          className="ml-auto shrink-0 rounded-xl p-2 text-gray-500 transition-all hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          title="Close"
        >
          <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      <FulfillmentModeChooser
        onSelect={(next) => {
          setFulfillment(next);
          if (next === 'store_pickup') {
            setDriverAssignment('auto');
            setDeliverTo((prev) => prev.slice(0, 1));
          }
        }}
      />
    </div>
  );
};

export default FulfillmentChooserScreen;
