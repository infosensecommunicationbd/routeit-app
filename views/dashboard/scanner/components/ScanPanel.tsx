import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Volume2, VolumeX } from 'lucide-react';
import RequiredMark from '../../../../components/common/RequiredMark';
import {
  fetchScanLog,
  tryGetPosition,
  verifyScan,
  type ScanFormat,
  type ScanRecord,
  type ScanStage,
  type ScanVerification,
} from '../../../../services/scanning';
import { CameraScanner } from '../camera/CameraScanner';
import type { CameraRead } from '../camera/frameReader';
import type { PrintTab } from '../guide/printGuides';
import { SCAN_STAGES, scanTone } from '../scan/scanDisplay';
import { useScanFormat } from '../scan/scanInput';
import { isScanSoundOn, playScanTone, setScanSoundOn } from '../scan/scanSound';
import { ScanGuide } from '../scan/ScanGuide';
import { ScanResultCard } from '../scan/ScanResultCard';
import { RecentScans } from '../scan/RecentScans';

/**
 * The scanning surface.
 *
 * ## Why a text input and not a camera
 *
 * Warehouse scanners are overwhelmingly HID keyboard devices: they type the
 * barcode into whatever is focused and press Enter. So a focused input that
 * submits on Enter *is* the scanner integration, and it works with every
 * wedge reader, phone keyboard, and someone reading a number off a box.
 * The camera (camera/CameraScanner.tsx) is the second way in, for a phone or
 * a desk with no scanner: it reads the same codes and sends them through the
 * same check. It is opened on request, never by itself.
 *
 * The input therefore takes the caret back when it is lost to nothing in
 * particular — a picker holding a trolley cannot click back into a field
 * between parcels. It never takes it from another field (the header search),
 * never from somebody leaving with the Tab key, and not at all while the
 * camera is in use — on a phone, a selected field brings the keyboard up over
 * the picture.
 *
 * ## Location is optional, always
 *
 * A delivery scan is more useful with a position, so one is requested. If the
 * browser denies, stalls, or has no hardware, the scan goes through without
 * it. Refusing to verify a parcel because geolocation was blocked would stop
 * the warehouse for a courtesy.
 */

const RECENT_LIMIT = 25;

/** Typing targets the scan box must never pull the caret out of. */
function isTextEntry(element: Element | null): boolean {
  if (!element) return false;
  const tag = element.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (element as HTMLElement).isContentEditable;
}

export const ScanPanel: React.FC<{ onGoTo?: (tab: PrintTab) => void }> = ({ onGoTo }) => {
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<ScanStage>('pickup');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<ScanVerification | null>(null);
  const [recent, setRecent] = useState<ScanRecord[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [soundOn, setSoundOn] = useState(isScanSoundOn);
  const [cameraOpen, setCameraOpen] = useState(false);
  const cameraOpenRef = useRef(false);
  cameraOpenRef.current = cameraOpen;
  // The camera reads on a timer, outside React's render: it needs the truth
  // about "a scan is in flight" now, not as of the last render.
  const busyRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const leavingByKeyboard = useRef(false);
  const scanFormat = useScanFormat();

  // Keep the caret in the field. A wedge scanner types wherever focus is, so
  // losing it means the next parcel's barcode goes nowhere.
  const refocus = useCallback(() => {
    if (!cameraOpenRef.current) inputRef.current?.focus();
  }, []);
  useEffect(() => { refocus(); }, [refocus, stage]);

  const handleBlur = () => {
    if (leavingByKeyboard.current) {
      leavingByKeyboard.current = false;
      return;
    }
    window.setTimeout(() => {
      const active = document.activeElement;
      const lostToNothing = !active || active === document.body;
      const insidePanel = !!active && !!panelRef.current?.contains(active);
      // A click on empty space, or on one of this panel's own buttons, hands
      // the caret back. Anything else on the page keeps it.
      if (lostToNothing || (insidePanel && !isTextEntry(active))) refocus();
    }, 150);
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const scans = await fetchScanLog(RECENT_LIMIT);
        if (!cancelled) setRecent(scans);
      } catch {
        // An unreadable history must not block scanning.
      } finally {
        if (!cancelled) setRecentLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  /** Check one code, however it arrived: the box (typed or scanner) or the camera. */
  const runScan = async (scanned: string, format: ScanFormat, fromBox: boolean) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);

    try {
      // Only worth the permission prompt where the answer changes the verdict.
      const position = stage === 'delivery' ? await tryGetPosition() : null;

      const verification = await verifyScan(scanned, {
        stage,
        format,
        latitude: position?.coords.latitude ?? null,
        longitude: position?.coords.longitude ?? null,
        accuracy_m: position ? Math.round(position.coords.accuracy) : null,
      });

      setLast(verification);
      if (fromBox) {
        setCode('');
        scanFormat.reset();
      }
      playScanTone(scanTone(verification));
      // The scan itself is the newest row; no second request needed.
      setRecent((previous) => [verification.scan, ...previous.filter((s) => s.id !== verification.scan.id)].slice(0, RECENT_LIMIT));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check that code. Try again.');
      playScanTone('miss');
    } finally {
      busyRef.current = false;
      setBusy(false);
      refocus();
    }
  };

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    const trimmed = code.trim();
    if (!trimmed || busy) return;
    // Worked out before anything is awaited: the next parcel's keystrokes
    // would otherwise be timed as part of this one.
    void runScan(trimmed, scanFormat.formatOf(trimmed), true);
  };

  const handleCameraRead = (read: CameraRead) => {
    void runScan(read.text, read.kind === 'qr' ? 'qr' : 'barcode', false);
  };

  const toggleSound = () => {
    setSoundOn((was) => {
      setScanSoundOn(!was);
      return !was;
    });
  };

  const stageHint = SCAN_STAGES.find((s) => s.key === stage)?.hint ?? '';

  return (
    <div ref={panelRef} className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-3">
        <form onSubmit={submit} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <span id="scan-stage-label" className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Stage
            </span>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              title={soundOn ? 'Turn the scan sound off' : 'Turn the scan sound on'}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-gray-500 hover:bg-gray-50 hover:text-gray-700"
            >
              {soundOn
                ? <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                : <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />}
              {soundOn ? 'Sound on' : 'Sound off'}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="scan-stage-label">
            {SCAN_STAGES.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={stage === option.key}
                onClick={() => setStage(option.key)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  stage === option.key
                    ? 'bg-[#2548AB] text-white'
                    : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="mb-4 mt-1.5 text-[11px] text-gray-500">{stageHint}</p>

          <label htmlFor="scan-code" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Scan or type a code<RequiredMark />
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="scan-code"
              ref={inputRef}
              value={code}
              required
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              onChange={(e) => {
                setCode(e.target.value);
                if (e.target.value === '') scanFormat.reset();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Tab') leavingByKeyboard.current = true;
                scanFormat.onKeyDown(e);
              }}
              onPaste={scanFormat.onPaste}
              onBlur={handleBlur}
              placeholder="Scan a label, or type a tracking code or order number"
              className="min-w-0 flex-1 basis-56 rounded-lg border border-gray-200 px-3 py-2.5 font-mono text-[14px] text-gray-900 placeholder:font-sans placeholder:text-gray-400 focus:border-[#2548AB] focus:outline-none focus:ring-2 focus:ring-[#2548AB]/15"
            />
            <button
              type="submit"
              disabled={busy || !code.trim()}
              className="shrink-0 rounded-lg bg-[#2548AB] px-4 py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? 'Checking…' : 'Check'}
            </button>
            <button
              type="button"
              onClick={() => setCameraOpen((open) => !open)}
              aria-pressed={cameraOpen}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-[13px] font-semibold text-gray-700 transition-colors hover:bg-gray-50"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              {cameraOpen ? 'Stop camera' : 'Use camera'}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-gray-400">
            A handheld scanner types the code and presses Enter by itself. Keep this box selected and scan one parcel after another. No scanner? Use this device's camera.
          </p>

          {error && (
            <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700" role="alert">{error}</p>
          )}
        </form>

        {cameraOpen && (
          <CameraScanner
            onRead={handleCameraRead}
            busy={busy}
            isBusy={() => busyRef.current}
            lastTone={last ? scanTone(last) : null}
            lastMessage={last?.message ?? null}
            lastScanId={last?.scan.id ?? null}
            onClose={() => setCameraOpen(false)}
          />
        )}

        {last && (
          // Faded while the next code is being checked, so the answer to the
          // previous parcel is not read as the answer to this one.
          <div className={`transition-opacity ${busy ? 'opacity-40' : ''}`} aria-busy={busy}>
            <ScanResultCard verification={last} />
          </div>
        )}

        <ScanGuide onGoTo={onGoTo} />
      </div>

      <RecentScans scans={recent} isLoading={recentLoading} onOpenLog={onGoTo ? () => onGoTo('log') : undefined} />
    </div>
  );
};

export default ScanPanel;
