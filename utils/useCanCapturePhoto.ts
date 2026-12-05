import { useEffect, useState } from 'react';

const TOUCH_FIRST = '(pointer: coarse)';

const matches = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(TOUCH_FIRST).matches;

/**
 * Whether to offer a "take photo" button that opens the camera directly.
 * True on phones and tablets (a touch-first pointer), where an
 * `<input capture>` goes straight to the camera. Desktop browsers ignore
 * `capture` and would show the same file dialog as the upload button, so
 * they get the upload button only.
 */
export function useCanCapturePhoto(): boolean {
  const [canCapture, setCanCapture] = useState(matches);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(TOUCH_FIRST);
    const onChange = () => setCanCapture(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return canCapture;
}

export default useCanCapturePhoto;
