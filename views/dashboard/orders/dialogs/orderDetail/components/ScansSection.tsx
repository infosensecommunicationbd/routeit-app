import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchScanLog, type ScanRecord } from '../../../../../../services/scanning';
import { PLAN_FEATURE, hasPlanFeature } from '../../../../../../services/planFeatures';
import {
  SCAN_FORMAT_LABELS,
  SCAN_STAGES,
  SCAN_TONES,
  scanStageLabel,
  scanTime,
  scanTone,
} from '../../../../scanner/scan/scanDisplay';
import type { DummyOrder } from '../../../types';

/** The newest scans kept on the page; an order rarely has more than a handful. */
const SCAN_LIMIT = 50;

/**
 * Every time this order's parcel was scanned: at which stage, what the
 * answer was, who scanned and when.
 *
 * The Scan tab answers "does this parcel belong here"; this is the same
 * record read from the order's side, so somebody looking at an order can see
 * whether its parcel was checked out of the store and at the door without
 * searching the scan log.
 *
 * Not shown on a plan without scanning — the scan endpoints refuse those, and
 * an empty box about a feature the store does not have explains nothing.
 */
export const ScansSection: React.FC<{ order: DummyOrder }> = ({ order }) => {
  const canScan = hasPlanFeature(PLAN_FEATURE.scannerApp);
  const orderId = Number(order.id);
  const [scans, setScans] = useState<ScanRecord[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!canScan || !Number.isFinite(orderId)) return;
    let cancelled = false;
    setScans(null);
    setFailed(false);
    void fetchScanLog(SCAN_LIMIT, orderId)
      .then((rows) => { if (!cancelled) setScans(rows); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [canScan, orderId]);

  if (!canScan || !Number.isFinite(orderId)) return null;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
          </svg>
          <h4 className="text-[13px] font-semibold text-gray-900">Parcel scans</h4>
        </div>
        <Link to="/dashboard/print?tab=scan" className="text-[11px] font-semibold text-[#2548AB] hover:underline">
          Scan this parcel
        </Link>
      </div>

      {failed ? (
        <p className="rounded-xl bg-gray-50 px-3 py-3 text-[12px] text-gray-500">
          The scans for this order could not be loaded. Reload the page to try again.
        </p>
      ) : scans === null ? (
        <p className="rounded-xl bg-gray-50 px-3 py-3 text-[12px] text-gray-400">Loading scans…</p>
      ) : (
        <>
          {/* One glance: was the parcel checked at each stage, and when last. */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {SCAN_STAGES.map((stage) => {
              // Newest first, so the first match is the latest scan at this stage.
              const latest = scans.find((scan) => scan.stage === stage.key);
              const tone = latest ? SCAN_TONES[scanTone(latest)] : null;
              return (
                <div key={stage.key} className="rounded-xl bg-gray-50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">{stage.label}</p>
                  {latest && tone ? (
                    <>
                      <p className="mt-1 flex items-center gap-1.5 text-[12px] font-semibold text-gray-900">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} aria-hidden="true" />
                        {tone.label}
                      </p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-gray-500">{scanTime(latest.scanned_at)}</p>
                    </>
                  ) : (
                    <p className="mt-1 text-[12px] text-gray-400">Not scanned</p>
                  )}
                </div>
              );
            })}
          </div>

          {scans.length === 0 ? (
            <p className="mt-2 text-[12px] text-gray-500">
              This parcel has not been scanned yet. Print the order's label, stick it on the parcel, then scan it to
              record that it was checked.
            </p>
          ) : (
            <ul className="mt-2 max-h-[340px] divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-100">
              {scans.map((scan) => {
                const tone = SCAN_TONES[scanTone(scan)];
                return (
                  <li key={scan.id} className="flex items-start gap-3 px-3 py-2.5">
                    <span className={`mt-0.5 shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold ${tone.chip}`}>
                      {tone.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] text-gray-800" data-no-sentence-case="true">{scan.message || '-'}</p>
                      <p className="mt-0.5 text-[11px] text-gray-500">
                        <span>{scanStageLabel(scan.stage)}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{SCAN_FORMAT_LABELS[scan.format] ?? scan.format}</span>
                        {scan.scanned_by ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span data-no-sentence-case="true">{scan.scanned_by}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-[11px] tabular-nums text-gray-500">{scanTime(scan.scanned_at)}</span>
                  </li>
                );
              })}
            </ul>
          )}

          {scans.length >= SCAN_LIMIT && (
            <p className="mt-1.5 text-[11px] text-gray-400">Showing the newest {SCAN_LIMIT} scans of this order.</p>
          )}
        </>
      )}
    </div>
  );
};
