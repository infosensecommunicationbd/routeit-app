/**
 * Prepare an image for upload so it survives the platform's request-size
 * ceiling. The API's nginx rejects request bodies over ~1 MB with a bare
 * 413 (which the browser surfaces as a network error) long before the
 * app's own limits (5 MB hero, etc.) get a say — and a phone photo is
 * routinely 2–8 MB. So before a settings image goes up, decode it, cap
 * its dimensions and re-encode it under a byte budget.
 *
 * Scope: settings IMAGES only (branding favicon/hero, profile logo, user
 * avatar). Documents — driver licences, proof of delivery, attachments —
 * must never be recompressed; those rely on the server limit being raised.
 *
 * Anything this helper can't handle (SVG, ICO, GIF, an undecodable file)
 * is returned untouched, and any failure falls back to the original file:
 * preparation must never make an upload worse than it was.
 */

export interface ImageDownscalePlan {
  width: number;
  height: number;
  scaled: boolean;
}

/** Scale (width, height) down so neither side exceeds maxDimension. */
export function planImageDownscale(width: number, height: number, maxDimension: number): ImageDownscalePlan {
  const longest = Math.max(width, height);
  if (!width || !height || longest <= maxDimension) {
    return { width, height, scaled: false };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
    scaled: true,
  };
}

const PREPARABLE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

/**
 * Whether a file should go through canvas preparation: only raster types
 * canvas can faithfully re-encode, and only when it actually exceeds the
 * byte budget. SVGs (vector), ICOs (canvas can't encode them) and GIFs
 * (may be animated) always pass through unchanged.
 */
export function fileNeedsPreparation(file: { size: number; type: string }, maxBytes: number): boolean {
  return file.size > maxBytes && PREPARABLE_TYPES.has(file.type);
}

export interface PrepareImageOptions {
  /** Longest allowed side, in pixels. */
  maxDimension: number;
  /** Byte budget for the prepared file. Defaults to 900 KB — safely under
   *  the ~1 MB server ceiling, multipart overhead included. */
  maxBytes?: number;
  /** 'jpeg' for photos (heroes, avatars), 'png' where fidelity matters,
   *  'auto' = png first, jpeg if png can't meet the budget. */
  format?: 'jpeg' | 'png' | 'auto';
}

const DEFAULT_MAX_BYTES = 900_000;

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall through to the <img> path (older Safari, odd encodings).
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image decode failed'));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function renamed(file: File, ext: string, type: string, blob: Blob): File {
  const base = file.name.replace(/\.[^.]+$/, '') || 'image';
  return new File([blob], `${base}.${ext}`, { type });
}

/**
 * Return a version of `file` that fits the byte budget, or the original
 * file when it already fits / can't be prepared. Never throws.
 */
export async function prepareImageForUpload(file: File, options: PrepareImageOptions): Promise<File> {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  if (!fileNeedsPreparation(file, maxBytes)) return file;

  try {
    const { source, width, height, close } = await decode(file);
    try {
      const plan = planImageDownscale(width, height, options.maxDimension);
      let w = plan.width;
      let h = plan.height;
      const formats: Array<{ type: string; ext: string }> =
        options.format === 'png'
          ? [{ type: 'image/png', ext: 'png' }]
          : options.format === 'jpeg'
            ? [{ type: 'image/jpeg', ext: 'jpg' }]
            : [
                { type: 'image/png', ext: 'png' },
                { type: 'image/jpeg', ext: 'jpg' },
              ];

      for (const fmt of formats) {
        let quality = 0.85;
        for (let attempt = 0; attempt < 4; attempt++) {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return file;
          if (fmt.type === 'image/jpeg') {
            // JPEG has no alpha: flatten onto white, not the default black.
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
          }
          ctx.drawImage(source, 0, 0, w, h);
          const blob = await canvasBlob(canvas, fmt.type, fmt.type === 'image/jpeg' ? quality : undefined);
          if (!blob) break;
          if (blob.size <= maxBytes) return renamed(file, fmt.ext, fmt.type, blob);
          // Too big still: shrink the frame, and (for jpeg) the quality.
          w = Math.max(1, Math.round(w * 0.8));
          h = Math.max(1, Math.round(h * 0.8));
          quality = Math.max(0.6, quality - 0.1);
          if (attempt === 3) {
            // Best effort: send the smallest version we produced if it at
            // least beats the original; otherwise keep the original.
            return blob.size < file.size ? renamed(file, fmt.ext, fmt.type, blob) : file;
          }
        }
      }
      return file;
    } finally {
      close?.();
    }
  } catch {
    return file;
  }
}

/**
 * Round 3, #52 — prepare a driver document / vehicle photo upload.
 *
 * Driver evidence uploads were the last raw path: a normal phone photo
 * (2–8 MB) hit the same ~1 MB server ceiling as everything else and
 * died as an opaque network error, and HEIC photos (the iPhone default)
 * were rejected by the API's format allow-list with a bare 422.
 *
 * - Vehicle photos are PHOTOS, not legal documents, so the
 *   "never recompress documents" rule above does not protect them:
 *   they go through prepareImageForUpload like every other photo.
 * - Real documents (licence, registration, insurance) are never
 *   recompressed — but instead of letting an oversize file die at the
 *   server, fail here with the actual reason and the actual size.
 * - HEIC/HEIF can neither be stored (the API allow-list excludes it,
 *   and stored HEIC would not render in browsers) nor reliably decoded
 *   by canvas — name the format and the remedy instead of a raw 422.
 *
 * Throws an Error with a user-facing message for the two hopeless
 * cases; otherwise resolves to the file to upload.
 */
export const MAX_UNPREPARED_UPLOAD_BYTES = 950_000;

export async function prepareDriverDocumentUpload(docType: string, file: File): Promise<File> {
  const name = file.name.toLowerCase();
  if (file.type === 'image/heic' || file.type === 'image/heif' || name.endsWith('.heic') || name.endsWith('.heif')) {
    throw new Error('That photo is in HEIC format, which cannot be accepted. Please export it as JPEG (or re-take it) and try again.');
  }
  if (docType.startsWith('vehicle_photo')) {
    return prepareImageForUpload(file, { maxDimension: 1600, format: 'jpeg' });
  }
  if (file.size > MAX_UNPREPARED_UPLOAD_BYTES) {
    throw new Error(
      `That file is ${(file.size / 1_000_000).toFixed(1)} MB — uploads are currently limited to about 1 MB, so the server would reject it. Please upload a smaller scan or photo.`,
    );
  }
  return file;
}
