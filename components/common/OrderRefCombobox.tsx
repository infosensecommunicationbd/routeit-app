import React, { useEffect, useRef, useState } from 'react';
import { orderStatusLabel } from '../../services/orderStatus';

export interface OrderRefOption {
  id: string | number;
  /** The reference written into the field when picked (e.g. "#icag-10478"). */
  ref: string;
  /** Secondary line — customer / recipient name. */
  customerName?: string | null;
  /** Raw status key; rendered through orderStatusLabel. */
  status?: string | null;
}

interface OrderRefComboboxProps {
  value: string;
  onChange: (value: string) => void;
  /** Load order options for a search query. Empty query = recent orders.
   *  Each surface supplies its own loader (merchant / customer / driver
   *  order lists live behind different endpoints). */
  loadOptions: (query: string) => Promise<OrderRefOption[]>;
  placeholder?: string;
  /** Override the input class to match the host dialog's fields. */
  inputClassName?: string;
}

const DEFAULT_INPUT_CLASS =
  'w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[13px] text-gray-700 focus:border-[#2548AB]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15 transition-all';

/**
 * Order-reference combobox for support-ticket forms: a free-text input
 * (custom references and "no order" stay valid) with a dropdown of the
 * account's existing orders, server-searched as the user types. Picking a
 * row writes its order number into the field; typing anything else keeps
 * the text as-is. Dependency-free plain React, same interaction pattern as
 * SearchSelect (outside-click / Escape close).
 */
export const OrderRefCombobox: React.FC<OrderRefComboboxProps> = ({
  value,
  onChange,
  loadOptions,
  placeholder = 'Search orders or type a reference',
  inputClassName = DEFAULT_INPUT_CLASS,
}) => {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<OrderRefOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Monotonic request id — a stale (slower) response must never overwrite
  // the options of a newer query.
  const requestSeq = useRef(0);
  // When a row is picked, the value change must not re-run the search and
  // pop the list back open.
  const skipNextSearch = useRef(false);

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

  // Debounced server search while the dropdown is open. The leading '#' of a
  // display reference is stripped so it matches the backend's raw numbers.
  useEffect(() => {
    if (!open) return;
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    const seq = ++requestSeq.current;
    setLoading(true);
    setLoadError(false);
    const timer = setTimeout(() => {
      loadOptions(value.trim().replace(/^#/, ''))
        .then((rows) => {
          if (requestSeq.current !== seq) return;
          setOptions(rows);
          setLoading(false);
        })
        .catch(() => {
          if (requestSeq.current !== seq) return;
          setOptions([]);
          setLoadError(true);
          setLoading(false);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [open, value, loadOptions]);

  const pick = (ref: string) => {
    skipNextSearch.current = true;
    onChange(ref);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <input
        value={value}
        onChange={(e) => { onChange(e.target.value); if (!open) setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        className={inputClassName}
      />
      {open && (
        <div className="absolute z-50 top-full left-0 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
          <ul role="listbox" className="max-h-60 overflow-y-auto py-1">
            {value.trim() !== '' && (
              <li>
                <button
                  type="button"
                  onClick={() => pick('')}
                  className="w-full px-3 py-2 text-[12px] text-left text-gray-500 hover:bg-gray-50 transition-colors"
                >
                  No linked order
                </button>
              </li>
            )}
            {loading && (
              <li className="px-3 py-2 text-[12px] text-gray-400">Searching orders…</li>
            )}
            {!loading && loadError && (
              <li className="px-3 py-2 text-[12px] text-gray-400">Couldn't load orders — type the reference instead</li>
            )}
            {!loading && !loadError && options.length === 0 && (
              <li className="px-3 py-2 text-[12px] text-gray-400">
                {value.trim() ? 'No matching orders — the typed reference is kept' : 'No orders yet'}
              </li>
            )}
            {!loading && options.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => pick(o.ref)}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-[12px] text-left hover:bg-gray-50 transition-colors ${o.ref === value ? 'bg-blue-50' : ''}`}
                >
                  <span className="font-semibold text-gray-900 shrink-0" data-no-sentence-case="true">{o.ref}</span>
                  {o.customerName && <span className="flex-1 truncate text-gray-500">{o.customerName}</span>}
                  {o.status && <span className="shrink-0 text-[11px] text-gray-400">{orderStatusLabel(o.status)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default OrderRefCombobox;
