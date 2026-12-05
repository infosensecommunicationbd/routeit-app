import React, { useCallback, useEffect } from 'react';
import { SelectChevron } from '../components/SelectChevron';
import RequiredMark from '../../../../../components/common/RequiredMark';
import { merchantNowWall } from '../../../../../utils/merchantNow';
import {
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  selectClass,
  TIME_SLOT_VALUES,
} from '../constants';

interface ScheduleModalProps {
  scheduleViewMonth: { year: number; month: number };
  setScheduleViewMonth: React.Dispatch<React.SetStateAction<{ year: number; month: number }>>;
  scheduledDate: string;
  setScheduledDate: (value: string) => void;
  scheduledTime: string;
  setScheduledTime: (value: string) => void;
  onClose: () => void;
  /** Optional discard handler for the Cancel button. When provided, Cancel
   *  calls this (e.g. to revert live-committed date/time) instead of the
   *  same onClose Save uses. Defaults to onClose so existing callers that
   *  don't pass it keep their current behavior. */
  onCancel?: () => void;
}

export const ScheduleModal: React.FC<ScheduleModalProps> = ({
  scheduleViewMonth,
  setScheduleViewMonth,
  scheduledDate,
  setScheduledDate,
  scheduledTime,
  setScheduledTime,
  onClose,
  onCancel,
}) => {
  // Match the Cancel button's handler so Esc and Cancel behave identically.
  const handleDismiss = useCallback(() => {
    (onCancel ?? onClose)();
  }, [onCancel, onClose]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleDismiss();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [handleDismiss]);
  // The merchant's wall clock — the date + slot chosen here are merchant wall
  // time (converted to UTC by the caller), so "today" and "already passed" must
  // be judged on the same clock, not the browser's.
  const today = merchantNowWall();
  const daysInMonth = new Date(scheduleViewMonth.year, scheduleViewMonth.month + 1, 0).getDate();
  const firstDayOfWeek = new Date(scheduleViewMonth.year, scheduleViewMonth.month, 1).getDay();
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const days: Array<number | null> = [];
  for (let i = 0; i < firstDayOfWeek; i += 1) days.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) days.push(d);
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateFor = (day: number) => `${scheduleViewMonth.year}-${pad(scheduleViewMonth.month + 1)}-${pad(day)}`;
  const isSelected = (day: number) => scheduledDate === dateFor(day);
  const isToday = (day: number) =>
    day === today.getDate() && scheduleViewMonth.month === today.getMonth() && scheduleViewMonth.year === today.getFullYear();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const isPast = (day: number) =>
    new Date(scheduleViewMonth.year, scheduleViewMonth.month, day).getTime() < startOfToday;
  // When today is the chosen date, time slots earlier than the current
  // time are in the past — disable them so a past schedule can't be picked,
  // and flag it in real time if the selected slot has since lapsed (e.g. the
  // merchant switched the date back to today after choosing a morning slot).
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const isTodaySelected = scheduledDate === todayStr;
  const nowMinutes = today.getHours() * 60 + today.getMinutes();
  const slotMinutes = (value: string) => {
    const [h, m] = value.split(':').map(Number);
    return h * 60 + m;
  };
  const isPastSlot = (value: string) => isTodaySelected && slotMinutes(value) <= nowMinutes;
  const selectedSlotIsPast = Boolean(scheduledTime) && isPastSlot(scheduledTime);
  const canSave = Boolean(scheduledDate && scheduledTime) && !selectedSlotIsPast;
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl dark:bg-slate-800" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-slate-700">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">Order type</p>
            <h2 className="text-[15px] font-bold text-gray-900 dark:text-slate-100">Schedule this order</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="space-y-5 p-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() =>
                setScheduleViewMonth((prev) => (prev.month === 0 ? { year: prev.year - 1, month: 11 } : { ...prev, month: prev.month - 1 }))
              }
              className="rounded-xl p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m15 19-7-7 7-7" />
              </svg>
            </button>
            <p className="text-[15px] font-bold text-gray-900 dark:text-slate-100">
              {monthNames[scheduleViewMonth.month]} {scheduleViewMonth.year}
            </p>
            <button
              type="button"
              aria-label="Next month"
              onClick={() =>
                setScheduleViewMonth((prev) => (prev.month === 11 ? { year: prev.year + 1, month: 0 } : { ...prev, month: prev.month + 1 }))
              }
              className="rounded-xl p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m9 5 7 7-7 7" />
              </svg>
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-gray-500 dark:text-slate-400">
            {dayNames.map((day, i) => (
              <span key={`${day}-${i}`} className="py-1">{day}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((day, index) => (
              <div key={`${day ?? 'empty'}-${index}`} className="flex items-center justify-center">
                {day ? (
                  <button
                    type="button"
                    disabled={isPast(day)}
                    onClick={() => setScheduledDate(dateFor(day))}
                    className={`h-9 w-9 rounded-full text-xs font-semibold transition ${
                      isPast(day)
                        ? 'cursor-not-allowed text-gray-300 dark:text-slate-600'
                        : isSelected(day)
                          ? 'bg-[#2548AB] text-white'
                          : isToday(day)
                            ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                            : 'text-gray-900 hover:bg-gray-100 dark:text-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {day}
                  </button>
                ) : (
                  <span className="h-9 w-9" />
                )}
              </div>
            ))}
          </div>
          <div>
            <label className={labelClass}>Time slot<RequiredMark /></label>
            <div className="relative">
              <select
                value={scheduledTime}
                onChange={(event) => setScheduledTime(event.target.value)}
                className={selectClass}
              >
                <option value="">Choose a time</option>
                {TIME_SLOT_VALUES.map((slot) => (
                  <option key={slot.value} value={slot.value} disabled={isPastSlot(slot.value)}>{slot.label}</option>
                ))}
              </select>
              <SelectChevron />
            </div>
            {selectedSlotIsPast && (
              <p className="mt-1.5 text-[12px] font-medium text-rose-500">This time has already passed today. Pick a later slot.</p>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel ?? onClose}
              className={`${secondaryButtonClass} flex-1`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={!canSave}
              className={`${primaryButtonClass} flex-1`}
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ScheduleModal;
