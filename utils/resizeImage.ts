/**
 * Downscale + recompress an image File before upload.
 *
 * A full-resolution phone photo is easily 3–8 MB. The avatar/photo upload
 * endpoints accept up to 5 MB, but a reverse proxy in front of the API
 * (nginx's default `client_max_body_size` is ~1 MB) rejects the request before
 * it ever reaches the app — and that 413 carries no CORS headers, so the
 * browser surfaces it as a generic "Failed to fetch" network error rather than
 * a useful message. Shrinking the image client-side keeps the payload well
 * under any limit (and matches the "512×512 recommended" avatar guidance).
 *
 * Caps the longest side at `maxDim` (never upscales) and re-encodes as JPEG.
 * Returns the ORIGINAL file untouched when it's already small, isn't a raster
 * image we should touch (e.g. GIF/SVG), the re-encode wouldn't save space, or
 * anything in the canvas path fails — so a valid upload is never blocked by the
 * optimization itself.
 */
export async function resizeImageFile(
  file: File,
  opts: { maxDim?: number; quality?: number; skipBelowBytes?: number; preserveAlpha?: boolean } = {},
): Promise<File> {
  const { maxDim = 1024, quality = 0.85, skipBelowBytes = 256 * 1024, preserveAlpha = false } = opts;

  if (typeof document === 'undefined') return file;
  if (!file.type.startsWith('image/')) return file;
  // GIF (animation) and SVG (vector) would be degraded by a canvas re-encode.
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  if (file.size <= skipBelowBytes) return file;

  try {
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadImage(dataUrl);
    const { naturalWidth: width, naturalHeight: height } = img;
    if (!width || !height) return file;

    const scale = Math.min(1, maxDim / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Logos ask us to keep transparency (preserveAlpha), but a lossless PNG of
    // an opaque photo stays huge — the very thing that blows the upload limit.
    // So keep PNG only when the pixels are actually transparent; otherwise fall
    // through to JPEG, which shrinks opaque content dramatically.
    const asPng = preserveAlpha && canvasHasTransparency(ctx, targetW, targetH);
    const outType = asPng ? 'image/png' : 'image/jpeg';
    const blob = await canvasToBlob(canvas, outType, quality);
    // No gain (e.g. an already-tiny, highly-compressed source) → keep original.
    if (!blob || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    const ext = asPng ? 'png' : 'jpg';
    return new File([blob], `${baseName}.${ext}`, { type: outType, lastModified: Date.now() });
  } catch {
    return file;
  }
}

/** True if any pixel in the canvas is not fully opaque. Reading pixel data
 *  from a canvas drawn with a same-origin (data-URL) image is not tainted, so
 *  this is safe here; any failure is swallowed by the caller's try/catch. */
function canvasHasTransparency(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  const { data } = ctx.getImageData(0, 0, w, h);
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 255) return true;
  }
  return false;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}
