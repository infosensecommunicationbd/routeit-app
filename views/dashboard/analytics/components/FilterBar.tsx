import React from 'react';
import { DateRangePicker } from '../../orders/components/DateRangePicker';
import { ExportButton } from './ExportButton';
import { SectionMenu, type SectionDef } from './SectionMenu';
import { defaultDateFrom, todayStr } from '../helpers';
import type { AnalyticsSection } from '../types';

interface FilterBarProps {
  activeSection: AnalyticsSection;
  setActiveSection: (s: AnalyticsSection) => void;
  dateFrom: string;
  dateTo: string;
  setDateFrom: (s: string) => void;
  setDateTo: (s: string) => void;
  handleExport: (section: string, format: string) => void;
}

/** All five analytics sections, folded into one dropdown so the header keeps
 *  its width for the range + export controls. */
const SECTIONS: SectionDef[] = [
  {
    id: 'overview', label: 'Overview', hint: 'Orders, revenue & SLA at a glance',
    icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 5h6v6H4V5zm10 0h6v4h-6V5zM4 15h6v4H4v-4zm10-2h6v6h-6v-6z" /></svg>,
  },
  {
    id: 'orders', label: 'Orders', hint: 'Volume, success rate & popular items',
    icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-14L4 7m8 4v10M4 7v10l8 4" /></svg>,
  },
  {
    id: 'drivers', label: 'Drivers', hint: 'Fleet performance & efficiency',
    icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM5 21a7 7 0 0114 0" /></svg>,
  },
  {
    id: 'dispatchMetrics', label: 'Dispatch metrics', hint: 'Assignment speed & reassignments',
    icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>,
  },
  {
    id: 'customerMetrics', label: 'Customer metrics', hint: 'Retention, refunds & satisfaction',
    icon: <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" /></svg>,
  },
];

export const FilterBar: React.FC<FilterBarProps> = ({
  activeSection, setActiveSection,
  dateFrom, dateTo, setDateFrom, setDateTo,
  handleExport,
}) => {
  // The export builder (useAnalyticsExport) switches on 'dispatch'/'customer';
  // map the section tab ids to those keys so the export matches the inline one.
  const exportSection = activeSection === 'dispatchMetrics'
    ? 'dispatch'
    : activeSection === 'customerMetrics'
      ? 'customer'
      : activeSection;

  return (
    <div className="mb-4 flex items-center gap-2 flex-wrap">
      <SectionMenu sections={SECTIONS} active={activeSection} onChange={setActiveSection} />

      {/* Controls pushed to the trailing edge */}
      <div className="ml-auto flex items-center gap-2">
        <DateRangePicker
          dateFrom={dateFrom}
          dateTo={dateTo}
          onApply={(from, to) => {
            setDateFrom(from || defaultDateFrom());
            setDateTo(to || todayStr);
          }}
        />
        <ExportButton onExport={(format) => handleExport(exportSection, format)} />
      </div>
    </div>
  );
};
