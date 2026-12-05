import React, { useState, useRef, useEffect } from 'react';

interface DateRangePickerProps {
  dateFrom: string;
  dateTo: string;
  onApply: (from: string, to: string) => void;
}

const QUICK_RANGES = [
  { label: 'Today', days: 1 },
  { label: '1 week', days: 7 },
  { label: '1 month', days: 30 },
  { label: '3 months', days: 91 },
  { label: '6 months', days: 182 },
  { label: '1 year', days: 365 },
];

const MIN_FILTER_DATE = '2000-01-01';

function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysBetween(from: string, to: string): number {
  const a = new Date(from + 'T00:00:00');
  const b = new Date(to + 'T00:00:00');
  return Math.round(Math.abs(b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

function clampDate(date: string, maxDate: string): string {
  if (!date) return date;
  if (date < MIN_FILTER_DATE) return MIN_FILTER_DATE;
  if (date > maxDate) return maxDate;
  return date;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShort(date: Date, includeYear: boolean): string {
  const month = MONTH_LABELS[date.getMonth()];
  const day = date.getDate();
  return includeYear ? `${month} ${day}, ${date.getFullYear()}` : `${month} ${day}`;
}

function formatLong(s: string): string {
  if (!s) return '';
  const d = new Date(s + 'T00:00:00');
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatRangeLabel(from: string, to: string): string {
  if (!from || !to) return '';
  const a = new Date(from + 'T00:00:00');
  const b = new Date(to + 'T00:00:00');
  if (from === to) return formatShort(a, true);
  if (a.getFullYear() === b.getFullYear()) return `${formatShort(a, false)} – ${formatShort(b, true)}`;
  return `${formatShort(a, true)} – ${formatShort(b, true)}`;
}

function normalizeRange(from: string, to: string): { from: string; to: string } {
  const today = formatDate(new Date());
  const safeFrom = clampDate(from, today);
  const safeTo = clampDate(to, today);
  if (!safeFrom || !safeTo || safeFrom <= safeTo) return { from: safeFrom, to: safeTo };
  return { from: safeFrom, to: safeFrom };
}

export const DateRangePicker: React.FC<DateRangePickerProps> = ({ dateFrom, dateTo, onApply }) => {
  const todayStr = formatDate(new Date());
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(dateFrom || todayStr);
  const [to, setTo] = useState(dateTo || todayStr);
  const ref = useRef<HTMLDivElement>(null);
  const fromInputRef = useRef<HTMLInputElement>(null);
  const toInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const nextFrom = dateFrom || todayStr;
    const nextTo = dateTo || todayStr;
    const normalized = normalizeRange(nextFrom, nextTo);
    setFrom(normalized.from);
    setTo(normalized.to);
  }, [dateFrom, dateTo, todayStr]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const applyQuickRange = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    setFrom(formatDate(start));
    setTo(formatDate(end));
  };

  const selectedDays = from && to ? daysBetween(from, to) : 0;
  const hasActiveRange = Boolean(dateFrom && dateTo);
  // With no range applied the list is unfiltered, so label it "All dates"
  // rather than echoing today's date — the latter made the default state
  // look like an active same-day filter.
  const rangeLabel = hasActiveRange ? formatRangeLabel(dateFrom, dateTo) : 'All dates';

  return (
    <div className="relative inline-block" ref={ref}>
      <button
        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border bg-white transition-all cursor-pointer whitespace-nowrap ${
          open
            ? 'border-[#2548AB] text-[#2548AB]'
            : hasActiveRange
              ? 'border-gray-200 text-gray-700 hover:bg-gray-50'
              : 'border-gray-200 text-gray-600 hover:bg-gray-50'
        }`}
        onClick={() => setOpen(v => !v)}
        title="Filter by date range"
        aria-label="Filter orders by date range"
        aria-expanded={open}
      >
        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        {/* Dates are data, not prose — exempt from the app-wide sentence-case
            normalizer, which would otherwise lowercase the second month in a
            range (e.g. "Jul 3 – Jul 9" → "Jul 3 – jul 9"). */}
        <span data-no-sentence-case="true" className={`text-[11px] ${hasActiveRange ? 'font-semibold' : 'font-medium'}`}>{rangeLabel}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[300px] bg-white rounded-xl shadow-xl border border-gray-200 z-50 p-4">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-900">Custom date range</h3>
            <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* From / To inputs */}
          <div className="flex gap-3 mb-4">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium text-gray-600 mb-1">From</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const el = fromInputRef.current;
                    if (!el) return;
                    if (typeof (el as any).showPicker === 'function') (el as any).showPicker();
                    else el.focus();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs border border-gray-200 rounded-lg bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] hover:border-gray-300 transition-all text-left"
                >
                  <span className="truncate">{formatLong(from) || 'Select date'}</span>
                  <svg className="w-3.5 h-3.5 shrink-0 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                </button>
                <input
                  ref={fromInputRef}
                  type="date"
                  value={from}
                  onChange={(e) => {
                    const nextFrom = clampDate(e.target.value, todayStr);
                    const normalized = normalizeRange(nextFrom, to);
                    setFrom(normalized.from);
                    setTo(normalized.to);
                  }}
                  min={MIN_FILTER_DATE}
                  max={to && to < todayStr ? to : todayStr}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium text-gray-600 mb-1">To</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const el = toInputRef.current;
                    if (!el) return;
                    if (typeof (el as any).showPicker === 'function') (el as any).showPicker();
                    else el.focus();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs border border-gray-200 rounded-lg bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] hover:border-gray-300 transition-all text-left"
                >
                  <span className="truncate">{formatLong(to) || 'Select date'}</span>
                  <svg className="w-3.5 h-3.5 shrink-0 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                </button>
                <input
                  ref={toInputRef}
                  type="date"
                  value={to}
                  onChange={(e) => {
                    const nextTo = clampDate(e.target.value, todayStr);
                    setTo(nextTo);
                    if (from && nextTo && nextTo < from) {
                      setFrom(nextTo);
                    }
                  }}
                  min={from || MIN_FILTER_DATE}
                  max={todayStr}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          {/* Quick range buttons */}
          <div className="flex flex-wrap gap-2 mb-4">
            {QUICK_RANGES.map((r) => (
              <button
                key={r.label}
                onClick={() => applyQuickRange(r.days)}
                className="px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-lg bg-white hover:bg-gray-50 hover:border-gray-300 text-gray-700 transition-all"
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Selected range */}
          <div className="flex items-center justify-between px-3 py-2.5 bg-gray-50 rounded-lg mb-4">
            <span className="text-xs text-gray-500">Selected range</span>
            <span className="text-xs font-bold text-gray-900">{selectedDays} day{selectedDays !== 1 ? 's' : ''}</span>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <button
              onClick={() => {
                const normalized = normalizeRange(from, to);
                setFrom(normalized.from);
                setTo(normalized.to);
                onApply(normalized.from, normalized.to);
                setOpen(false);
              }}
              className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] transition-colors"
            >
              Apply range
            </button>
            <button
              onClick={() => { const today = formatDate(new Date()); setFrom(today); setTo(today); onApply('', ''); }}
              className="px-4 py-2.5 text-sm font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
