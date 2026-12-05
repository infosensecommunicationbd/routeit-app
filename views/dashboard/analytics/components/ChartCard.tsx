import React, { createContext, useContext } from 'react';
import EmptyState from '../../../../components/common/EmptyState';
import { CARD, CARD_TITLE } from '../constants';

/** True while the primary analytics snapshot is still loading. The KPI row can
 *  fill in from a faster request first, so a chart with nothing to draw yet must
 *  show a loading state, not "No data available". */
export const AnalyticsLoadingContext = createContext(false);

/** The analytics empty state, swapped for a loading indicator until the
 *  snapshot has loaded — "No data" only means no data once loading finished. */
export const AnalyticsEmptyState: React.FC<{ message?: string }> = ({ message }) => {
  const loading = useContext(AnalyticsLoadingContext);
  if (!loading) return <EmptyState message={message} />;
  return (
    <div className="flex h-full min-h-[160px] items-center justify-center gap-2 text-xs font-medium text-gray-400" role="status">
      <div className="h-3 w-3 animate-spin rounded-full border-2 border-gray-200 border-t-[#2548AB]" />
      <span>Loading…</span>
    </div>
  );
};

/** Uniform chart card wrapper — title, optional subtitle/badge, consistent
 *  padding & surface. Every analytics chart sits in one of these so the grid
 *  reads as a single system. */
export const ChartCard: React.FC<{
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  height?: number;
  isEmpty?: boolean;
  emptyMessage?: string;
}> = ({ title, subtitle, badge, toolbar, children, className = '', height = 220, isEmpty = false, emptyMessage = 'No data available for this period' }) => (
  <div className={`${CARD} p-4 transition-shadow duration-200 hover:shadow-[0_2px_8px_rgba(16,24,40,0.08)] ${className}`}>
    <div className="flex items-start justify-between mb-3 gap-2">
      <div className="min-w-0">
        <h2 className={CARD_TITLE}>{title}</h2>
        {subtitle && <p className="text-[11px] text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {toolbar}
        {badge}
      </div>
    </div>
    <div style={{ width: '100%', height }} className="relative">
      {isEmpty ? <AnalyticsEmptyState message={emptyMessage} /> : children}
    </div>
  </div>
);
