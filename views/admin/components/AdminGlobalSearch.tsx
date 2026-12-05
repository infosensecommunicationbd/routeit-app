import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchPlatform, type SearchHit, type SearchResults } from '../../../services/platformMetrics';

/**
 * One box that resolves anything an operator has in front of them — an order
 * number, a tracking token, a phone number, an email, a merchant code, a
 * ticket reference — to the merchant it belongs to.
 *
 * The merchant name on every result is the point. Support previously started
 * by guessing which merchant to open; with a database per merchant, that guess
 * was the expensive part of every investigation.
 */

const GROUPS: Array<{ key: keyof Pick<SearchResults, 'merchants' | 'orders' | 'customers' | 'drivers' | 'tickets'>; label: string }> = [
  { key: 'merchants', label: 'Merchants' },
  { key: 'orders', label: 'Orders' },
  { key: 'customers', label: 'Customers' },
  { key: 'drivers', label: 'Drivers' },
  { key: 'tickets', label: 'Tickets' },
];

const TYPE_CHIP: Record<SearchHit['type'], string> = {
  merchant: 'bg-blue-50 text-blue-700',
  order: 'bg-cyan-50 text-cyan-700',
  customer: 'bg-violet-50 text-violet-700',
  driver: 'bg-emerald-50 text-emerald-700',
  ticket: 'bg-amber-50 text-amber-800',
};

const AdminGlobalSearch: React.FC = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Close on an outside click or Escape. Without this the panel outlives the
  // intent that opened it and covers whatever the operator clicked next.
  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const run = useCallback(async (term: string) => {
    // Each keystroke supersedes the last request. A search fans out across
    // merchant databases, so a slow early response landing after a fast later
    // one would show results for a query the operator has already replaced.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const data = await searchPlatform(term, controller.signal);
      if (!controller.signal.aborted) setResults(data);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : 'Search failed.');
      setResults(null);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults(null);
      setError('');
      return;
    }

    const timer = setTimeout(() => void run(term), 300);
    return () => clearTimeout(timer);
  }, [query, run]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const go = (hit: SearchHit) => {
    setOpen(false);
    setQuery('');
    setResults(null);
    navigate(hit.href);
  };

  const hasResults = Boolean(results && results.total > 0);
  const showPanel = open && query.trim().length >= 2;

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search orders, customers, drivers, merchants…"
        aria-label="Search across all merchants"
        className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-medium text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
      />

      {showPanel && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
          {loading && !results && (
            <p className="px-4 py-3 text-[12px] text-slate-500">Searching every merchant…</p>
          )}

          {error && <p className="px-4 py-3 text-[12px] font-medium text-rose-600">{error}</p>}

          {results && !hasResults && !loading && (
            <p className="px-4 py-3 text-[12px] text-slate-500">
              Nothing matched "{results.query}".
            </p>
          )}

          {results?.degraded && results.degraded.tenants_failed > 0 && (
            <p className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-[11px] font-medium text-amber-800">
              {results.degraded.tenants_failed} merchant
              {results.degraded.tenants_failed === 1 ? '' : 's'} could not be searched.
            </p>
          )}

          {results?.degraded?.failed_sources && results.degraded.failed_sources.length > 0 && (
            <p className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-[11px] font-medium text-amber-800">
              Could not search {results.degraded.failed_sources.join(', ')} — those results are missing.
            </p>
          )}

          {hasResults &&
            GROUPS.map(({ key, label }) => {
              const hits = results![key];
              if (hits.length === 0) return null;

              return (
                <div key={key} className="border-b border-slate-100 last:border-0">
                  <p className="px-4 pb-1 pt-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    {label}
                  </p>
                  <ul>
                    {hits.map((hit) => (
                      <li key={`${hit.type}-${hit.tenant_id ?? 'central'}-${hit.id}`}>
                        <button
                          type="button"
                          onClick={() => go(hit)}
                          className="flex w-full items-start justify-between gap-3 px-4 py-2 text-left transition hover:bg-slate-50"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold text-slate-800">
                              {hit.title}
                            </span>
                            {hit.subtitle && (
                              <span className="block truncate text-[11px] text-slate-500">{hit.subtitle}</span>
                            )}
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${TYPE_CHIP[hit.type]}`}
                            >
                              {hit.type}
                            </span>
                            {hit.tenant_name && (
                              <span className="text-[10px] text-slate-400">{hit.tenant_name}</span>
                            )}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
};

export default AdminGlobalSearch;
