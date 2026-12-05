import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Search } from 'lucide-react';
import { fetchScanLog, type ScanRecord } from '../../../../services/scanning';
import {
  SCAN_FORMAT_LABELS,
  SCAN_TONES,
  scanStageLabel,
  scanTime,
  scanTone,
  type ScanTone,
} from '../scan/scanDisplay';

/** The newest scans the log loads. Older ones stay on record. */
const LOG_LIMIT = 500;

type ToneFilter = 'all' | ScanTone;

const FILTERS: ReadonlyArray<{ key: ToneFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'ok', label: SCAN_TONES.ok.label },
  { key: 'warn', label: SCAN_TONES.warn.label },
  { key: 'miss', label: SCAN_TONES.miss.label },
];

const HEAD_CELL = 'px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-gray-400';

/**
 * Every scan made on the account, newest first: what was read, what it
 * matched, at which stage, by whom and when. Loads itself, so it is the same
 * whether or not the Scan tab was opened first.
 */
export const ScanLog: React.FC = () => {
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ToneFilter>('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setScans(await fetchScanLog(LOG_LIMIT));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the scan log.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => {
    const tally: Record<ToneFilter, number> = { all: scans.length, ok: 0, warn: 0, miss: 0 };
    scans.forEach((scan) => { tally[scanTone(scan)] += 1; });
    return tally;
  }, [scans]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return scans.filter((scan) => {
      if (filter !== 'all' && scanTone(scan) !== filter) return false;
      if (!needle) return true;
      return [scan.code, scan.order_number, scan.label_number, scan.scanned_by, scan.message]
        .some((value) => (value ?? '').toLowerCase().includes(needle));
    });
  }, [scans, filter, query]);

  return (
    <div className="rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-50 px-4 py-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter scans by result">
          {FILTERS.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={filter === option.key}
              onClick={() => setFilter(option.key)}
              className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                filter === option.key ? 'bg-[#2548AB] text-white' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
              }`}
            >
              {option.label} <span className="tabular-nums opacity-70">{counts[option.key]}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search order, code or name"
              aria-label="Search the scan log"
              className="w-64 rounded-lg border border-gray-200 py-1.5 pl-8 pr-2.5 text-[12px] text-gray-900 placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15"
            />
          </div>
          <button
            type="button"
            onClick={() => { void load(); }}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <p className="border-b border-rose-100 bg-rose-50 px-4 py-2 text-[12px] font-medium text-rose-700" role="alert">{error}</p>
      )}

      {visible.length === 0 ? (
        <div className="px-4 py-12 text-center">
          <p className="text-[13px] font-medium text-gray-500">
            {isLoading ? 'Loading scans…' : scans.length === 0 ? 'No scans yet' : 'No scans match'}
          </p>
          {!isLoading && (
            <p className="mt-1 text-[12px] text-gray-400">
              {scans.length === 0
                ? 'Scan a parcel on the Scan tab and it is recorded here, whether it matched or not.'
                : 'Try another filter or a different search.'}
            </p>
          )}
        </div>
      ) : (
        <div className="max-h-[640px] overflow-auto">
          <table className="w-full min-w-[860px] border-collapse text-[12px]">
            <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
              <tr>
                <th className={HEAD_CELL}>Result</th>
                <th className={HEAD_CELL}>Order or label</th>
                <th className={HEAD_CELL}>What happened</th>
                <th className={HEAD_CELL}>Stage</th>
                <th className={HEAD_CELL}>Entered as</th>
                <th className={HEAD_CELL}>Scanned by</th>
                <th className={HEAD_CELL}>When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {visible.map((scan) => {
                const tone = SCAN_TONES[scanTone(scan)];
                return (
                  <tr key={scan.id} className="align-top hover:bg-gray-50/50">
                    <td className="px-4 py-3">
                      <span className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold ${tone.chip}`}>{tone.label}</span>
                    </td>
                    <td className="px-4 py-3" data-no-sentence-case="true">
                      {scan.order_id !== null && scan.order_number ? (
                        <Link to={`/dashboard/orders/${scan.order_id}`} className="font-mono font-bold text-[#2548AB] hover:underline">
                          {scan.order_number}
                        </Link>
                      ) : scan.label_number ? (
                        <span className="font-mono font-bold text-gray-900">{scan.label_number}</span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                      <p className="mt-0.5 max-w-[220px] truncate font-mono text-[10px] text-gray-400" title={scan.code}>{scan.code}</p>
                    </td>
                    <td className="max-w-[320px] px-4 py-3 text-gray-600" data-no-sentence-case="true">{scan.message || '-'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">{scanStageLabel(scan.stage)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">{SCAN_FORMAT_LABELS[scan.format] ?? scan.format}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600" data-no-sentence-case="true">{scan.scanned_by || '-'}</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-gray-600">{scanTime(scan.scanned_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {scans.length >= LOG_LIMIT && (
        <p className="border-t border-gray-50 px-4 py-2 text-[11px] text-gray-400">
          Showing the newest {LOG_LIMIT} scans.
        </p>
      )}
    </div>
  );
};

export default ScanLog;
