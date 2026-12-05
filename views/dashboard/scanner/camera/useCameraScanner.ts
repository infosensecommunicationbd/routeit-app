import { useCallback, useEffect, useRef, useState } from 'react';
import { createFrameReader, type CameraRead, type FrameReader } from './frameReader';
import { createRepeatGuard } from './repeatGuard';

/**
 * Where the camera is.
 *
 *  - `starting`   asking for the camera and loading the reader;
 *  - `on`         reading frames;
 *  - `blocked`    the person, or the browser's settings, said no;
 *  - `no-camera`  the device has none (or none this page may use);
 *  - `insecure`   the page is not served over https, where cameras are off;
 *  - `error`      anything else (the camera is busy in another app, usually).
 */
export type CameraStatus = 'starting' | 'on' | 'blocked' | 'no-camera' | 'insecure' | 'error';

/** How often a frame is looked at. Quick enough to feel instant, slow enough
 *  to leave a phone's processor alone. */
const READ_EVERY_MS = 200;

interface UseCameraScannerOptions {
  /** Called once per parcel shown to the camera (see repeatGuard). */
  onRead: (read: CameraRead) => void;
  /**
   * Whether a scan is being checked right now. Asked at the moment of each
   * read rather than passed as a value: the camera runs on a timer, and a
   * value from the last render could be a moment out of date — long enough to
   * hand over a code that is then dropped.
   */
  isBusy: () => boolean;
}

/**
 * Runs the camera for as long as the component using it is mounted: opens the
 * rear camera, reads frames, and hands each parcel's code to `onRead` once.
 * The camera is released on unmount and whenever the tab is hidden — a light
 * left on in a background tab is the kind of thing people rightly distrust.
 */
export function useCameraScanner({ onRead, isBusy }: UseCameraScannerOptions) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<CameraStatus>('starting');

  const streamRef = useRef<MediaStream | null>(null);
  const readerRef = useRef<FrameReader | null>(null);
  const timerRef = useRef<number | null>(null);
  const readingRef = useRef(false);
  // Every start gets a number; a start that finds a newer one has been
  // overtaken (stopped, or restarted) and must not touch anything.
  const runRef = useRef(0);
  const guardRef = useRef(createRepeatGuard());

  // The latest values without restarting the camera when they change.
  const onReadRef = useRef(onRead);
  onReadRef.current = onRead;
  const isBusyRef = useRef(isBusy);
  isBusyRef.current = isBusy;

  const release = useCallback(() => {
    runRef.current += 1;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    readingRef.current = false;
  }, []);

  const start = useCallback(async () => {
    release();
    const run = runRef.current;
    guardRef.current.reset();

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus(window.isSecureContext ? 'no-camera' : 'insecure');
      return;
    }

    setStatus('starting');

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch (error) {
      if (run !== runRef.current) return;
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') setStatus('blocked');
      else if (name === 'NotFoundError' || name === 'OverconstrainedError') setStatus('no-camera');
      else setStatus('error');
      return;
    }

    // Permission can be granted after the panel was closed: let the camera go.
    if (run !== runRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    streamRef.current = stream;

    try {
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => {});
      }
      readerRef.current ??= await createFrameReader();
    } catch {
      if (run !== runRef.current) return;
      release();
      setStatus('error');
      return;
    }
    if (run !== runRef.current) return;

    setStatus('on');
    timerRef.current = window.setInterval(async () => {
      const video = videoRef.current;
      const reader = readerRef.current;
      if (readingRef.current || !video || !reader || video.readyState < 2) return;

      readingRef.current = true;
      try {
        const read = await reader.read(video);
        if (!read || run !== runRef.current) return;
        // Frames are still read while a scan is being checked, so the guard
        // knows the parcel never left; only the sending waits.
        if (isBusyRef.current()) {
          guardRef.current.seen(read.text, performance.now());
        } else if (guardRef.current.accept(read.text, performance.now())) {
          onReadRef.current(read);
        }
      } catch {
        // A frame that cannot be read is skipped; the next one is 200 ms away.
      } finally {
        readingRef.current = false;
      }
    }, READ_EVERY_MS);
  }, [release]);

  useEffect(() => {
    void start();

    const onVisibility = () => {
      if (document.hidden) release();
      else void start();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      release();
    };
  }, [start, release]);

  return { videoRef, status, retry: start };
}
