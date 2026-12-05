/**
 * Reading a label's QR code or barcode out of a camera frame.
 *
 * Two engines, one interface:
 *
 *  - the browser's own Barcode Detection API where it exists and knows both
 *    symbologies (Chrome and Edge on Android, macOS and ChromeOS) — it is
 *    fast and copes with glare and angle;
 *  - a bundled decoder everywhere else (iPhone and iPad, Firefox, Chrome on
 *    Windows), loaded only when the camera is first opened so nobody who
 *    never uses the camera pays for it.
 *
 * A label carries exactly two machine-readable codes — a QR code and a
 * Code 128 barcode — so those are the only two looked for. Fewer candidates
 * means fewer false reads off whatever else is in front of the camera.
 */

export type CameraReadKind = 'qr' | 'barcode';

export interface CameraRead {
  text: string;
  kind: CameraReadKind;
}

export interface FrameReader {
  engine: 'native' | 'library';
  /** The code in the current frame, or null when there is none to read. */
  read: (video: HTMLVideoElement) => Promise<CameraRead | null>;
}

interface NativeDetected {
  rawValue: string;
  format: string;
}
interface NativeDetector {
  detect: (source: CanvasImageSource) => Promise<NativeDetected[]>;
}
interface NativeDetectorCtor {
  new (options?: { formats?: string[] }): NativeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

const NATIVE_FORMATS = ['qr_code', 'code_128'];

/** Frames are shrunk to this width before decoding: plenty for a label held
 *  at arm's length, and a fraction of the work of a full camera frame. */
const LIBRARY_FRAME_WIDTH = 960;

async function nativeReader(): Promise<FrameReader | null> {
  const Ctor = (window as unknown as { BarcodeDetector?: NativeDetectorCtor }).BarcodeDetector;
  if (typeof Ctor !== 'function') return null;

  try {
    const supported = Ctor.getSupportedFormats ? await Ctor.getSupportedFormats() : NATIVE_FORMATS;
    // Both or neither: a detector that reads only one of the two codes would
    // make half of every label look unreadable.
    if (!NATIVE_FORMATS.every((format) => supported.includes(format))) return null;

    const detector = new Ctor({ formats: NATIVE_FORMATS });
    return {
      engine: 'native',
      async read(video) {
        const found = await detector.detect(video);
        const hit = found.find((code) => code.rawValue?.trim());
        return hit ? { text: hit.rawValue.trim(), kind: hit.format === 'qr_code' ? 'qr' : 'barcode' } : null;
      },
    };
  } catch {
    return null;
  }
}

async function libraryReader(): Promise<FrameReader> {
  const ZXing = await import('@zxing/library');

  const hints = new Map<unknown, unknown>();
  hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.QR_CODE, ZXing.BarcodeFormat.CODE_128]);
  // Worth the extra work: without it a barcode has to sit almost dead level.
  hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
  const reader = new ZXing.MultiFormatReader();
  reader.setHints(hints as Map<never, unknown>);

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });

  return {
    engine: 'library',
    async read(video) {
      const { videoWidth, videoHeight } = video;
      if (!context || !videoWidth || !videoHeight) return null;

      const scale = Math.min(1, LIBRARY_FRAME_WIDTH / videoWidth);
      const width = Math.round(videoWidth * scale);
      const height = Math.round(videoHeight * scale);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      context.drawImage(video, 0, 0, width, height);

      const { data } = context.getImageData(0, 0, width, height);
      const luminance = new Uint8ClampedArray(width * height);
      for (let i = 0, p = 0; i < luminance.length; i += 1, p += 4) {
        luminance[i] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
      }

      try {
        const bitmap = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.RGBLuminanceSource(luminance, width, height)));
        const result = reader.decodeWithState(bitmap);
        const text = result.getText().trim();
        if (!text) return null;
        return { text, kind: result.getBarcodeFormat() === ZXing.BarcodeFormat.QR_CODE ? 'qr' : 'barcode' };
      } catch {
        // No code in this frame — by far the usual case.
        return null;
      } finally {
        reader.reset();
      }
    },
  };
}

/** The best reader this browser has. */
export async function createFrameReader(): Promise<FrameReader> {
  return (await nativeReader()) ?? libraryReader();
}
