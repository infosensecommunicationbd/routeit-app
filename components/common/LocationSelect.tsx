import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchCities, fetchCountries, fetchStates, type WorldCity, type WorldCountry, type WorldState } from '../../services/world';
import RequiredMark from './RequiredMark';
import { getMerchantCountryId } from '../../utils/regional';

export interface LocationValue {
  country_id: number | null;
  state_id: number | null;
  city_id: number | null;
  /** Denormalized names the parent can keep alongside the ids. */
  country_name: string;
  state_name: string;
  city_name: string;
}

export const emptyLocation = (): LocationValue => ({
  country_id: null,
  state_id: null,
  city_id: null,
  country_name: '',
  state_name: '',
  city_name: '',
});

interface LocationSelectProps {
  value: LocationValue;
  onChange: (v: LocationValue) => void;
  required?: boolean;
  labelClass?: string;
  inputClass?: string;
  /** Render all three selects inline on one row (for compact dialogs). */
  inline?: boolean;
  disabled?: boolean;
  /** Hint that a parent component is currently resolving FK ids from
   *  reverse-geocoded names (e.g. after a pin-on-map confirm). When
   *  set, the state and city dropdowns show a "Resolving…" loading
   *  state and remain interactive even while the parent FK is still
   *  null, so a brief async window doesn't read as "broken / greyed
   *  out" to the merchant. */
  resolving?: boolean;
  /** The address is anchored to map coordinates, so a geocoded country NAME
   *  outranks whatever FK id is currently on `value` (the id lags the name by
   *  one async hop after a pin confirm). Set by AddressInput when lat/lng are
   *  present.
   *
   *  This is now only a tie-breaker for that window: an explicitly-set
   *  `value.country_id` that differs from the store's is respected for every
   *  consumer, pinned or not — see the lock logic below. */
  allowPinnedCountry?: boolean;
}

type SearchSelectItem = { id: number; label: string };

/** Generic searchable dropdown backed by a flat array of items. */
const SearchSelect: React.FC<{
  value: number | null;
  displayValue: string;
  placeholder: string;
  items: SearchSelectItem[];
  disabled?: boolean;
  loading?: boolean;
  onPick: (item: SearchSelectItem) => void;
  triggerClass: string;
}> = ({ value, displayValue, placeholder, items, disabled, loading, onPick, triggerClass }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  // Fixed-position coordinates for the portalled dropdown so it escapes
  // any ancestor overflow-hidden / overflow-auto context.
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current && rootRef.current.contains(t)) return;
      if (popoverRef.current && popoverRef.current.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  // Recompute the dropdown position whenever it opens or the viewport changes
  // so the menu tracks the trigger button even if the page scrolls underneath.
  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const reposition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPos({ top: rect.bottom + 4, left: rect.left, width: Math.max(rect.width, 240) });
    };
    reposition();
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(i => i.label.toLowerCase().includes(q));
  }, [items, search]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || loading}
        onClick={() => setOpen(o => !o)}
        className={`${triggerClass} flex items-center justify-between ${disabled || loading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        {/* Treat any non-empty `displayValue` as a valid pick — even when
           the FK id can't be matched (e.g. Nominatim returned a khan /
           district that isn't in the world.cities table). The user still
           sees their selected text in normal weight, not the placeholder
           grey, and the field saves the name string regardless. */}
        <span className={`truncate ${displayValue || value ? 'text-gray-900 dark:text-slate-100' : 'text-gray-400'}`}>
          {loading ? 'Loading…' : (displayValue || placeholder)}
        </span>
        <svg className={`w-3 h-3 text-gray-400 shrink-0 ml-2 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && pos && typeof document !== 'undefined' && createPortal(
        <div
          ref={popoverRef}
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width, zIndex: 9999 }}
          // The popover is portaled to document.body, which sits outside the
          // `.dashboard-shell` element that carries the `.dark-mode` class
          // driving the project's `dark:` variant. Re-apply that class here
          // so the dark-mode styling below resolves inside the portal.
          className={`${typeof document !== 'undefined' && document.querySelector('.dashboard-shell.dark-mode, .admin-shell.dark-mode') ? 'dark-mode ' : ''}bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden dark:bg-slate-900 dark:border-slate-700`}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="p-2 border-b border-gray-100 dark:border-slate-700">
            <input
              autoFocus
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full px-3 py-2 text-[13px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
            />
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-[13px] text-gray-400 dark:text-slate-500">No results</li>
            )}
            {filtered.slice(0, 500).map(i => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => { onPick(i); setOpen(false); setSearch(''); }}
                  className={`w-full text-left px-3 py-2 text-[13px] transition-colors ${value === i.id ? 'bg-blue-50 text-[#2548AB] dark:bg-blue-500/15 dark:text-blue-200' : 'text-gray-900 hover:bg-gray-50 dark:text-slate-100 dark:hover:bg-slate-800'}`}
                >
                  {i.label}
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

export const LocationSelect: React.FC<LocationSelectProps> = ({
  value,
  onChange,
  required = false,
  labelClass = 'block text-[11px] font-medium text-gray-700 mb-1.5 uppercase tracking-wide',
  inputClass = 'w-full min-w-0 box-border px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-[12px] text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40 transition-all duration-200',
  inline = false,
  disabled = false,
  resolving = false,
  allowPinnedCountry = false,
}) => {
  const [countries, setCountries] = useState<WorldCountry[]>([]);
  const [states, setStates] = useState<WorldState[]>([]);
  const [cities, setCities] = useState<WorldCity[]>([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);

  useEffect(() => {
    fetchCountries()
      .then(setCountries)
      .catch((err) => { console.error('LocationSelect: failed to load countries', err); setCountries([]); });
  }, []);

  useEffect(() => {
    if (!value.country_id) {
      setStates([]);
      return;
    }
    let cancelled = false;
    setLoadingStates(true);
    fetchStates(value.country_id)
      .then(list => { if (!cancelled) setStates(list); })
      .catch(() => { if (!cancelled) setStates([]); })
      .finally(() => { if (!cancelled) setLoadingStates(false); });
    return () => { cancelled = true; };
  }, [value.country_id]);

  useEffect(() => {
    if (!value.state_id) {
      setCities([]);
      return;
    }
    let cancelled = false;
    setLoadingCities(true);
    fetchCities(value.state_id)
      .then(list => { if (!cancelled) setCities(list); })
      .catch(() => { if (!cancelled) setCities([]); })
      .finally(() => { if (!cancelled) setLoadingCities(false); });
    return () => { cancelled = true; };
  }, [value.state_id]);

  // Every address under a merchant sits in that merchant's operating country,
  // so lock the country selector to it: this tenant's customers and drivers
  // can't pick another, and it comes pre-filled. When there's no tenant country
  // (legacy session / cross-tenant context) the field stays a free picker.
  // State and city remain fully editable within the locked country.
  //
  // Exception — a country the PARENT explicitly set is authoritative and always
  // wins over the store lock, whether it came from a map pin or from a saved
  // record being hydrated. Forcing it back destroyed real data: a driver whose
  // home address sits in another country had Country snapped to the store and
  // State/City nulled on every single reload, so the (correctly stored) address
  // lost fields each time the page loaded.
  const lockedCountryId = getMerchantCountryId();
  const storeCountry = lockedCountryId != null
    ? countries.find(c => c.id === lockedCountryId) ?? null
    : null;
  const nameDiffersFromStore =
    !!value.country_name && !!storeCountry &&
    value.country_name.trim().toLowerCase() !== storeCountry.name.toLowerCase();
  // With an FK id present the id is the truth. Without one — a legacy free-text
  // record, or the optimistic write right after a map pin while the id is still
  // resolving — fall back to the country NAME so the field neither snaps back
  // to the store nor flickers through it. `allowPinnedCountry` additionally
  // trusts the name over a stale id during that pin window.
  const externalCountry = lockedCountryId != null && (
    (value.country_id != null && value.country_id !== lockedCountryId) ||
    ((value.country_id == null || allowPinnedCountry) && nameDiffersFromStore)
  );
  const isCountryLocked = lockedCountryId != null && !externalCountry;
  const lockedCountryName = isCountryLocked
    ? (storeCountry?.name ?? value.country_name)
    : value.country_name;

  useEffect(() => {
    if (lockedCountryId == null || externalCountry) return;
    // Pre-fill the store country into a GENUINELY EMPTY address only. Anything
    // the parent already hydrated — a saved record, a resolved pin, a parsed
    // legacy string — is left exactly as it arrived. Re-emitting a hydrated
    // value here was the single root cause behind three separate reports: it
    // wiped saved state/city on reload, and it marked never-touched forms as
    // having unsaved changes before the user had typed anything.
    if (value.country_id != null || value.country_name) return;
    const locked = countries.find(c => c.id === lockedCountryId);
    if (!locked) return;
    // Spread `value` rather than rebuilding it — this path must never be able
    // to blank a sibling field, even one that shouldn't be set yet.
    onChange({ ...value, country_id: locked.id, country_name: locked.name });
    // onChange is intentionally excluded — parents pass a fresh closure each
    // render, and the guard above makes this fire at most once (the emit sets
    // country_id, which then short-circuits every later pass).
  }, [lockedCountryId, externalCountry, value.country_id, value.country_name, countries]);

  const handleCountryPick = (item: SearchSelectItem) => {
    const c = countries.find(x => x.id === item.id);
    if (!c) return;
    onChange({
      country_id: c.id,
      country_name: c.name,
      state_id: null,
      state_name: '',
      city_id: null,
      city_name: '',
    });
  };

  const handleStatePick = (item: SearchSelectItem) => {
    const s = states.find(x => x.id === item.id);
    if (!s) return;
    onChange({
      ...value,
      state_id: s.id,
      state_name: s.name,
      city_id: null,
      city_name: '',
    });
  };

  const handleCityPick = (item: SearchSelectItem) => {
    const c = cities.find(x => x.id === item.id);
    if (!c) return;
    onChange({
      ...value,
      city_id: c.id,
      city_name: c.name,
    });
  };

  const countryItems = countries.map<SearchSelectItem>(c => ({ id: c.id, label: c.name }));
  const stateItems = states.map<SearchSelectItem>(s => ({ id: s.id, label: s.name }));
  const cityItems = cities.map<SearchSelectItem>(c => ({ id: c.id, label: c.name }));

  const containerCls = inline ? 'grid grid-cols-3 gap-3 min-w-0' : 'grid grid-cols-1 md:grid-cols-3 gap-3 min-w-0';

  return (
    <div className={containerCls}>
      <div>
        <label className={labelClass}>
          Country{required && <RequiredMark />}
          {isCountryLocked && (
            <span className="ml-1 font-normal normal-case text-gray-400">· set by your store</span>
          )}
        </label>
        <SearchSelect
          value={isCountryLocked ? lockedCountryId : value.country_id}
          displayValue={isCountryLocked ? (lockedCountryName ?? '') : value.country_name}
          placeholder="Select country"
          items={countryItems}
          onPick={handleCountryPick}
          triggerClass={inputClass}
          disabled={disabled || isCountryLocked}
        />
      </div>
      <div>
        <label className={labelClass}>State</label>
        <SearchSelect
          value={value.state_id}
          displayValue={value.state_name}
          // When the parent has reverse-geocoded a state name but the
          // FK lookup hasn't landed yet (or returned no match), keep
          // the dropdown enabled with the geocoded name visible —
          // greying it out the moment after a pin-on-map confirm
          // reads as "the auto-fill broke." `resolving` triggers a
          // "Loading…" hint while the FK is in flight; outside that
          // window the dropdown stays interactive so the merchant
          // can pick a manual replacement.
          placeholder={value.country_id ? 'Select state' : (value.state_name ? 'Pinned from map - pick to refine' : 'Pick country first')}
          items={stateItems}
          onPick={handleStatePick}
          triggerClass={inputClass}
          disabled={disabled || (!value.country_id && !value.state_name)}
          loading={loadingStates || (resolving && !value.state_id)}
        />
      </div>
      <div>
        <label className={labelClass}>City</label>
        <SearchSelect
          value={value.city_id}
          displayValue={value.city_name}
          placeholder={value.state_id ? 'Select city' : (value.city_name ? 'Pinned from map - pick to refine' : 'Pick state first')}
          items={cityItems}
          onPick={handleCityPick}
          triggerClass={inputClass}
          disabled={disabled || (!value.state_id && !value.city_name)}
          loading={loadingCities || (resolving && !value.city_id)}
        />
      </div>
    </div>
  );
};
