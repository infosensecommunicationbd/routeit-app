import React from 'react';
import type { ScanRecord } from '../../../../services/scanning';
import { SCAN_TONES, scanStageLabel, scanSubject, scanTime, scanTone } from './scanDisplay';

interface RecentScansProps {
  scans: ScanRecord[];
  /** The first read of the list has not come back yet. */
  isLoading?: boolean;
  /** Opens the full Scan log. */
  onOpenLog?: () => void;
}

/** The latest scans on the account, newest first, beside the scan box. */
export const RecentScans: React.FC<RecentScansProps> = ({ scans, isLoading = false, onOpenLog }) => (
  <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
    <div className="flex items-center justify-between gap-2 border-b border-gray-50 px-4 py-3">
      <h3 className="text-[13px] font-bold text-gray-900">Recent scans</h3>
      {onOpenLog && scans.length > 0 && (
        <button type="button" onClick={onOpenLog} className="text-[11px] font-semibold text-[#2548AB] hover:underline">
          Open scan log
        </button>
      )}
    </div>
    {scans.length === 0 ? (
      <p className="px-4 py-8 text-center text-[12px] text-gray-400">
        {isLoading ? 'Loading recent scans…' : 'Nothing scanned yet. Your scans appear here as you go.'}
      </p>
    ) : (
      <ul className="max-h-[420px] divide-y divide-gray-50 overflow-y-auto">
        {scans.map((scan) => {
          const tone = SCAN_TONES[scanTone(scan)];
          return (
            <li key={scan.id} className="flex items-center gap-2.5 px-4 py-2.5" title={scan.message ?? undefined}>
              <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-[12px] font-semibold text-gray-800" data-no-sentence-case="true">
                  {scanSubject(scan)}
                </p>
                <p className="truncate text-[10px] text-gray-400">
                  {tone.label} · {scanStageLabel(scan.stage)}
                </p>
              </div>
              <span className="shrink-0 text-[10px] tabular-nums text-gray-400">{scanTime(scan.scanned_at)}</span>
            </li>
          );
        })}
      </ul>
    )}
  </div>
);

export default RecentScans;
