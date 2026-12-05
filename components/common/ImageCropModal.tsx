import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface ImageCropModalProps {
  show: boolean;
  imageSrc: string | null;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
  /** Crop mask shape. Circle for people photos, square for logos/brand marks. */
  shape?: 'circle' | 'square';
  title?: string;
  subtitle?: string;
  /** JPEG (white backdrop) for photos, PNG (keeps transparency) for logos. */
  outputMime?: 'image/jpeg' | 'image/png';
  outputSize?: number;
  /** Minimum-zoom fit. `cover` (default) never lets the image leave a gap in
   *  the crop window — right for faces. `contain` starts with the whole image
   *  visible inside the window (padded), so wide wordmark logos aren't
   *  force-cropped; zooming in still allows a tighter crop. */
  fit?: 'cover' | 'contain';
}

/**
 * Square viewport the user pans/zooms inside, and the size of the crop
 * window centered in it. The output is rendered to a separate canvas at
 * `outputSize` for high-DPI clarity regardless of what we show on screen.
 */
const VIEWPORT = 320;
const CROP_SIZE = 256;
const CROP_INSET = (VIEWPORT - CROP_SIZE) / 2;
const MAX_ZOOM_FACTOR = 4;
const WHEEL_STEP = 1.06;

/** Convert a canvas dataURL into a File so it can ride the same multipart
 *  upload path a plain <input type="file"> pick would use. */
export function dataUrlToFile(dataUrl: string, filename: string): File {
  const [meta, data] = dataUrl.split(',');
  const mime = meta.match(/data:(.*?);/)?.[1] || 'image/jpeg';
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], filename, { type: mime });
}

/**
 * Shared image crop dialog used by every profile-photo / logo upload in the
 * app (merchant profile, business settings logo, customer profile, driver
 * profile, add/edit customer and driver dialogs). Loads the picked image,
 * lets the user pan (drag) and zoom (slider, buttons, wheel, or pinch)
 * inside a masked crop window, then renders the visible crop to a square
 * dataURL on Apply.
 *
 * Zoom is anchored to the crop-window center: when the scale changes, the
 * pan offset is multiplied by the same ratio so the pixel under the center
 * of the mask stays under the center — zooming never drifts the framing.
 * Pan is clamped so the image always covers the crop window.
 */
export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  show,
  imageSrc,
  onCancel,
  onConfirm,
  shape = 'circle',
  title = 'Crop your photo',
  subtitle = 'Drag to reposition. Zoom with the slider, scroll wheel, or pinch.',
  outputMime = 'image/jpeg',
  outputSize = 512,
  fit = 'cover',
}) => {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [minScale, setMinScale] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);
  /** Active pointers for pinch-zoom; maps pointerId → last position. */
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ startDist: number; startScale: number } | null>(null);

  const maxScale = minScale * MAX_ZOOM_FACTOR;

  /** Clamp the pan so the image can't drift past the crop window. In cover
   *  mode the image always overfills the window; in contain mode, a
   *  dimension smaller than the window gets a zero limit and stays
   *  centered. */
  const clampOffset = useCallback((next: { x: number; y: number }, atScale: number, sz: { w: number; h: number }) => {
    const halfW = (sz.w * atScale) / 2;
    const halfH = (sz.h * atScale) / 2;
    const limitX = Math.max(0, halfW - CROP_SIZE / 2);
    const limitY = Math.max(0, halfH - CROP_SIZE / 2);
    return {
      x: Math.min(limitX, Math.max(-limitX, next.x)),
      y: Math.min(limitY, Math.max(-limitY, next.y)),
    };
  }, []);

  const scaleRef = useRef(scale);
  useEffect(() => { scaleRef.current = scale; });

  /** Zoom anchored to the crop center: scaling the offset by the same ratio
   *  keeps the image point under the mask center fixed while zooming.
   *  The current scale is read from a ref (kept in sync synchronously) so
   *  rapid wheel/pinch events compose correctly, and both state updates stay
   *  pure — no nested setState inside an updater, which StrictMode's
   *  double-invoke would apply twice. */
  const zoomTo = useCallback((next: number) => {
    if (!naturalSize) return;
    const clamped = Math.min(maxScale, Math.max(minScale, next));
    const prev = scaleRef.current;
    if (prev === clamped) return;
    const ratio = clamped / prev;
    scaleRef.current = clamped;
    setScale(clamped);
    setOffset((o) => clampOffset({ x: o.x * ratio, y: o.y * ratio }, clamped, naturalSize));
  }, [naturalSize, minScale, maxScale, clampOffset]);

  const zoomToRef = useRef(zoomTo);
  useEffect(() => { zoomToRef.current = zoomTo; });

  /* Load the picked image whenever the dialog opens. Reset zoom + pan so
   * each new file starts from a clean fit. */
  useEffect(() => {
    if (!show || !imageSrc) {
      setImgEl(null);
      setNaturalSize(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      // Cover: smaller dimension matches the crop size (no gaps).
      // Contain: larger dimension matches, so the whole image fits inside.
      const fitScale = fit === 'contain' ? CROP_SIZE / Math.max(w, h) : CROP_SIZE / Math.min(w, h);
      setImgEl(img);
      setNaturalSize({ w, h });
      setMinScale(fitScale);
      scaleRef.current = fitScale;
      setScale(fitScale);
      setOffset({ x: 0, y: 0 });
    };
    img.onerror = () => {
      setImgEl(null);
      setNaturalSize(null);
    };
    img.src = imageSrc;
  }, [show, imageSrc, fit]);

  /* Wheel zoom needs a native non-passive listener: React's onWheel is
   * registered passively, so preventDefault there can't stop the page from
   * scrolling under the dialog. */
  useEffect(() => {
    const el = viewportRef.current;
    if (!show || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = e.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP;
      zoomToRef.current(scaleRef.current * step);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [show, imgEl]);

  /* Esc closes without applying — matches every other dialog in the app. */
  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, onCancel]);

  /* Pointer-driven pan + two-finger pinch zoom. Capturing the pointer means
   * we keep getting move events even if the finger/cursor leaves the
   * viewport mid-gesture. */
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      // Second finger down → switch from pan to pinch.
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = { startDist: Math.hypot(a.x - b.x, a.y - b.y), startScale: scaleRef.current };
      dragRef.current = null;
      setIsDragging(false);
    } else {
      dragRef.current = { startX: e.clientX, startY: e.clientY, baseX: offset.x, baseY: offset.y };
      setIsDragging(true);
    }
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || !pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchRef.current && pointersRef.current.size >= 2) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchRef.current.startDist > 0) {
        zoomTo(pinchRef.current.startScale * (dist / pinchRef.current.startDist));
      }
      return;
    }
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset({ x: dragRef.current.baseX + dx, y: dragRef.current.baseY + dy }, scale, naturalSize));
  };
  const endPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    dragRef.current = null;
    setIsDragging(false);
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  /** Render the visible crop to a square canvas and emit a dataURL. Uses the
   *  same math the on-screen viewport uses so what the user sees is exactly
   *  what gets saved. */
  const handleApply = () => {
    if (!imgEl || !naturalSize) return;
    const canvas = document.createElement('canvas');
    canvas.width = outputSize;
    canvas.height = outputSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (outputMime === 'image/jpeg') {
      // JPEG has no alpha — fill an opaque white backdrop first so any
      // transparent source pixels don't render as black.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outputSize, outputSize);
    }

    // Draw the whole image positioned relative to the crop window, scaled to
    // output resolution. Avoids an out-of-bounds source rect in contain mode
    // (image smaller than the window), where source-clipping behavior varies
    // across browsers; the canvas clips the destination for us.
    const ratio = outputSize / CROP_SIZE;
    const imgLeft = VIEWPORT / 2 - (naturalSize.w * scale) / 2 + offset.x;
    const imgTop = VIEWPORT / 2 - (naturalSize.h * scale) / 2 + offset.y;
    ctx.drawImage(
      imgEl,
      (imgLeft - CROP_INSET) * ratio,
      (imgTop - CROP_INSET) * ratio,
      naturalSize.w * scale * ratio,
      naturalSize.h * scale * ratio,
    );

    onConfirm(canvas.toDataURL(outputMime, 0.92));
  };

  if (!show) return null;

  // Image transform for the live preview: centered + offset, no clipping —
  // the mask is applied by the overlay below. `maxWidth: 'none'` opts out of
  // Tailwind preflight's `img { max-width: 100% }`, which otherwise caps the
  // rendered width at the viewport once zoomed past it while the inline
  // height keeps growing — squashing the preview's aspect ratio.
  const imgStyle: React.CSSProperties = naturalSize
    ? {
        position: 'absolute',
        left: VIEWPORT / 2 - (naturalSize.w * scale) / 2 + offset.x,
        top: VIEWPORT / 2 - (naturalSize.h * scale) / 2 + offset.y,
        width: naturalSize.w * scale,
        height: naturalSize.h * scale,
        maxWidth: 'none',
        maxHeight: 'none',
        userSelect: 'none',
        pointerEvents: 'none',
      }
    : {};

  const maskRadiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-xl';
  const zoomPercent = minScale > 0 ? Math.round((scale / minScale) * 100) : 100;
  const atDefault = Math.abs(scale - minScale) < 0.0001 && offset.x === 0 && offset.y === 0;

  const zoomBtnCls = 'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-40';

  // Portal to <body> so the fixed-position overlay is never trapped by an
  // ancestor that establishes a containing block for `position: fixed` — any
  // `transform`, `filter`, or `backdrop-filter` on a parent (e.g. the customer
  // profile header's backdrop-blur card) would otherwise size `inset-0` to
  // that small box instead of the viewport, clipping the cropper.
  // z-[2300] keeps the crop dialog above modal layers that host an avatar
  // picker — the Add customer modal (z-[2100]) + its toast (z-[2200]). At the
  // old z-[70] the dialog opened *behind* that modal, so the crop never
  // confirmed and the picked photo silently never appeared.
  return createPortal(
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-black/50 px-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between px-5 pb-3 pt-5">
          <div>
            <h3 className="text-[13px] font-semibold text-gray-900">{title}</h3>
            <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex justify-center px-5">
          <div
            ref={viewportRef}
            className="relative overflow-hidden rounded-xl bg-slate-900 select-none"
            style={{ width: VIEWPORT, height: VIEWPORT, maxWidth: '100%', touchAction: 'none', cursor: isDragging ? 'grabbing' : 'grab' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
          >
            {imgEl && naturalSize ? (
              <img src={imgEl.src} alt="" style={imgStyle} draggable={false} />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <svg className="h-6 w-6 animate-spin text-white/60" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
              </div>
            )}
            {/* Mask via box-shadow ring — the crop window stays clear,
             *  everything outside is dimmed so the crop area pops. */}
            <div
              className={`pointer-events-none absolute ${maskRadiusClass}`}
              style={{
                left: CROP_INSET,
                top: CROP_INSET,
                width: CROP_SIZE,
                height: CROP_SIZE,
                boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.6)',
                border: '2px solid rgba(255,255,255,0.9)',
              }}
            >
              {/* Rule-of-thirds guides, only while dragging — they help line
               *  up the framing without cluttering the resting state. */}
              {isDragging && (
                <div className="absolute inset-0 overflow-hidden" style={{ borderRadius: 'inherit' }}>
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/30" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/30" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/30" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/30" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Zoom controls: − / slider / + with a live readout, plus Reset. */}
        <div className="px-5 pt-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => zoomTo(scale / WHEEL_STEP ** 2)}
              disabled={!naturalSize || scale <= minScale}
              aria-label="Zoom out"
              className={zoomBtnCls}
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
              </svg>
            </button>
            <input
              type="range"
              min={minScale}
              max={maxScale}
              step={(maxScale - minScale) / 100 || 0.01}
              value={scale}
              onChange={(e) => zoomTo(parseFloat(e.target.value))}
              disabled={!naturalSize}
              className="flex-1 accent-[#2548AB]"
              aria-label="Zoom"
            />
            <button
              type="button"
              onClick={() => zoomTo(scale * WHEEL_STEP ** 2)}
              disabled={!naturalSize || scale >= maxScale}
              aria-label="Zoom in"
              className={zoomBtnCls}
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
              </svg>
            </button>
            <span className="w-11 shrink-0 text-right text-[11px] font-semibold tabular-nums text-gray-500">{zoomPercent}%</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 pb-5 pt-4">
          <button
            type="button"
            onClick={() => {
              if (!naturalSize) return;
              scaleRef.current = minScale;
              setScale(minScale);
              setOffset({ x: 0, y: 0 });
            }}
            disabled={!naturalSize || atDefault}
            className="rounded-xl px-3 py-2 text-[12px] font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Reset
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl px-4 py-2 text-[12px] font-medium text-gray-700 transition-colors hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={!imgEl}
              className="rounded-xl bg-[#2548AB] px-5 py-2 text-[12px] font-medium text-white transition-colors hover:bg-[#1a3278] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default ImageCropModal;
