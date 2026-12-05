import React, { useState, useRef, useEffect } from 'react';
import { merchantNowWall } from '../../utils/merchantNow';

interface DateTimePickerProps {
  value: string; // ISO datetime-local string e.g. "2026-03-31T14:30"
  onChange: (value: string) => void;
  className?: string;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const DateTimePicker: React.FC<DateTimePickerProps> = ({ value, onChange, className = '' }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Parse value or default to now. "Now" is the merchant's wall clock (not the
  // browser's), because the emitted value is a merchant wall time — today, past
  // days and past hours are all judged on that same clock.
  const now = merchantNowWall();
  const parsed = value ? new Date(value) : null;

  const [viewYear, setViewYear] = useState(parsed?.getFullYear() ?? now.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed?.getMonth() ?? now.getMonth());
  const [selectedDay, setSelectedDay] = useState(parsed?.getDate() ?? now.getDate());
  const [hour, setHour] = useState(parsed ? parsed.getHours() % 12 || 12 : 12);
  const [minute, setMinute] = useState(parsed?.getMinutes() ?? 0);
  const [ampm, setAmpm] = useState(parsed ? (parsed.getHours() >= 12 ? 'PM' : 'AM') : 'PM');

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Build calendar grid
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

  const cells: Array<{ day: number; current: boolean }> = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    cells.push({ day: prevMonthDays - i, current: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, current: true });
  }
  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    cells.push({ day: d, current: false });
  }

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };

  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  const selectDay = (day: number) => {
    setSelectedDay(day);
    emitValue(day, hour, minute, ampm);
  };

  const emitValue = (d: number, h: number, m: number, ap: string) => {
    let h24 = h % 12;
    if (ap === 'PM') h24 += 12;
    const dt = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}T${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    onChange(dt);
  };

  const setHourVal = (h: number) => { setHour(h); emitValue(selectedDay, h, minute, ampm); };
  const setMinuteVal = (m: number) => { setMinute(m); emitValue(selectedDay, hour, m, ampm); };
  const toggleAmpm = () => { const next = ampm === 'AM' ? 'PM' : 'AM'; setAmpm(next); emitValue(selectedDay, hour, minute, next); };

  const isPastDay = (day: number, current: boolean) => {
    if (!current) return false;
    const cellDate = new Date(viewYear, viewMonth, day);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return cellDate < todayStart;
  };

  const isSelectedToday = viewYear === now.getFullYear() && viewMonth === now.getMonth() && selectedDay === now.getDate();

  const isPastHour = (h: number) => {
    if (!isSelectedToday) return false;
    let h24 = h % 12;
    if (ampm === 'PM') h24 += 12;
    return h24 < now.getHours();
  };

  const isPastMinute = (m: number) => {
    if (!isSelectedToday) return false;
    let h24 = hour % 12;
    if (ampm === 'PM') h24 += 12;
    if (h24 > now.getHours()) return false;
    if (h24 < now.getHours()) return true;
    return m < now.getMinutes();
  };

  const isToday = (day: number) => {
    return day === now.getDate() && viewMonth === now.getMonth() && viewYear === now.getFullYear();
  };

  const isSelected = (day: number) => {
    return day === selectedDay && parsed && viewMonth === parsed.getMonth() && viewYear === parsed.getFullYear();
  };

  const isPastMonth = viewYear < now.getFullYear() || (viewYear === now.getFullYear() && viewMonth < now.getMonth());

  // Display text
  const displayText = parsed
    ? `${String(parsed.getMonth() + 1).padStart(2, '0')}/${String(parsed.getDate()).padStart(2, '0')}/${parsed.getFullYear()} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${ampm}`
    : '';

  return (
    <div className="relative" ref={ref}>
      {/* Input field */}
      <div
        onClick={() => setOpen(!open)}
        className={`flex items-center cursor-pointer ${className}`}
      >
        <span className={`flex-1 ${displayText ? 'text-gray-900' : 'text-gray-400'}`}>
          {displayText || 'mm/dd/yyyy --:-- --'}
        </span>
        <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      </div>

      {/* Dropdown */}
      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-white rounded-xl border border-gray-300 shadow-xl overflow-hidden" style={{ width: 340 }}>
          <div className="flex">
            {/* Calendar */}
            <div className="flex-1 p-3">
              {/* Month/year nav */}
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12px] font-bold text-gray-900">{MONTHS[viewMonth]} {viewYear}</span>
                <div className="flex items-center gap-1">
                  <button onClick={prevMonth} disabled={isPastMonth} className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors ${isPastMonth ? 'text-gray-200 cursor-not-allowed' : 'text-gray-500 hover:bg-gray-100'}`}>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                  </button>
                  <button onClick={nextMonth} className="w-6 h-6 rounded-md hover:bg-gray-100 flex items-center justify-center text-gray-500 transition-colors">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                  </button>
                </div>
              </div>

              {/* Day headers */}
              <div className="grid grid-cols-7 mb-1">
                {DAYS.map(d => (
                  <div key={d} className="text-center text-[10px] font-semibold text-gray-400 py-1">{d}</div>
                ))}
              </div>

              {/* Day cells */}
              <div className="grid grid-cols-7">
                {cells.map((cell, i) => {
                  const past = isPastDay(cell.day, cell.current);
                  return (
                    <button
                      key={i}
                      onClick={() => cell.current && !past && selectDay(cell.day)}
                      disabled={!cell.current || past}
                      className={`w-7 h-7 text-[11px] rounded-md flex items-center justify-center transition-all ${
                        !cell.current
                          ? 'text-gray-300 cursor-default'
                          : past
                          ? 'text-gray-300 cursor-not-allowed line-through'
                          : isSelected(cell.day)
                          ? 'bg-[#2548AB] text-white font-bold'
                          : isToday(cell.day)
                          ? 'bg-blue-50 text-[#2548AB] font-bold ring-1 ring-[#2548AB]'
                          : 'text-gray-700 hover:bg-gray-100 font-medium'
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>

              {/* Today shortcut */}
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                <button
                  onClick={() => { onChange(''); setOpen(false); }}
                  className="text-[11px] font-medium text-gray-400 hover:text-gray-600 transition-colors"
                >
                  Clear
                </button>
                <button
                  onClick={() => {
                    setViewYear(now.getFullYear());
                    setViewMonth(now.getMonth());
                    setSelectedDay(now.getDate());
                    const h = now.getHours() % 12 || 12;
                    const m = now.getMinutes();
                    const ap = now.getHours() >= 12 ? 'PM' : 'AM';
                    setHour(h); setMinute(m); setAmpm(ap);
                    emitValue(now.getDate(), h, m, ap);
                  }}
                  className="text-[11px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] transition-colors"
                >
                  Today
                </button>
              </div>
            </div>

            {/* Divider */}
            <div className="w-px bg-gray-200" />

            {/* Time picker */}
            <div className="w-[100px] p-3 flex flex-col">
              <div className="flex items-center gap-1 mb-2">
                <div className="flex-1 bg-gray-100 text-gray-800 text-[12px] font-bold rounded-md text-center py-1 border border-gray-200">{String(hour).padStart(2, '0')}</div>
                <span className="text-gray-400 font-bold text-[12px]">:</span>
                <div className="flex-1 bg-gray-100 text-gray-800 text-[12px] font-bold rounded-md text-center py-1 border border-gray-200">{String(minute).padStart(2, '0')}</div>
                <button onClick={toggleAmpm} className="bg-gray-100 text-gray-800 text-[10px] font-bold rounded-md px-1.5 py-1 border border-gray-200 hover:bg-gray-200 transition-colors">{ampm}</button>
              </div>

              {/* Hour/minute scroll */}
              <div className="flex gap-1 flex-1 overflow-hidden">
                <div className="flex-1 overflow-y-auto max-h-[180px] scrollbar-thin">
                  {Array.from({ length: 12 }, (_, i) => i + 1).map(h => {
                    const past = isPastHour(h);
                    return (
                      <button
                        key={h}
                        onClick={() => !past && setHourVal(h)}
                        disabled={past}
                        className={`w-full text-center text-[11px] py-1 rounded transition-colors ${
                          past ? 'text-gray-300 cursor-not-allowed' :
                          h === hour ? 'bg-blue-50 text-[#2548AB] font-bold' : 'text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {String(h).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>
                <div className="flex-1 overflow-y-auto max-h-[180px] scrollbar-thin">
                  {Array.from({ length: 12 }, (_, i) => i * 5).map(m => {
                    const past = isPastMinute(m);
                    return (
                      <button
                        key={m}
                        onClick={() => !past && setMinuteVal(m)}
                        disabled={past}
                        className={`w-full text-center text-[11px] py-1 rounded transition-colors ${
                          past ? 'text-gray-300 cursor-not-allowed' :
                          m === minute ? 'bg-blue-50 text-[#2548AB] font-bold' : 'text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {String(m).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DateTimePicker;
