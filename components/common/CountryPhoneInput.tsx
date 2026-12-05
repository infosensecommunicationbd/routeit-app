import React, { useEffect, useMemo, useRef, useState } from 'react';
import { joinE164, splitE164, type WorldCountry } from '../../services/world';
import { useCountries } from './useCountries';
import CountryFlag from './CountryFlag';

interface CountryPhoneInputProps {
  /** E.164-ish stored value e.g. "+85512345678". Empty string when unset. */
  value: string;
  /** Called with the composed E.164 string (or "" when number is cleared). */
  onChange: (value: string) => void;
  /** ISO2 of a default country to preselect when `value` is empty. */
  defaultCountryIso2?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** Read-only: the number stays selectable/copyable but isn't editable,
   *  and the country-code picker can't open. Distinct from `disabled`
   *  (which greys out + blocks text selection). */
  readOnly?: boolean;
  /** Lock ONLY the dial-code picker (can't be opened/changed) while the
   *  number input stays fully editable. Used when the country is fixed by
   *  context — e.g. a merchant's customers/drivers must use the merchant's
   *  country dial code. Pair with a controlled `country` prop. */
  lockCountry?: boolean;
  /** Tailwind class for the number input side. */
  inputClass?: string;
  /** Compact style: smaller chrome for dense modals. */
  compact?: boolean;
  /**
   * Visual size preset:
   *   'sm' = compact (dashboard modals)
   *   'md' = default (detail forms)
   *   'lg' = large auth-page style (px-4 py-3, text-sm, font-semibold)
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Controlled-country override. When provided (even as null), the dial-code
   * picker's selection is driven by this prop instead of being derived from
   * `value`. Use this to keep the input in sync with a sibling country picker.
   */
  country?: WorldCountry | null;
  /** Called when the user picks a country from the dial-code dropdown. */
  onCountryChange?: (country: WorldCountry | null) => void;
}

/**
 * Phone input with a country-code dropdown on the left.
 * Emits a single composed string `+{phone_code}{digits}` back to the parent.
 * Countries come from the nnjeim/world API (cached 24 h via services/world).
 */
const CountryPhoneInput: React.FC<CountryPhoneInputProps> = ({
  value,
  onChange,
  defaultCountryIso2,
  placeholder = 'Local number',
  required = false,
  disabled = false,
  readOnly = false,
  lockCountry = false,
  inputClass,
  compact = false,
  size,
  country,
  onCountryChange,
}) => {
  /** Resolve final size — explicit `size` wins, `compact` maps to 'sm', otherwise 'md'. */
  const resolvedSize: 'sm' | 'md' | 'lg' = size ?? (compact ? 'sm' : 'md');
  // `locked` blocks the dial-code picker from opening. It covers disabled,
  // read-only, AND lockCountry (fixed dial code). The number input itself is
  // gated separately below — lockCountry leaves it editable, only disabled /
  // read-only touch it.
  const locked = disabled || readOnly || lockCountry;
  const isControlledCountry = country !== undefined;
  const { countries, status: countriesStatus, retry: retryCountries } = useCountries();
  const [selected, setSelected] = useState<WorldCountry | null>(null);
  const [numberPart, setNumberPart] = useState<string>('');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  /** Country shown in the trigger / used to compose E.164. Falls back to internal
   *  state in uncontrolled mode. */
  const effectiveCountry = isControlledCountry ? country ?? null : selected;

  /* Sync from parent value whenever it OR the country list changes.
   * In controlled-country mode the country comes from the prop, so we only
   * sync the digits portion here. */
  useEffect(() => {
    if (countries.length === 0) return;
    if (isControlledCountry) {
      if (value) {
        const parsed = splitE164(value, countries, defaultCountryIso2);
        setNumberPart(parsed.number);
      } else {
        setNumberPart('');
      }
      return;
    }
    if (value) {
      const parsed = splitE164(value, countries, defaultCountryIso2);
      setNumberPart(parsed.number);
      if (parsed.country) {
        setSelected(parsed.country);
      } else {
        // A bare local number with no dial code — a row saved before the
        // picker existed, or by a client that never composed E.164. It used
        // to leave the picker on "Code" with a red "select a country code"
        // hint even though the merchant's country is known. Fold it under
        // the default (the merchant's) country and hand the composed number
        // back so the next save stores it properly.
        const preset = selected ?? (defaultCountryIso2
          ? countries.find(c => c.iso2.toLowerCase() === defaultCountryIso2.toLowerCase()) ?? null
          : null);
        setSelected(preset);
        if (preset && parsed.number) emit(preset, parsed.number);
      }
    } else if (!selected && defaultCountryIso2) {
      const preset = countries.find(c => c.iso2.toLowerCase() === defaultCountryIso2.toLowerCase());
      if (preset) {
        setSelected(preset);
        // The default can land after the field is already interactive (callers
        // resolve it asynchronously — e.g. the merchant's country). Digits
        // typed before then emitted '' for want of a dial code, so recompose.
        if (numberPart) emit(preset, numberPart);
      } else {
        setNumberPart('');
      }
    } else if (!value) {
      setNumberPart('');
    }
    // `defaultCountryIso2` is a dep so an asynchronously-resolved default still
    // preselects; the `!selected` guard keeps it from overriding a user pick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, countries, defaultCountryIso2]);

  /* When the controlled country changes externally (e.g. user picked it from
   * a sibling country dropdown), recompose the E.164 with the new dial code
   * so the parent's value stays consistent. */
  useEffect(() => {
    if (!isControlledCountry || countries.length === 0) return;
    // Digits from the parent value, not `numberPart`: on the load that
    // populates the country list this runs in the same pass as the sync
    // effect above, before its setNumberPart has landed, and reading the
    // stale '' wiped a bare (dial-code-less) stored number to ''.
    const digits = value ? splitE164(value, countries, defaultCountryIso2).number : numberPart;
    // No country yet (still resolving the merchant's) — nothing to recompose
    // with; leave whatever the parent holds alone rather than blanking it.
    if (!country) return;
    const expected = digits ? joinE164(country.phone_code, digits) : '';
    if (expected !== value) onChange(expected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country?.id, countries.length]);

  /* Close dropdown on outside click. */
  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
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

  const emit = (country: WorldCountry | null, digits: string) => {
    if (!country || !digits) {
      onChange('');
      return;
    }
    onChange(joinE164(country.phone_code, digits));
  };

  const handleCountryPick = (c: WorldCountry) => {
    if (!isControlledCountry) setSelected(c);
    setOpen(false);
    setSearch('');
    onCountryChange?.(c);
    emit(c, numberPart);
  };

  const handleNumberChange = (raw: string) => {
    // If the user pastes a full E.164 string (e.g. "+15551234567"), extract
    // just the local part so the country code isn't doubled on emit.
    let digits: string;
    if (raw.trimStart().startsWith('+') && countries.length > 0) {
      const parsed = splitE164(raw.trim(), countries, defaultCountryIso2);
      if (parsed.country) {
        // When the dial code is locked, a pasted +code must NOT switch the
        // country — we keep the fixed country and only take the local digits
        // (so the merchant's country code is enforced regardless of paste).
        if (!locked) {
          // Free picker: adopt the pasted country.
          if (!isControlledCountry) setSelected(parsed.country);
          onCountryChange?.(parsed.country);
        }
        digits = parsed.number.replace(/\D/g, '').slice(0, 15);
        setNumberPart(digits);
        const resolvedCountry = locked
          ? effectiveCountry
          : (isControlledCountry ? (effectiveCountry ?? parsed.country) : parsed.country);
        emit(resolvedCountry, digits);
        return;
      }
    }
    digits = raw.replace(/\D/g, '').slice(0, 15);
    setNumberPart(digits);
    emit(effectiveCountry, digits);
  };

  const hasCode = Boolean(effectiveCountry);
  // Empty state: show a readable "Code" hint instead of a near-invisible bare "+"
  // so the picker clearly reads as interactive.
  const codeLabel = effectiveCountry ? `+${String(effectiveCountry.phone_code).replace(/\+/g, '')}` : 'Code';
  // A local number with no country code can't compose a valid E.164, so `emit`
  // sends "" and the number silently fails to save. Surface that as a visible
  // validation state (red trigger + hint) instead of failing silently, so the
  // user knows to pick a code. Only while there are digits and no country
  // resolved — never on an empty field or before the country list loads.
  const missingCountry = numberPart.length > 0 && !effectiveCountry && !locked;

  /* Size presets. 'lg' matches the auth-page standard input chrome so the
   * whole control visually aligns with sibling text inputs. */
  const sizeInputCls =
    resolvedSize === 'sm' ? 'px-3 py-2 text-[12px]'
    : resolvedSize === 'lg' ? 'px-4 py-3 text-sm font-semibold'
    : 'px-3.5 py-2.5 text-[12px]';
  const sizeTriggerCls =
    resolvedSize === 'sm' ? 'px-2.5 py-2 text-[12px]'
    : resolvedSize === 'lg' ? 'px-3 py-3 text-sm font-semibold'
    : 'px-3 py-2.5 text-[12px]';

  const finalInputCls = inputClass ?? (
    `w-full min-w-0 box-border ${sizeInputCls} bg-white border border-slate-200 rounded-r-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40 transition-all duration-200 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400`
  );

  return (
    <div className="w-full min-w-0">
    <div ref={rootRef} className="relative flex w-full min-w-0">
      <button
        type="button"
        onClick={() => !locked && setOpen(o => !o)}
        disabled={locked}
        className={`flex items-center gap-1.5 ${sizeTriggerCls} bg-white border border-r-0 rounded-l-xl text-slate-700 hover:bg-slate-50 transition-colors shrink-0 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 ${missingCountry ? 'border-destructive dark:border-destructive' : 'border-slate-200 dark:border-slate-600'} ${locked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <CountryFlag iso2={effectiveCountry?.iso2} emoji={effectiveCountry?.emoji} />
        <span className={hasCode ? 'text-gray-900 dark:text-slate-100' : 'text-gray-500 dark:text-slate-300'}>{codeLabel}</span>
        <svg className={`w-3 h-3 text-gray-400 dark:text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      <input
        type="text"
        value={numberPart}
        onChange={(e) => handleNumberChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        inputMode="tel"
        maxLength={15}
        className={finalInputCls}
      />

      {open && !locked && (
        // Country names are proper nouns ("United States", "Åland Islands") —
        // opt the list out of the global sentence-case pass, same as
        // CountrySelect's popover does.
        <div data-no-sentence-case="true" className="absolute z-50 top-full left-0 mt-1 w-[300px] bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden dark:bg-slate-800 dark:border-slate-600">
          <div className="p-2 border-b border-gray-100 dark:border-slate-700">
            <input
              autoFocus
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search country or code..."
              className="w-full px-3 py-2 text-[12px] border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 dark:bg-slate-900 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
          </div>
          <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
            {countriesStatus === 'loading' && (
              <li className="px-3 py-2 text-[12px] text-gray-400 dark:text-slate-400">Loading countries…</li>
            )}
            {countriesStatus === 'error' && (
              <li className="px-3 py-2 text-[12px] text-gray-500 dark:text-slate-400">
                Couldn't load countries.{' '}
                <button type="button" onClick={retryCountries} className="font-semibold text-[#2548AB] underline underline-offset-2">
                  Try again
                </button>
              </li>
            )}
            {countriesStatus === 'ready' && filtered.length === 0 && (
              <li className="px-3 py-2 text-[12px] text-gray-400 dark:text-slate-400">No countries found</li>
            )}
            {filtered.slice(0, 200).map(c => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => handleCountryPick(c)}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-left hover:bg-gray-50 transition-colors dark:hover:bg-slate-700 ${effectiveCountry?.id === c.id ? 'bg-blue-50 dark:bg-blue-500/25' : ''}`}
                >
                  <CountryFlag iso2={c.iso2} emoji={c.emoji} />
                  <span className="flex-1 truncate text-gray-900 dark:text-slate-100">{c.name}</span>
                  <span className="text-gray-500 tabular-nums dark:text-slate-400">+{String(c.phone_code).replace(/\+/g, '')}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
      {missingCountry && (
        <p className="mt-1 text-[11px] text-destructive">Select a country code for this phone number</p>
      )}
    </div>
  );
};

export default CountryPhoneInput;
