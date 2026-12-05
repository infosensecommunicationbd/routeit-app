import React from 'react';
import type { DriverActivityEvent } from '../../../../../services/driverApp';
import { formatInMerchantTz, getMerchantTimezone } from '../../../../../utils/date';

/*
 * The driver's activity timeline, grouped by day.
 *
 * Times render in the merchant's operating timezone — the same clock the
 * driver's deliveries, earnings and shift times use, so a run that happened
 * "yesterday evening" reads that way here too regardless of where the device
 * happens to be.
 */

const ICON: Record<DriverActivityEvent['type'], { cls: string; path: React.ReactNode }> = {
  order_assigned: {
    cls: 'bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />,
  },
  delivery_completed: {
    cls: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />,
  },
  document_review: {
    cls: 'bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />,
  },
  status_changed: {
    cls: 'bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />,
  },
  shift_started: {
    cls: 'bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300',
    path: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />,
  },
};

interface Props {
  groups: Array<{ key: string; events: DriverActivityEvent[] }>;
}

const ActivityTimeline: React.FC<Props> = ({ groups }) => {
  const tz = getMerchantTimezone();

  return (
    <div className="divide-y divide-gray-100 dark:divide-slate-800">
      {groups.map((group) => (
        <section key={group.key} className="px-5 py-4">
          <h2 className="text-[11px] font-semibold tracking-wider text-gray-400 mb-3 dark:text-slate-500">
            {dayLabel(group.key, tz)}
          </h2>
          <ol className="space-y-0">
            {group.events.map((event, i) => (
              <li key={event.id} className="flex gap-3 pb-4 last:pb-0 relative">
                {i < group.events.length - 1 && (
                  <span aria-hidden="true" className="absolute left-3 top-7 bottom-0 w-px bg-gray-200 dark:bg-slate-700" />
                )}
                <span className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${ICON[event.type]?.cls ?? ICON.status_changed.cls}`}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    {ICON[event.type]?.path ?? ICON.status_changed.path}
                  </svg>
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-gray-900 dark:text-slate-100">{event.title}</p>
                  {event.description && (
                    <p className="text-[12px] text-gray-500 mt-0.5 break-words dark:text-slate-400">{event.description}</p>
                  )}
                  <p className="text-[10px] text-gray-400 mt-1 dark:text-slate-500">
                    {formatInMerchantTz(event.date, { hour: 'numeric', minute: '2-digit' }, tz)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
};

/** "Today" / "Yesterday" for the two days a driver cares about, a full date
 *  beyond that. Compared in the merchant timezone so the boundary matches the
 *  timestamps shown under each entry. */
function dayLabel(isoDay: string, tz: string): string {
  const today = formatInMerchantTz(new Date().toISOString(), { year: 'numeric', month: '2-digit', day: '2-digit' }, tz);
  const yesterday = formatInMerchantTz(
    new Date(Date.now() - 86_400_000).toISOString(),
    { year: 'numeric', month: '2-digit', day: '2-digit' },
    tz,
  );
  const label = formatInMerchantTz(`${isoDay}T12:00:00Z`, { year: 'numeric', month: '2-digit', day: '2-digit' }, tz);

  if (label === today) return 'Today';
  if (label === yesterday) return 'Yesterday';
  return formatInMerchantTz(`${isoDay}T12:00:00Z`, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }, tz);
}

export default ActivityTimeline;
