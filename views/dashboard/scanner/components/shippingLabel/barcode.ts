import { encodeCode128B } from '../BarcodeUtils';
import { COLOR_INK } from './constants';

/* ================================================================================
 * Barcode → inline SVG string (works in both React and printed HTML)
 * ================================================================================ */

export function barcodeToSvgString(data: string, heightPx: number, widthPx: number): string {
  const bars = encodeCode128B(data);
  const rects = bars
    .map((bar, i) => (bar ? `<rect x="${i}" y="0" width="1" height="${heightPx}" fill="${COLOR_INK}"/>` : ''))
    .join('');
  return `<svg viewBox="0 0 ${bars.length} ${heightPx}" preserveAspectRatio="none" style="display:block;width:${widthPx}px;height:${heightPx}px;">${rects}</svg>`;
}

export function escapeHtml(value: string | undefined | null): string {
  if (!value) return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
