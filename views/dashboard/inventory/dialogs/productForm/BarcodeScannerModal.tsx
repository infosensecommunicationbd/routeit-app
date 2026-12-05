import React, { useCallback, useEffect, useRef, useState } from 'react';

/*
 * ── Minimal ambient typing for the native Barcode Detection API ──
 * `BarcodeDetector` isn't in TS's DOM lib yet. Chromium browsers
 * (desktop Chrome/Edge and — most relevant for a merchant scanning
 * stock — Android Chrome) expose it; Safari and Firefox don't. Every
 * use below is feature-detected and degrades to manual entry, so an
 * unsupported browser never breaks the form.
 */
interface DetectedBarcode {
  rawValue: string;
  format: string;
}
interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
}
declare global {
  interface Window {
    BarcodeDetector?: BarcodeDetectorCtor;
  }
}

// Retail + common linear/2D symbologies. Passed to the detector when the
// browser supports them; we intersect against getSupportedFormats() so a
// partial implementation doesn't throw on construct.
const WANTED_FORMATS = [
  'ean_13', 'ean_8', 'upc_a', 'upc_e',
  'code_128', 'code_39', 'code_93', 'codabar', 'itf',
  'qr_code', 'data_matrix',
];

const scannerSupported = (): boolean =>
  typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function';

async function buildDetector(): Promise<BarcodeDetectorInstance | null> {
  const Ctor = window.BarcodeDetector;
  if (!Ctor) return null;
  try {
    let formats = WANTED_FORMATS;
    if (Ctor.getSupportedFormats) {
      const supported = await Ctor.getSupportedFormats();
      const intersection = WANTED_FORMATS.filter(f => supported.includes(f));
      if (intersection.length) formats = intersection;
    }
    return new Ctor({ formats });
  } catch {
    // Some implementations reject an explicit formats list — fall back to
    // detecting every symbology the browser knows about.
    try {
      return new Ctor();
    } catch {
      return null;
    }
  }
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Fired once with the decoded string when a barcode is read. The
   *  caller writes it into the field and closes the modal. */
  onDetected: (code: string) => void;
}

/**
 * Camera + image barcode reader for the product form. Opens the device
 * camera (rear-facing where available) and polls frames through the
 * native Barcode Detection API; also accepts a still photo / uploaded
 * image for browsers or lighting where the live feed struggles. First
 * successful read fills the field and closes.
 */
export const BarcodeScannerModal: React.FC<Props> = ({ open, onClose, onDetected }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<BarcodeDetectorInstance | null>(null);
  const pollRef = useRef<number | null>(null);
  // Guards against overlapping detect() calls and against firing
  // onDetected twice for the same scan (the poll can resolve after we've
  // already matched).
  const busyRef = useRef(false);
  const doneRef = useRef(false);
  // Keep the latest onDetected in a ref instead of depending on it. The
  // parent passes a fresh (unmemoized) function each render, so depending
  // on it would restart the live camera on every unrelated form re-render
  // (e.g. when fetchUnits / categories / next-sku resolve). Assigning in
  // render body is the standard "latest ref" pattern.
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const [status, setStatus] = useState<'idle' | 'starting' | 'scanning' | 'unsupported' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = useCallback(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const handleMatch = useCallback((code: string) => {
    if (doneRef.current) return;
    doneRef.current = true;
    stopCamera();
    onDetectedRef.current(code.trim());
  }, [stopCamera]);

  // Lifecycle: start on open, tear down on close/unmount.
  useEffect(() => {
    if (!open) return;
    // Clear any stream/interval left over from a prior open before starting
    // a fresh one, so a ghost interval can never be orphaned by an overwrite.
    stopCamera();
    doneRef.current = false;
    busyRef.current = false;
    setErrorMsg(null);

    if (!scannerSupported()) {
      setStatus('unsupported');
      return;
    }

    let cancelled = false;
    setStatus('starting');

    (async () => {
      const detector = await buildDetector();
      // Bail if the effect was torn down (cancelled) OR a match already
      // arrived via the image-upload path (doneRef) while we were awaiting.
      if (cancelled || doneRef.current) return;
      if (!detector) { setStatus('unsupported'); return; }
      detectorRef.current = detector;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        // A late permission grant can resolve after the modal already
        // closed (cancelled) or after an image-upload match (doneRef) — drop
        // the stream instead of starting a poll nothing will ever stop.
        if (cancelled || doneRef.current) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        setStatus('scanning');

        pollRef.current = window.setInterval(async () => {
          if (busyRef.current || doneRef.current) return;
          const v = videoRef.current;
          const det = detectorRef.current;
          if (!v || !det || v.readyState < 2) return;
          busyRef.current = true;
          try {
            const codes = await det.detect(v);
            const hit = codes.find(c => c.rawValue?.trim());
            if (hit) handleMatch(hit.rawValue);
          } catch {
            // Transient decode failures are expected between good frames.
          } finally {
            busyRef.current = false;
          }
        }, 300);
      } catch {
        if (cancelled) return;
        // Camera blocked or absent — the image-upload path still works.
        setStatus('error');
        setErrorMsg('Camera unavailable. Allow camera access, or upload a photo of the barcode instead.');
      }
    })();

    return () => { cancelled = true; stopCamera(); };
  }, [open, handleMatch, stopCamera]);

  // ESC closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleImageFile = async (file: File) => {
    setErrorMsg(null);
    let detector = detectorRef.current;
    if (!detector) detector = await buildDetector();
    if (!detector) { setErrorMsg('This browser can’t scan barcodes. Type it in manually instead.'); return; }
    try {
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      bitmap.close?.();
      const hit = codes.find(c => c.rawValue?.trim());
      if (hit) { handleMatch(hit.rawValue); return; }
      setErrorMsg('No barcode found in that image. Try a sharper, closer photo.');
    } catch {
      setErrorMsg('Couldn’t read that image. Try another photo.');
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Scan a barcode"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Scan barcode</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
            aria-label="Close"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-4">
          {status === 'unsupported' ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-[12px] leading-relaxed text-amber-800">
              This browser doesn’t support camera scanning. Use Chrome or Edge (Android works well),
              type the barcode in by hand, or use a USB/Bluetooth scanner — those act as a keyboard,
              so just focus the field and scan.
            </div>
          ) : (
            <>
              {/* Camera viewport with a framing reticle. */}
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-900">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-[38%] w-[78%] rounded-lg border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                </div>
                {status === 'starting' && (
                  <div className="absolute inset-0 flex items-center justify-center text-[12px] text-white/80">
                    Starting camera…
                  </div>
                )}
              </div>

              <p className="mt-3 text-center text-[12px] text-slate-500">
                {status === 'scanning'
                  ? 'Hold the barcode inside the frame.'
                  : 'Point your camera at the product barcode.'}
              </p>
            </>
          )}

          {errorMsg && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) handleImageFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-white"
            >
              Upload image
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-[12px] text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
