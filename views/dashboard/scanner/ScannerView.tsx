import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PLAN_FEATURE, useSessionPlan } from '../../../services/planFeatures';
import { ScanLog } from './components/ScanLog';
import { ScanPanel } from './components/ScanPanel';
import { LabelGenerator } from './components/LabelGenerator';
import { CreateLabel } from './components/CreateLabel';
import { InvoiceGenerator } from './components/InvoiceGenerator';
import { CreateInvoice } from './components/CreateInvoice';
import { TabGuide } from './guide/TabGuide';
import { PRINT_GUIDES, type PrintTab } from './guide/printGuides';

/**
 * The tabs of the Print page. `about` is the one line under the tab strip
 * that says what the open tab is for and what to do there.
 */
const TABS: ReadonlyArray<{ key: PrintTab; label: string; icon: string; about: string }> = [
  {
    key: 'scan',
    label: 'Scan',
    icon: 'M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z',
    about: 'Check a parcel against your orders before it leaves, on the way, or at the door. Scan its label or type a code.',
  },
  {
    key: 'log',
    label: 'Scan log',
    icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
    about: 'Every scan made on this account, newest first, with what it matched, who scanned and when.',
  },
  {
    key: 'labels',
    label: 'Labels',
    icon: 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z',
    about: 'Every order gets a shipping label by itself. Print one from its row, or tick several and print them together. A label always shows the order as it is now.',
  },
  {
    key: 'create',
    label: 'Create label',
    icon: 'M12 4v16m8-8H4',
    about: 'Print the label of one order, or make a label by hand for a parcel that is not in your order list.',
  },
  {
    key: 'invoices',
    label: 'Invoices',
    icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
    about: 'An invoice is made for each order when it goes live. Print one from its row, or tick several and print them together.',
  },
  {
    key: 'create-invoice',
    label: 'Create invoice',
    icon: 'M12 6v6m0 0v6m0-6h6m-6 0H6',
    about: 'Print the invoice of one order, or write an invoice by hand.',
  },
];

/** One-line stand-in for a scanning tab on a plan without the scanner. The
 *  scanning endpoints are never called in this state. */
const ScannerLocked: React.FC = () => (
  <div className="rounded-xl border border-gray-200 bg-white p-6 text-[13px] text-gray-600">
    <p className="font-semibold text-gray-900">Scanning isn't included in your plan.</p>
    <p className="mt-1">
      Upgrade in{' '}
      <Link to="/dashboard/settings?tab=billing" className="font-semibold text-[#2548AB] hover:underline">
        Settings → Plan &amp; billing
      </Link>{' '}
      to scan parcels at pickup, checkpoints and delivery.
    </p>
  </div>
);

const ScannerView: React.FC = () => {
  // Labels is what most people come here for and is open on every plan, so
  // it is the landing tab; Scan only runs when the plan includes it.
  // `?tab=scan` opens a tab directly, so other pages (an order's "Scan this
  // parcel") can send somebody straight to it.
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<PrintTab>(() => {
    const asked = searchParams.get('tab');
    return TABS.find((tab) => tab.key === asked)?.key ?? 'labels';
  });
  const plan = useSessionPlan();
  const canScan = !plan || plan.key === null || plan.features.includes(PLAN_FEATURE.scannerApp);
  const about = TABS.find((tab) => tab.key === activeTab)?.about;
  // The Scan tab carries its own guide under the code box, and a locked tab
  // has nothing to explain yet.
  const guide = activeTab === 'log' && !canScan ? undefined : PRINT_GUIDES[activeTab];

  return (
    <div className="dashboard-page min-h-screen">
      {/* Tab navigation */}
      <div className="mb-3 flex items-center justify-between flex-wrap gap-2">
        <div className="bg-white rounded-lg border border-gray-200 p-1 inline-flex flex-wrap gap-0.5">
          {TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              aria-current={activeTab === tab.key ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-4 py-2 text-[12px] font-semibold rounded-md transition-all ${activeTab === tab.key ? 'bg-[#2548AB] text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} /></svg>
              {tab.label}
              {!canScan && (tab.key === 'scan' || tab.key === 'log') && (
                <svg className="w-3 h-3 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-label="Locked"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
              )}
            </button>
          ))}
        </div>
      </div>

      {about && <p className="mb-3 max-w-3xl text-[12px] text-gray-500">{about}</p>}

      {guide && (
        // Keyed so each tab's guide reads its own folded or open state.
        <div className="mb-4" key={guide.id}>
          <TabGuide guide={guide} onGoTo={setActiveTab} />
        </div>
      )}

      {/* Tab content */}
      {activeTab === 'scan' && (canScan ? <ScanPanel onGoTo={setActiveTab} /> : <ScannerLocked />)}
      {activeTab === 'log' && (canScan ? <ScanLog /> : <ScannerLocked />)}
      {activeTab === 'labels' && <LabelGenerator />}
      {activeTab === 'create' && <CreateLabel />}
      {activeTab === 'invoices' && <InvoiceGenerator />}
      {activeTab === 'create-invoice' && <CreateInvoice />}
    </div>
  );
};

export default ScannerView;
