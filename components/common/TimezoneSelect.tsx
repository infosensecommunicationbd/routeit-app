import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  TIMEZONES,
  type TimezoneEntry,
  resolveTimezoneEntry,
  getUtcOffsetMinutes,
  formatUtcOffset,
  formatLocalTime,
} from '../../utils/regional';

interface TimezoneSelectProps {
  /** Stored timezone value — IANA id or a legacy short code (EST, PST…). */
  value: string;
  /** Called with the picked IANA id. */
  onChange: (iana: string) => void;
  disabled?: boolean;
  /** Forwarded to the trigger button so a visible `<label htmlFor>` can bind to it. */
  id?: string;
  /** Override the trigger button class to match the host form's inputs. */
  className?: string;
  /** Trigger text when nothing is selected. */
  placeholder?: string;
}

type TimezoneRow = TimezoneEntry & {
  offsetMinutes: number | null;
  offsetLabel: string;
  time: string;
  /** Lowercased haystack the search query is matched against. */
  searchText: string;
};

/** One keyboard-navigable entry: the device-timezone shortcut or a zone row. */
type NavItem = { kind: 'detect' | 'zone'; row: TimezoneRow };

const DEFAULT_TRIGGER_CLS =
  'flex w-full items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 text-[12px] text-gray-900 transition-all focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white';

/** Popover width floor so the offset/name/time columns never crush. */
const MIN_POPOVER_WIDTH = 360;
/** Estimated popover height (search bar + max-h-72 list) for flip-up math. */
const EST_POPOVER_HEIGHT = 352;

const buildRow = (entry: TimezoneEntry, now: Date): TimezoneRow => {
  const offsetMinutes = getUtcOffsetMinutes(entry.iana, now);
  const offsetLabel = formatUtcOffset(offsetMinutes);
  return {
    ...entry,
    offsetMinutes,
    offsetLabel,
    time: formatLocalTime(entry.iana, now),
    searchText: `${entry.name} ${entry.code} ${entry.iana.replace(/[_/]/g, ' ')} ${offsetLabel} ${offsetLabel.replace('UTC', 'GMT')}`.toLowerCase(),
  };
};

/**
 * Standard timezone picker: searchable dropdown, one row per zone showing the
 * zero-padded UTC offset, zone name, abbreviation, and live local time, sorted
 * west → east by the current offset (DST-aware). Includes a "use device
 * timezone" shortcut.
 *
 * The popover renders through a portal with fixed positioning: its host
 * surfaces (settings card, profile card, admin modal) clip or scroll
 * `overflow` children, and `overflow-hidden` ancestors are still
 * programmatically scrollable — an in-place absolute popover both gets
 * clipped and lets focus/scroll calls silently scroll the card itself.
 *
 * Timezone names, codes, and offsets are reference data full of proper nouns
 * and acronyms, so both the trigger and the portal content opt out of the
 * global sentence-case pass.
 */
const TimezoneSelect: React.FC<TimezoneSelectProps> = ({
  value,
  onChange,
  disabled = false,
  id,
  className,
  placeholder = 'Select timezone',
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [now, setNow] = useState<Date>(() => new Date());
  const [pos, setPos] = useState({ top: 0, left: 0, width: MIN_POPOVER_WIDTH });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // Listbox auto-scroll must follow only keyboard-driven cursor moves —
  // scrolling on hover shifts the list under the pointer (misclick ratchet).
  const navSource = useRef<'keyboard' | 'pointer'>('keyboard');
  const listboxId = React.useId();

  // Keep the per-row local times fresh while mounted.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const selected = useMemo(() => {
    const entry = resolveTimezoneEntry(value);
    return entry ? buildRow(entry, now) : null;
  }, [value, now]);

  const rows = useMemo(() => {
    const base = TIMEZONES.map((tz) => buildRow(tz, now));
    // A saved zone outside the curated list still needs a row so the current
    // selection is visible and re-selectable.
    if (selected && !base.some((r) => r.iana === selected.iana)) base.push(selected);
    return base.sort(
      (a, b) => (a.offsetMinutes ?? 0) - (b.offsetMinutes ?? 0) || a.name.localeCompare(b.name),
    );
  }, [now, selected]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.searchText.includes(q));
  }, [rows, search]);

  // Device-timezone shortcut. Resolves the device zone itself (synthesizing a
  // row when it's outside the curated list) so picking it stores the true
  // device IANA id, never a same-offset stand-in.
  const detected = useMemo(() => {
    try {
      const deviceIana = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!deviceIana) return null;
      const entry = resolveTimezoneEntry(deviceIana);
      return entry ? buildRow(entry, now) : null;
    } catch {
      return null;
    }
  }, [now]);

  // Everything the keyboard cursor can land on, in render order: the shortcut
  // (when shown) followed by the filtered zone rows.
  const navItems = useMemo<NavItem[]>(() => {
    const items: NavItem[] = [];
    if (detected && !search.trim()) items.push({ kind: 'detect', row: detected });
    for (const r of filtered) items.push({ kind: 'zone', row: r });
    return items;
  }, [detected, filtered, search]);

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

  // Re-anchor when opening and whenever filtering changes the popover's
  // height (a flipped-up popover must stay glued to the trigger as it
  // shrinks or grows).
  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, navItems.length, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !popoverRef.current?.contains(t)) setOpen(false);
    };
    // Document-level so Escape still closes after focus leaves the search
    // input (e.g. a click on the popover's non-interactive padding).
    const onDocKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    // Any ancestor may scroll while open (capture catches them all) — keep
    // the popover glued to the trigger.
    const onReposition = () => updatePosition();
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onDocKey);
    window.addEventListener('scroll', onReposition, true);
    window.addEventListener('resize', onReposition);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onDocKey);
      window.removeEventListener('scroll', onReposition, true);
      window.removeEventListener('resize', onReposition);
    };
  }, [open, updatePosition]);

  // Opening focuses the search without scrolling ancestors (a plain focus()
  // or autoFocus scrolls every scrollable ancestor — including
  // overflow-hidden cards, which visually corrupts them) and seeds the
  // keyboard cursor on the current selection; closing resets the search.
  useEffect(() => {
    if (open) {
      searchRef.current?.focus({ preventScroll: true });
      navSource.current = 'keyboard';
      setActiveIndex(
        selected ? navItems.findIndex((it) => it.kind === 'zone' && it.row.iana === selected.iana) : -1,
      );
    } else {
      setSearch('');
      setActiveIndex(-1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Typing a query moves the cursor to the first hit (or clears it when
  // nothing matches, so aria-activedescendant never points at a missing id).
  useEffect(() => {
    if (open) {
      navSource.current = 'keyboard';
      setActiveIndex(search.trim() && navItems.length ? 0 : -1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Keep the keyboard cursor visible by scrolling ONLY the listbox — never
  // scrollIntoView, which also scrolls every outer container.
  useEffect(() => {
    if (!open || activeIndex < 0 || navSource.current !== 'keyboard') return;
    const list = listRef.current;
    const el = list?.querySelector(`[data-index="${activeIndex}"]`);
    if (!list || !el) return;
    const listRect = list.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    if (elRect.top < listRect.top) list.scrollTop += elRect.top - listRect.top;
    else if (elRect.bottom > listRect.bottom) list.scrollTop += elRect.bottom - listRect.bottom;
  }, [open, activeIndex]);

  const pick = (iana: string) => {
    onChange(iana);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const moveCursor = (updater: (i: number) => number) => {
    navSource.current = 'keyboard';
    setActiveIndex(updater);
  };

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveCursor((i) => Math.min(i + 1, navItems.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveCursor((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Home' && navItems.length) {
      e.preventDefault();
      moveCursor(() => 0);
    } else if (e.key === 'End' && navItems.length) {
      e.preventDefault();
      moveCursor(() => navItems.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = navItems[activeIndex];
      if (item) pick(item.row.iana);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const onTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setOpen(true);
    }
  };

  const popover = open ? (
    // The portal root needs its own sentence-case opt-out — it mounts on
    // <body>, outside the trigger's opted-out subtree.
    <div
      ref={popoverRef}
      data-no-sentence-case="true"
      style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width }}
      className="z-[1100] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl"
    >
      <div className="border-b border-gray-100 p-2">
        <input
          ref={searchRef}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listboxId}
          aria-activedescendant={activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined}
          aria-autocomplete="list"
          aria-label="Search timezone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={onSearchKeyDown}
          placeholder="Search city, country, or abbreviation…"
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-[12px] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20"
        />
      </div>
      {navItems.length === 0 && (
        <p role="status" className="px-3 py-3 text-center text-[12px] text-gray-500">
          No timezone matches your search
        </p>
      )}
      <ul id={listboxId} ref={listRef} role="listbox" aria-label="Timezones" className="max-h-72 overflow-y-auto py-1">
        {navItems.map((item, i) => {
          const isActive = i === activeIndex;
          const activeCls = isActive ? 'bg-gray-100 ring-2 ring-inset ring-[#2548AB]/70' : '';
          if (item.kind === 'detect') {
            return (
              <li
                key="detect-device"
                id={`${listboxId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={false}
                onClick={() => pick(item.row.iana)}
                onMouseEnter={() => {
                  navSource.current = 'pointer';
                  setActiveIndex(i);
                }}
                className={`flex cursor-pointer items-center gap-2 border-b border-gray-100 px-3 py-2 text-[12px] transition-colors ${activeCls || 'hover:bg-gray-50'}`}
              >
                <svg
                  className="h-3.5 w-3.5 shrink-0 text-[#2548AB]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 100-18 9 9 0 000 18z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l2.5 2.5" />
                </svg>
                <span className="font-medium text-[#2548AB]">Use device timezone</span>
                <span className="ml-auto truncate text-[11px] text-gray-500">
                  {item.row.name} · {item.row.offsetLabel}
                </span>
              </li>
            );
          }
          const r = item.row;
          const isSelected = selected?.iana === r.iana;
          return (
            <li
              key={r.iana}
              id={`${listboxId}-${i}`}
              data-index={i}
              role="option"
              aria-selected={isSelected}
              onClick={() => pick(r.iana)}
              onMouseEnter={() => {
                navSource.current = 'pointer';
                setActiveIndex(i);
              }}
              className={`flex cursor-pointer items-center gap-2.5 px-3 py-1.5 text-[12px] transition-colors ${
                activeCls || (isSelected ? 'bg-blue-50' : 'hover:bg-gray-50')
              }`}
            >
              <span className="w-[70px] shrink-0 text-[11px] font-medium tabular-nums text-gray-600">
                {r.offsetLabel}
              </span>
              <span className="min-w-0 flex-1 truncate text-gray-900">
                {r.name}
                {r.code && <span className="ml-1.5 text-[10px] font-semibold text-gray-400">{r.code}</span>}
              </span>
              <span className="shrink-0 text-right text-[11px] tabular-nums text-gray-500">{r.time}</span>
              <span className="w-3.5 shrink-0">
                {isSelected && (
                  <svg
                    className="h-3.5 w-3.5 text-[#2548AB]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  ) : null;

  return (
    <div ref={rootRef} data-no-sentence-case="true" className="relative">
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${className ?? DEFAULT_TRIGGER_CLS} ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
      >
        {selected ? (
          <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
            <span className="shrink-0 text-[11px] font-medium tabular-nums text-gray-600">
              ({selected.offsetLabel})
            </span>
            <span className="truncate font-medium text-gray-900">{selected.name}</span>
          </span>
        ) : (
          <span className="flex-1 truncate text-left text-gray-500">{placeholder}</span>
        )}
        <span className="flex shrink-0 items-center gap-2">
          {selected && selected.time && (
            <span className="hidden text-[11px] tabular-nums text-gray-500 sm:inline">{selected.time}</span>
          )}
          <svg
            className={`h-3 w-3 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>
      {popover && createPortal(popover, document.body)}
    </div>
  );
};

export default TimezoneSelect;
