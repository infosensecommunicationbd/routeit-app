import React from 'react';

/**
 * Active / Paused status pill shared by the rewards catalog and public-codes
 * tables. Emerald when active, muted gray when paused. Single source so the two
 * tables never drift on wording or color.
 */
interface ActiveStatusBadgeProps {
  active: boolean;
}

const ActiveStatusBadge: React.FC<ActiveStatusBadgeProps> = ({ active }) => (
  <span
    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
      active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
    }`}
  >
    {active ? 'Active' : 'Paused'}
  </span>
);

export default ActiveStatusBadge;
