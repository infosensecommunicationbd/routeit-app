import React, { useEffect, useRef, useState } from 'react';
import { GeocodedLocation, searchAddresses, ADDRESS_SEARCH_UNAVAILABLE_MESSAGE } from '../../services/geocoding';

/**
 * Floating search-on-map chip. Mirrors the search box that sits on top of
 * Uber/Bolt pickup pickers — type a place name, get autocomplete from
 * Nominatim, click a result, the parent recenters the map (or, when a pin
 * session is active, drops the draft on the picked place).
 *
 * Reuses `searchAddresses()` from `services/geocoding.ts` (debounced inside
 * this component, cached + rate-limited inside the service).
 */

export interface MapSearchBarProps {
  onPick: (point: { lat: number; lng: number; displayName?: string }) => void;
  /** Override the default placeholder. */
  placeholder?: string;
  /** Hide on small viewports / inside compact map embeds. */
  compact?: boolean;
  /** When set, the parent mirrors a canonical value into the search box — the
   *  pin picker feeds the confirmed reverse-geocoded pin address here so the
   *  box never shows a stale forward-search string while the footer shows the
   *  reverse one. Applied whenever it changes; never clobbers typing (it only
   *  changes on a pin move, not on keystrokes). */
  syncedValue?: string;
}

const MapSearchBar: React.FC<MapSearchBarProps> = ({ onPick, placeholder, compact = false, syncedValue }) => {
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<GeocodedLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<number | null>(null);
  const requestIdRef = useRef(0);
  // Guards for the parent-pushed `syncedValue` (pin picker → search box).
  const lastSyncedRef = useRef<string | undefined>(undefined);
  const skipSearchRef = useRef(false);

  // Mirror the externally-resolved address into the box so it and the pin
  // footer always agree. Only fires when `syncedValue` actually changes (on a
  // pin move), so it never fights the user's in-progress typing.
  useEffect(() => {
    if (syncedValue === undefined) return;
    if (syncedValue === lastSyncedRef.current) return;
    lastSyncedRef.current = syncedValue;
    skipSearchRef.current = true; // don't run autocomplete for a synced value
    setQuery(syncedValue);
  }, [syncedValue]);

  useEffect(() => {
    // A programmatic sync set `query` (not the user typing) — skip the
    // autocomplete fetch + dropdown so a pin move doesn't pop suggestions.
    if (skipSearchRef.current) {
      skipSearchRef.current = false;
      setMatches([]);
      setSearchError(null);
      setLoading(false);
      return;
    }
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setMatches([]);
      setSearchError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setSearchError(null);
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    debounceRef.current = window.setTimeout(async () => {
      try {
        const results = await searchAddresses(trimmed, { limit: 6, signal: controller.signal });
        if (requestIdRef.current !== requestId) return;
        setMatches(results);
        setHighlight(0);
        setLoading(false);
      } catch {
        if (requestIdRef.current !== requestId || controller.signal.aborted) return;
        setMatches([]);
        // The address service failed (a genuine no-match returns normally).
        setSearchError(ADDRESS_SEARCH_UNAVAILABLE_MESSAGE);
        setLoading(false);
      }
    }, 300);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      controller.abort();
    };
  }, [query]);

  // Close the dropdown when the user clicks outside.
  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handlePick = (match: GeocodedLocation) => {
    setQuery(match.displayName);
    setOpen(false);
    setMatches([]);
    onPick({ lat: match.lat, lng: match.lng, displayName: match.displayName });
    inputRef.current?.blur();
  };

  const handleKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight((h) => Math.min(h + 1, matches.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (matches[highlight]) handlePick(matches[highlight]);
    } else if (event.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div
      ref={containerRef}
      className={`pointer-events-auto ${compact ? 'w-full max-w-xs' : 'w-full max-w-md'}`}
    >
      <div className="relative">
        <div className="flex items-center gap-2 rounded-full border border-white/80 bg-white/95 px-3.5 py-2 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
          <svg
            className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.35-4.35M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKey}
            placeholder={placeholder || 'Search addresses, places, landmarks…'}
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          {loading && (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-300 border-t-[#2548AB]" aria-hidden="true" />
          )}
          {!loading && query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setMatches([]);
                setOpen(false);
                inputRef.current?.focus();
              }}
              className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Clear search"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {open && searchError && matches.length === 0 && (
          <p
            role="status"
            className="absolute left-0 right-0 top-full z-20 mt-1.5 rounded-xl border border-white/80 bg-white/95 px-3 py-2 text-[12px] text-amber-700 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-amber-300"
          >
            {searchError}
          </p>
        )}

        {open && matches.length > 0 && (
          <ul
            role="listbox"
            className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-72 overflow-auto rounded-xl border border-white/80 bg-white/95 py-1 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"
          >
            {matches.map((match, index) => (
              <li
                key={`${match.displayName}-${index}`}
                role="option"
                aria-selected={index === highlight}
                onMouseEnter={() => setHighlight(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handlePick(match)}
                className={`flex cursor-pointer items-start gap-2 px-3 py-2 ${
                  index === highlight
                    ? 'bg-[#2548AB]/10 dark:bg-[#2548AB]/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                </svg>
                <p className="line-clamp-2 text-[12px] leading-snug text-slate-800 dark:text-slate-200">
                  {match.displayName}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default MapSearchBar;
