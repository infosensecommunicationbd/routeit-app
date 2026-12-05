import { useCallback, useRef } from 'react';
import type React from 'react';
import type { ScanFormat } from '../../../../services/scanning';

/** What a Routeit label's QR code starts with. */
const QR_PREFIX = 'RTIT|';

/**
 * A handheld scanner sends a whole code in a few milliseconds per character;
 * nobody types that fast. Anything slower than this per key was a person.
 */
const DEVICE_MS_PER_KEY = 35;

/**
 * Tells a scanner read from a typed code, for the scan log.
 *
 * A handheld scanner is a keyboard as far as the browser can see, so the only
 * honest signal is speed. A pasted code, a short one, or one typed at human
 * speed is recorded as typed, which is the weaker claim of the two.
 */
export function useScanFormat() {
  const firstKeyAt = useRef(0);
  const lastKeyAt = useRef(0);
  const keyCount = useRef(0);
  const pasted = useRef(false);

  const reset = useCallback(() => {
    firstKeyAt.current = 0;
    lastKeyAt.current = 0;
    keyCount.current = 0;
    pasted.current = false;
  }, []);

  const onKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key.length !== 1) return; // Enter, Shift, arrows…
    const now = performance.now();
    if (keyCount.current === 0) firstKeyAt.current = now;
    lastKeyAt.current = now;
    keyCount.current += 1;
  }, []);

  const onPaste = useCallback(() => {
    pasted.current = true;
  }, []);

  const formatOf = useCallback((code: string): ScanFormat => {
    if (code.toUpperCase().startsWith(QR_PREFIX)) return 'qr';
    if (pasted.current || keyCount.current < 4 || keyCount.current < code.length) return 'manual';
    const msPerKey = (lastKeyAt.current - firstKeyAt.current) / (keyCount.current - 1);
    return msPerKey <= DEVICE_MS_PER_KEY ? 'barcode' : 'manual';
  }, []);

  return { onKeyDown, onPaste, formatOf, reset };
}
