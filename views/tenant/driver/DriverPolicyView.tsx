import React from 'react';

/*
 * Audit - Driver policy & guidelines
 *   A static policy document bundled with the app so drivers can reference
 *   it at any time. Uses existing card/typography tokens - nothing new.
 */

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: 'Account & safety',
    body: [
      'Keep your login credentials private. Never share your account with another person.',
      'Report suspicious messages, theft, or accidents to operations immediately through in-app support.',
      'If you are in immediate danger, contact local emergency services first, then notify operations.',
    ],
  },
  {
    title: 'Performance standards',
    body: [
      'Acceptance rate: accept at least 80% of the jobs offered to you while online.',
      'On-time rate: deliveries should arrive within the displayed ETA window.',
      'Average customer rating: maintain 3.0 stars or higher. Accounts that fall below 3.0 across three or more reviews are automatically flagged for review.',
    ],
  },
  {
    title: 'Proof of delivery',
    body: [
      'Take a clear photo of the package at the dropoff point for every delivery. Blurry or missing photos may be rejected and the order paid at a reduced rate.',
      'When an OTP is required, enter the 6-digit code the customer provides before marking the delivery complete.',
      'Never mark a delivery as completed before the package has physically reached the customer.',
    ],
  },
  {
    title: 'Vehicle & documents',
    body: [
      'Keep your driver license, vehicle registration, and insurance documents current. Expired documents can pause new job assignments.',
      'Upload a new photo of any document that is renewed within 48 hours of renewal.',
    ],
  },
  {
    title: 'Customer interaction',
    body: [
      'Be courteous at pickup and dropoff. Use the in-app call feature - never share your personal number.',
      'If the customer is unreachable after three attempts, return the package to the pickup location and notify operations.',
    ],
  },
  {
    title: 'Payments',
    body: [
      'Daily earnings are calculated per completed delivery. Incentives are paid weekly.',
      'Report any missing or incorrect payouts within 7 days through in-app support. Claims older than 7 days may not be honored.',
    ],
  },
];

// Hand-bumped whenever the policy copy above changes. Rendered as a plain
// literal — do NOT feed a bare date through a timezone formatter, which would
// make "last revised" silently track today's date.
const POLICY_LAST_REVISED = 'July 1, 2026';

const DriverPolicyView: React.FC = () => {
  return (
    <div className="dashboard-page">
      <div className="mb-4">
        <h1 className="text-[20px] font-bold text-gray-900 dark:text-slate-100">Driver policy & guidelines</h1>
        <p className="text-[12px] text-gray-500 dark:text-slate-400 mt-0.5">Rules for using the platform. Last revised {POLICY_LAST_REVISED}.</p>
      </div>
      <div className="space-y-4">
        {SECTIONS.map((section) => (
          <div key={section.title} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden dark:bg-slate-900 dark:border-slate-800">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-slate-800">
              <h3 className="text-[14px] font-bold text-gray-900 dark:text-slate-100">{section.title}</h3>
            </div>
            <ul className="px-6 py-4 space-y-2">
              {section.body.map((para, idx) => (
                <li key={idx} className="text-[12px] text-gray-700 dark:text-slate-300 leading-relaxed flex gap-2">
                  <span className="text-[#2548AB] font-semibold flex-shrink-0">•</span>
                  <span>{para}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DriverPolicyView;
