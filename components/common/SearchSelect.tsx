import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface SearchSelectOption {
  value: string;
  label: string;
}

interface SearchSelectProps {
  /** Selected option value. */
  value: string;
  /** Called with the picked option's value. */
  onChange: (value: string) => void;
  /** Options to choose from. */
  options: SearchSelectOption[];
  /** Trigger text shown when nothing is selected. */
  placeholder?: string;
  disabled?: boolean;
  /** Override the trigger button class. */
  className?: string;
  /** Placeholder for the in-dropdown search input. */
  searchPlaceholder?: string;
}

/**
 * Generic searchable combobox. Trigger button shows the selected option's
 * label (or a placeholder); the dropdown has an autofocused search field that
 * filters options by label (case-insensitive) and a scrollable list. Closes on
 * select, outside-click, or Escape. Dependency-free plain React.
 */
const SearchSelect: React.FC<SearchSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select',
  disabled = false,
  className,
  searchPlaceholder = 'Search…',
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  /* Reset the search field whenever the dropdown closes. */
  useEffect(() => {
    if (!open) setSearch('');
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(o => o.label.toLowerCase().includes(q));
  }, [options, search]);

  const selected = options.find(o => o.value === value) || null;

  const triggerCls = className ?? (
    'flex w-full items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-[12px] text-gray-700 focus:border-[#2548AB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2548AB]/20 transition-colors'
  );

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${triggerCls} ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span className={`truncate ${selected ? 'text-gray-900' : 'text-gray-500'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <svg className={`ml-2 h-3 w-3 shrink-0 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 w-full min-w-[220px] bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
          <div className="p-2 border-b border-gray-100">
            <input
              autoFocus
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full px-3 py-2 text-[12px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
            />
          </div>
          <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-[12px] text-gray-400">No matches found</li>
            )}
            {filtered.map(o => (
              <li key={o.value}>
                <button
                  type="button"
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className={`w-full flex items-center px-3 py-1.5 text-[12px] text-left hover:bg-gray-50 transition-colors ${o.value === value ? 'bg-blue-50' : ''}`}
                >
                  <span className="flex-1 truncate text-gray-900">{o.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default SearchSelect;
