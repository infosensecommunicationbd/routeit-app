import React, { useState, useRef, useEffect, useMemo } from 'react';

/* ------------------------------------------------------------------ */
/*  Shared filter styling constants                                    */
/* ------------------------------------------------------------------ */

export const FILTER_STYLES = {
  panel: 'px-4 py-3.5 bg-gradient-to-b from-gray-50/80 to-gray-50/40 border-b border-gray-100',
  grid: 'grid gap-2.5',
  label: 'block text-[12px] font-semibold text-gray-600 mb-1.5',
  input: 'w-full px-2.5 py-[7px] bg-white border border-gray-200 rounded-lg text-[12px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-all hover:border-gray-300',
  clearBtn: 'inline-flex items-center gap-1 text-[11px] font-medium text-red-600 transition-colors bg-red-50/80 border border-red-200 rounded-lg px-2.5 py-1 hover:text-red-700 hover:border-red-300 hover:bg-red-100/70',
  filterButton: (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 py-[7px] text-[12px] font-medium rounded-lg border transition-all ${
      active
        ? 'bg-[#2548AB] border-[#2548AB] text-white shadow-sm'
        : 'text-gray-500 border-gray-200 bg-white hover:bg-gray-50 hover:text-gray-700'
    }`,
  badge: (active: boolean) =>
    `min-w-[16px] h-4 rounded-full text-[10px] font-bold flex items-center justify-center px-1 ${
      active ? 'bg-white/90 text-[#2548AB]' : 'bg-[#2548AB] text-white'
    }`,
} as const;

const MIN_FILTER_DATE = '2000-01-01';
const getTodayDateString = () => new Date().toISOString().split('T')[0];

function clampFilterDate(value: string): string {
  if (!value) return value;
  const today = getTodayDateString();
  if (value < MIN_FILTER_DATE) return MIN_FILTER_DATE;
  if (value > today) return today;
  return value;
}

/* ------------------------------------------------------------------ */
/*  FilterButton                                                       */
/* ------------------------------------------------------------------ */

export const FilterButton: React.FC<{
  showFilters: boolean;
  onToggle: () => void;
  activeCount: number;
}> = ({ showFilters, onToggle, activeCount }) => (
  <button onClick={onToggle} className={FILTER_STYLES.filterButton(showFilters)}>
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
    </svg>
    Filters
    {activeCount > 0 && <span className={FILTER_STYLES.badge(showFilters)}>{activeCount}</span>}
  </button>
);

/* ------------------------------------------------------------------ */
/*  ClearAllButton                                                     */
/* ------------------------------------------------------------------ */

export const ClearAllButton: React.FC<{
  count: number;
  onClear: () => void;
}> = ({ count, onClear }) => {
  if (count === 0) return null;
  return (
    <button onClick={onClear} className={FILTER_STYLES.clearBtn}>
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
      Clear all ({count})
    </button>
  );
};

/* ------------------------------------------------------------------ */
/*  SingleSelectDropdown — styled <select> replacement                 */
/* ------------------------------------------------------------------ */

export interface SelectOption {
  value: string;
  label: string;
  count?: number;
}

export const SingleSelect: React.FC<{
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}> = ({ label, value, options, onChange, placeholder }) => (
  <div>
    <label className={FILTER_STYLES.label}>{label}</label>
    <select value={value} onChange={(e) => onChange(e.target.value)} className={FILTER_STYLES.input}>
      {placeholder && <option value="all">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}{o.count !== undefined ? ` (${o.count})` : ''}
        </option>
      ))}
    </select>
  </div>
);

/* ------------------------------------------------------------------ */
/*  MultiSelectDropdown                                                */
/* ------------------------------------------------------------------ */

export interface MultiSelectOption {
  value: string;
  label: string;
  count?: number;
  dotColor?: string;
  icon?: React.ReactNode;
}

export const MultiSelectDropdown: React.FC<{
  label?: string;
  selected: string[];
  options: MultiSelectOption[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
  searchable?: boolean;
  allLabel?: string;
  singleSelect?: boolean;
  compact?: boolean;
  leadingIcon?: React.ReactNode;
}> = ({ label, selected, options, onChange, placeholder = 'All', searchable = false, allLabel = 'All', singleSelect = false, compact = false, leadingIcon }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = useMemo(() => {
    if (!search) return options;
    const q = search.toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search]);

  const allSelected = selected.length === options.length;
  const noneSelected = selected.length === 0;

  const toggleOption = (value: string) => {
    if (singleSelect) {
      const next = selected.includes(value) ? [] : [value];
      onChange(next);
      setOpen(false);
      setSearch('');
      return;
    }
    if (selected.includes(value)) {
      onChange(selected.filter((s) => s !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const toggleAll = () => {
    if (allSelected) {
      onChange([]);
    } else {
      onChange(options.map((o) => o.value));
    }
  };

  const displayText = noneSelected
    ? placeholder
    : allSelected
      ? allLabel
      : selected.length === 1
        ? options.find((o) => o.value === selected[0])?.label || selected[0]
        : `${selected.length} selected`;

  const buttonClass = compact
    ? `inline-flex h-8 items-center gap-1.5 px-2.5 rounded-lg border bg-white text-[11px] transition-all cursor-pointer whitespace-nowrap ${
        !noneSelected ? 'border-[#2548AB]/40 text-[#2548AB]' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
      }`
    : `${FILTER_STYLES.input} text-left flex items-center justify-between cursor-pointer ${
        !noneSelected ? 'border-[#2548AB]/30 bg-[#2548AB]/[0.02]' : ''
      }`;

  return (
    <div className={compact ? 'relative inline-block' : 'relative'} ref={ref}>
      {label && <label className={FILTER_STYLES.label}>{label}</label>}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={buttonClass}
      >
        {leadingIcon && <span className="shrink-0 text-gray-400">{leadingIcon}</span>}
        <span className={`truncate ${compact ? (noneSelected ? 'font-medium' : 'font-semibold') : (noneSelected ? 'text-gray-400' : 'text-gray-800 font-medium')}`}>
          {displayText}
        </span>
        <div className="flex items-center shrink-0 ml-1">
          <svg
            className={`w-3 h-3 ${compact ? 'text-gray-400' : 'text-gray-400'} transition-transform ${open ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden min-w-[200px]">
          {/* Search */}
          {searchable && (
            <div className="p-1.5 border-b border-gray-100">
              <div className="relative">
                <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  autoFocus
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-7 pr-2.5 py-1.5 text-[11px] bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40"
                />
              </div>
            </div>
          )}

          {/* Select all / Clear all */}
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-gray-100 bg-gray-50/50">
            {singleSelect ? <span className="text-[10px] font-semibold text-gray-400">Choose one</span> : (
              <button
                type="button"
                onClick={toggleAll}
                className="text-[10px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] transition-colors"
              >
                {allSelected ? 'Deselect all' : 'Select all'}
              </button>
            )}
            {!singleSelect && !noneSelected && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[10px] font-semibold text-gray-400 hover:text-red-500 transition-colors"
              >
                Clear
              </button>
            )}
          </div>

          {/* Options */}
          <div className="max-h-48 overflow-y-auto py-0.5">
            {filtered.map((option) => {
              const isChecked = selected.includes(option.value);
              return (
                <label
                  key={option.value}
                  className="flex items-center gap-2.5 px-3 py-[6px] text-[11px] hover:bg-gray-50 cursor-pointer select-none transition-colors"
                >
                  <div
                    className={`w-3.5 h-3.5 rounded flex items-center justify-center transition-all border-[1.5px] shrink-0 ${
                      isChecked ? 'bg-[#2548AB] border-[#2548AB]' : 'border-gray-300 bg-white'
                    }`}
                  >
                    {isChecked && (
                      <svg className="w-2 h-2 text-white" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                  <input type="checkbox" checked={isChecked} onChange={() => toggleOption(option.value)} className="sr-only" />
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    {option.dotColor && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${option.dotColor}`} />}
                    {option.icon && <span className="shrink-0">{option.icon}</span>}
                    <span className={`truncate ${isChecked ? 'font-medium text-gray-800' : 'text-gray-600'}`}>
                      {option.label}
                    </span>
                  </div>
                  {option.count !== undefined && (
                    <span className="text-[10px] text-gray-400 tabular-nums shrink-0">{option.count}</span>
                  )}
                </label>
              );
            })}
            {filtered.length === 0 && (
              <p className="px-3 py-3 text-[11px] text-gray-400 italic text-center">No results found</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  SearchableSelect — single-select with search                       */
/* ------------------------------------------------------------------ */

export const SearchableSelect: React.FC<{
  label: string;
  value: string;
  options: { value: string; label: string; avatar?: string }[];
  onChange: (value: string) => void;
  placeholder?: string;
}> = ({ label, value, options, onChange, placeholder = 'All' }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = useMemo(() => {
    if (!search) return options;
    const q = search.toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search]);

  const selectedLabel = value ? options.find((o) => o.value === value)?.label || value : placeholder;

  return (
    <div className="relative" ref={ref}>
      <label className={FILTER_STYLES.label}>{label}</label>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`${FILTER_STYLES.input} text-left flex items-center justify-between cursor-pointer ${
          value ? 'border-[#2548AB]/30 bg-[#2548AB]/[0.02]' : ''
        }`}
      >
        <span className={`truncate ${value ? 'text-gray-800 font-medium' : 'text-gray-400'}`}>
          {selectedLabel}
        </span>
        <svg
          className={`w-3 h-3 text-gray-400 transition-transform shrink-0 ml-1 ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden min-w-[200px]">
          <div className="p-1.5 border-b border-gray-100">
            <div className="relative">
              <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                autoFocus
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full pl-7 pr-2.5 py-1.5 text-[11px] bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40"
              />
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto py-0.5">
            <button
              type="button"
              onClick={() => { onChange(''); setOpen(false); setSearch(''); }}
              className={`w-full text-left px-3 py-[6px] text-[11px] hover:bg-gray-50 transition-colors ${
                !value ? 'text-[#2548AB] font-semibold bg-[#2548AB]/5' : 'text-gray-600'
              }`}
            >
              {placeholder}
            </button>
            {filtered.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => { onChange(option.value); setOpen(false); setSearch(''); }}
                className={`w-full text-left px-3 py-[6px] text-[11px] hover:bg-gray-50 transition-colors flex items-center gap-2 ${
                  value === option.value ? 'text-[#2548AB] font-semibold bg-[#2548AB]/5' : 'text-gray-600'
                }`}
              >
                {option.avatar !== undefined && (
                  <div className="w-5 h-5 rounded-full bg-[#2548AB]/10 flex items-center justify-center text-[9px] font-bold text-[#2548AB] shrink-0">
                    {option.label.charAt(0)}
                  </div>
                )}
                <span className="truncate">{option.label}</span>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="px-3 py-3 text-[11px] text-gray-400 italic text-center">No results found</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  DateRangeFilter                                                    */
/* ------------------------------------------------------------------ */

export const DateRangeFilter: React.FC<{
  dateFrom: string;
  dateTo: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  labelFrom?: string;
  labelTo?: string;
}> = ({ dateFrom, dateTo, onFromChange, onToChange, labelFrom = 'From', labelTo = 'To' }) => (
  <>
    <div>
      <label className={FILTER_STYLES.label}>{labelFrom}</label>
      <input
        type="date"
        value={dateFrom}
        onChange={(e) => {
          const nextFrom = clampFilterDate(e.target.value);
          onFromChange(nextFrom);
          if (dateTo && nextFrom && nextFrom > dateTo) {
            onToChange(nextFrom);
          }
        }}
        min={MIN_FILTER_DATE}
        max={(dateTo && dateTo < getTodayDateString()) ? dateTo : getTodayDateString()}
        className={`${FILTER_STYLES.input} ${dateFrom ? 'border-[#2548AB]/30 bg-[#2548AB]/[0.02]' : ''}`}
      />
    </div>
    <div>
      <label className={FILTER_STYLES.label}>{labelTo}</label>
      <input
        type="date"
        value={dateTo}
        onChange={(e) => {
          const nextTo = clampFilterDate(e.target.value);
          onToChange(nextTo);
          if (dateFrom && nextTo && nextTo < dateFrom) {
            onFromChange(nextTo);
          }
        }}
        min={dateFrom || MIN_FILTER_DATE}
        max={getTodayDateString()}
        className={`${FILTER_STYLES.input} ${dateTo ? 'border-[#2548AB]/30 bg-[#2548AB]/[0.02]' : ''}`}
      />
    </div>
  </>
);
