import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { WorldCountry } from '../../services/world';
import { useCountries } from './useCountries';
import CountryFlag from './CountryFlag';

/** Popover width floor so flag + name + phone code never crush. */
const MIN_POPOVER_WIDTH = 280;
/** Estimated popover height (search bar + max-h-80 list) for flip-up math. */
const EST_POPOVER_HEIGHT = 384;

/** Normalize a country name to Title Case for consistent display. */
function toTitleCase(str: string): string {
  const minors = new Set(['and', 'of', 'the', 'in', 'de', 'da', 'do', 'di', 'du', 'la', 'le', 'van', 'von', 'und']);
  return str
    .toLowerCase()
    .split(' ')
    .map((word, i) => (i === 0 || !minors.has(word) ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ');
}

interface CountrySelectProps {
  /** Selected country id. Null when nothing is picked. */
  value: number | null;
  /** Called with the picked country (or null when cleared). */
  onChange: (country: WorldCountry | null) => void;
  /** Pre-select a country by ISO2 when `value` is null on first render. */
  defaultCountryIso2?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** Tailwind class for the trigger button. */
  triggerClass?: string;
  /** Compact visual size. */
  compact?: boolean;
  /**
   * Visual size preset:
   *   'sm' = compact (dashboard modals)
   *   'md' = default (detail forms)
   *   'lg' = large auth-page style (px-4 py-3, text-sm, font-semibold)
   */
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Single-country picker backed by the nnjeim/world countries API.
 * Renders a dropdown with flag + name + phone_code, searchable by name/iso2/code.
 * Use for forms that need to capture a user's country without state/city.
 *
 * The popover renders through a portal with fixed positioning (same pattern as
 * TimezoneSelect): host surfaces like the settings cards use `overflow-hidden`,
 * which clips an in-place absolute dropdown to a couple of rows.
 */
const CountrySelect: React.FC<CountrySelectProps> = ({
  value,
  onChange,
  defaultCountryIso2,
  placeholder = 'Select country',
  required = false,
  disabled = false,
  triggerClass,
  compact = false,
  size,
}) => {
  const resolvedSize: 'sm' | 'md' | 'lg' = size ?? (compact ? 'sm' : 'md');
  const { countries, status: countriesStatus, retry: retryCountries } = useCountries();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [pos, setPos] = useState({ top: 0, left: 0, width: MIN_POPOVER_WIDTH });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  /* Preselect by iso2 when empty. */
  useEffect(() => {
    if (value || !defaultCountryIso2 || countries.length === 0) return;
    const preset = countries.find(c => c.iso2.toLowerCase() === defaultCountryIso2.toLowerCase());
    if (preset) onChange(preset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countries, defaultCountryIso2]);

  // Anchor the fixed-position popover to the trigger; flip upward when the
  // viewport space below can't fit it.
  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.max(rect.width, MIN_POPOVER_WIDTH);
    const height = popoverRef.current?.getBoundingClientRect().height ?? EST_POPOVER_HEIGHT;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < height + 8 && rect.top > spaceBelow;
    const top = openUp ? Math.max(8, rect.top - height - 4) : rect.bottom + 4;
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
    setPos({ top, left, width });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !popoverRef.current?.contains(t)) setOpen(false);
    };
    const onDocKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    // Any ancestor may scroll while open (capture catches them all) — keep
    // the popover glued to the trigger.
    const onReposition = () => updatePosition();
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onDocKey);
    window.addEventListener('scroll', onReposition, true);
    window.addEventListener('resize', onReposition);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onDocKey);
      window.removeEventListener('scroll', onReposition, true);
      window.removeEventListener('resize', onReposition);
    };
  }, [open, updatePosition]);

  // Focus the search without scrolling ancestors (autoFocus/plain focus()
  // scrolls every scrollable ancestor, including overflow-hidden cards);
  // closing resets the query.
  useEffect(() => {
    if (open) searchRef.current?.focus({ preventScroll: true });
    else setSearch('');
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.iso2.toLowerCase().includes(q) ||
      String(c.phone_code || '').includes(q),
    );
  }, [countries, search]);

  const selected = value ? countries.find(c => c.id === value) || null : null;

  // Re-anchor when opening and whenever filtering changes the popover's
  // height (a flipped-up popover must stay glued to the trigger).
  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, filtered.length, updatePosition]);

  const sizeCls =
    resolvedSize === 'sm' ? 'px-3 py-2 text-[12px]'
    : resolvedSize === 'lg' ? 'px-4 py-3 text-sm font-semibold'
    : 'px-3.5 py-2.5 text-[12px]';
  const finalTriggerCls = triggerClass ?? (
    `w-full min-w-0 box-border ${sizeCls} bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40 transition-all duration-200`
  );

  return (
    // Country names are proper nouns ("United States", "Åland Islands") — the
    // trigger opts out of the global sentence-case pass like the popover does.
    <div ref={rootRef} data-no-sentence-case="true" className="relative">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required={required}
        className={`${finalTriggerCls} flex items-center justify-between ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          <CountryFlag iso2={selected?.iso2} emoji={selected?.emoji} />
          <span className={`truncate ${selected ? 'text-gray-900' : 'text-gray-400'}`}>
            {selected ? toTitleCase(selected.name) : placeholder}
          </span>
        </span>
        <svg className={`w-3 h-3 text-gray-400 shrink-0 ml-2 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && createPortal(
        // Country names are proper nouns — keep the global sentence-case pass
        // away from the portal subtree (it mounts on <body>).
        <div
          ref={popoverRef}
          data-no-sentence-case="true"
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width }}
          className="z-[1100] bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden"
        >
          <div className="p-2 border-b border-gray-100">
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search country..."
              aria-label="Search country"
              className="w-full px-3 py-2 text-[12px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
            />
          </div>
          <ul role="listbox" className="max-h-80 overflow-y-auto py-1">
            {countriesStatus === 'loading' && (
              <li className="px-3 py-2 text-[12px] text-gray-400">Loading countries…</li>
            )}
            {countriesStatus === 'error' && (
              <li className="px-3 py-2 text-[12px] text-gray-500">
                Couldn't load countries.{' '}
                <button type="button" onClick={retryCountries} className="font-semibold text-[#2548AB] underline underline-offset-2">
                  Try again
                </button>
              </li>
            )}
            {countriesStatus === 'ready' && filtered.length === 0 && (
              <li className="px-3 py-2 text-[12px] text-gray-400">No countries found</li>
            )}
            {filtered.slice(0, 300).map(c => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => { onChange(c); setOpen(false); setSearch(''); }}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-left hover:bg-gray-50 transition-colors ${selected?.id === c.id ? 'bg-blue-50' : ''}`}
                >
                  <CountryFlag iso2={c.iso2} emoji={c.emoji} />
                  <span className="flex-1 truncate text-gray-900">{toTitleCase(c.name)}</span>
                  <span className="text-gray-500 tabular-nums">+{String(c.phone_code).replace(/\+/g, '')}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>,
        document.body,
      )}
    </div>
  );
};

export default CountrySelect;
