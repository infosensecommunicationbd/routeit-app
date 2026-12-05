import React from 'react';
import {
  getActivityIcon,
  formatDate,
  formatRelativeDate,
} from '../../components/CustomerColumns';
import type { ActivityTabProps } from '../types';

/**
 * The customer's activity, as a list rather than a timeline.
 *
 * It used to render as a connector-line timeline: three stacked lines and a
 * generous gap per event. On a customer with any real history that pushed the
 * page to several screens for information that is read by scanning, not by
 * following a sequence — the vertical line was decoration carrying no meaning
 * the timestamps did not already give.
 *
 * So: one row per event, title and detail on the same line where they fit,
 * time right-aligned, separated by hairlines. Roughly half the height, and the
 * eye can run down a single column of dates.
 */
const ActivityTab: React.FC<ActivityTabProps> = ({ activity, isLoading }) => {
  if (isLoading) return <p className="text-[12px] text-gray-400 italic">Loading activity…</p>;
  if (activity.length === 0) {
    return (
      <div className="text-center py-12">
        <svg className="w-10 h-10 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        <p className="text-[12px] text-gray-500 font-medium">No activity yet</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-gray-100">
      {activity.map((event) => {
        const iconData = getActivityIcon(event.type);
        const when = new Date(event.date);
        return (
          <li key={event.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
            <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${iconData.cls}`}>
              {iconData.icon}
            </div>

            <div className="flex-1 min-w-0">
              {/* Title and detail share a line on wide screens and stack on
                  narrow ones, so the row stays one line where it can. */}
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                <p className="text-[13px] font-medium text-gray-900 shrink-0">{event.title}</p>
                {event.description && (
                  <p className="text-[12px] text-gray-500 truncate" title={event.description}>
                    {event.description}
                  </p>
                )}
              </div>
            </div>

            {/* Exact date on hover — the relative one is what gets scanned. */}
            <p
              className="text-[11px] text-gray-400 whitespace-nowrap shrink-0 mt-0.5"
              title={formatDate(when)}
            >
              {formatRelativeDate(when)}
            </p>
          </li>
        );
      })}
    </ul>
  );
};

export default ActivityTab;
