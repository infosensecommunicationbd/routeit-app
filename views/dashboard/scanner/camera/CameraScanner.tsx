import React, { useEffect, useState } from 'react';
import type { ScanTone } from '../scan/scanDisplay';
import type { CameraRead } from './frameReader';
import { useCameraScanner, type CameraStatus } from './useCameraScanner';

interface CameraScannerProps {
  /** Called once for each parcel shown to the camera. */
  onRead: (read: CameraRead) => void;
  /** A scan is being checked (for the status line). */
  busy: boolean;
  /** The same, asked at the moment a code is read. */
  isBusy: () => boolean;
  /** The answer to the latest scan, shown as a colour around the picture. */
  lastTone: ScanTone | null;
  /** The latest answer in words, shown across the bottom of the picture. */
  lastMessage: string | null;
  /** Changes with every scan, so the same answer twice still flashes. */
  lastScanId: number | null;
  onClose: () => void;
}

/** What went wrong, and what the person can do about it. */
const PROBLEMS: Record<Exclude<CameraStatus, 'starting' | 'on'>, string> = {
  blocked: 'The camera is blocked for this site. Allow it in your browser (the camera or lock icon next to the address), then try again.',
  'no-camera': 'No camera was found on this device. Use a handheld scanner, or type the code in the box above.',
  insecure: 'The camera only works on a secure page. Open the dashboard with an address that starts with https, then try again.',
  error: 'The camera could not be started. Close any other app or tab that is using it, then try again.',
};

const FLASH: Record<ScanTone, string> = {
  ok: 'ring-emerald-400',
  warn: 'ring-amber-400',
  miss: 'ring-rose-500',
};

/** The answer bar over the picture: dark enough to read white text on. */
const ANSWER_BAR: Record<ScanTone, string> = {
  ok: 'bg-emerald-700/90',
  warn: 'bg-amber-700/90',
  miss: 'bg-rose-700/90',
};

/**
 * The device's camera as a scanner: hold a label up and its QR code or
 * barcode is read and checked, one scan per parcel. Mounted while the camera
 * is in use; unmounting it switches the camera off.
 */
export const CameraScanner: React.FC<CameraScannerProps> = ({ onRead, busy, isBusy, lastTone, lastMessage, lastScanId, onClose }) => {
  const { videoRef, status, retry } = useCameraScanner({ onRead, isBusy });

  // A coloured edge for a moment after each answer, so somebody looking at
  // the parcel in the picture sees the result without looking away.
  const [flash, setFlash] = useState<ScanTone | null>(null);
  useEffect(() => {
    if (lastScanId === null || lastTone === null) return;
    setFlash(lastTone);
    const timer = window.setTimeout(() => setFlash(null), 900);
    return () => window.clearTimeout(timer);
  }, [lastScanId, lastTone]);

  const problem = status !== 'starting' && status !== 'on' ? PROBLEMS[status] : null;

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm" aria-label="Camera scanner">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[13px] font-bold text-gray-900">Camera</h3>
          <p className="text-[11px] text-gray-500" aria-live="polite">
            {status === 'starting' && 'Starting the camera…'}
            {status === 'on' && (busy ? 'Checking the code…' : 'Ready. Hold a label up to the camera.')}
            {problem && 'The camera is not running.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-gray-600 hover:bg-gray-50"
        >
          Stop camera
        </button>
      </div>

      {problem ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-[12px] leading-relaxed text-amber-900" role="alert">
          <p>{problem}</p>
          {status !== 'no-camera' && (
            <button
              type="button"
              onClick={() => { void retry(); }}
              className="mt-2 rounded-md bg-amber-900/10 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-900/15"
            >
              Try again
            </button>
          )}
        </div>
      ) : (
        <>
          <div
            className={`relative mx-auto aspect-video max-h-[340px] w-full overflow-hidden rounded-lg bg-slate-900 ring-4 transition-shadow ${
              flash ? FLASH[flash] : 'ring-transparent'
            }`}
          >
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
            {/* Where to hold the code. Reading works anywhere in the picture;
                the frame is there to get the label close and level. */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
              <div className="h-[62%] w-[70%] rounded-lg border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.3)]" />
            </div>
            {/* The latest answer stays on the picture, so on a phone it can be
                read without scrolling down to the full result. */}
            {lastTone && lastMessage && (
              <p
                className={`absolute inset-x-0 bottom-0 px-3 py-2 text-[12px] font-semibold leading-snug text-white ${ANSWER_BAR[lastTone]}`}
                data-no-sentence-case="true"
              >
                {lastMessage}
              </p>
            )}
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-gray-500">
            Hold the label so its QR code or its barcode fills the frame. Each parcel is scanned once: take it away
            before you show the next one.
          </p>
        </>
      )}
    </section>
  );
};

export default CameraScanner;
