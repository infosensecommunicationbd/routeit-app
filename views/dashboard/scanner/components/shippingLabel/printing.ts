import QRCode from 'qrcode';
import { formatMoney } from '../../../../../utils/money';
import { openPrintWindow } from '../printing/openPrintWindow';
import { barcodeToSvgString, escapeHtml } from './barcode';
import { COLOR_INK } from './constants';
import { PRINT_STYLESHEET } from './styles';
import type { ShippingLabelData } from './types';

/* ================================================================================
 * Printable HTML builder — produces a self-contained HTML string (inline styles,
 * QR code as data URL, barcode as SVG). The caller passes this to printShippingLabels.
 * ================================================================================ */

async function buildPrintableLabelHTML(label: ShippingLabelData): Promise<string> {
  const qrDataUrl = await QRCode.toDataURL(label.qrPayload, {
    margin: 1,
    // 600 px raster gives crisp edges at ~150 dpi (1.4 in * 150 = 210 px minimum; 600 is safe).
    width: 600,
    errorCorrectionLevel: 'M',
    color: { dark: COLOR_INK, light: '#ffffff' },
  });
  const barcodeSvg = barcodeToSvgString(label.barcodeValue, 28, 180);

  // All inline CSS — the print window won't have Tailwind or any stylesheet.
  const tagline = (label.merchantTagline ?? '').trim();
  const trimmedNotes = (label.notes ?? '').trim();
  const isCod = typeof label.codAmount === 'number' && label.codAmount > 0;
  const hasAmount =
    (typeof label.totalAmount === 'number' && label.totalAmount > 0) ||
    (typeof label.codAmount === 'number' && label.codAmount > 0);
  const amountValue = typeof label.totalAmount === 'number' && label.totalAmount > 0
    ? label.totalAmount
    : (label.codAmount as number);
  return `
    <section class="label">
      <div class="label-header">
        <div>
          <h1>${escapeHtml(label.merchantName || '-')}</h1>
          ${tagline ? `<p class="tagline">${escapeHtml(tagline)}</p>` : ''}
        </div>
        <div class="header-right">
          ${label.priority === 'high' || label.priority === 'urgent' ? `<p><span class="priority-badge">${escapeHtml(label.priority)}</span></p>` : ''}
          <p class="delivery-type">${escapeHtml(label.deliveryType)}</p>
          <p class="label-number">${escapeHtml(label.labelNumber)}</p>
          ${label.printedAt ? `<p class="printed-at">${escapeHtml(label.printedAt)}</p>` : ''}
        </div>
      </div>

      <div class="qr-row">
        <img class="qr" src="${qrDataUrl}" alt="Tracking QR" />
        <div class="qr-meta">
          <p class="meta-label">ORDER</p>
          <p class="meta-value">${escapeHtml(label.orderNumber || '-')}</p>
          <p class="meta-label">TRACKING</p>
          <p class="meta-value-sm">${escapeHtml(label.trackingId)}</p>
          <p class="meta-label">CUSTOMER</p>
          <p class="meta-value-sm">${escapeHtml(label.customerName || '-')}</p>
          ${label.customerPhone ? `<p class="meta-value-sm">${escapeHtml(label.customerPhone)}</p>` : ''}
        </div>
      </div>

      <div class="dashed-rule"></div>

      <div class="from-to">
        ${label.isStorePickup ? `
        <div>
          <p class="section-label">COLLECT AT</p>
          <p class="address">${escapeHtml(label.pickupAddress || label.dropoffAddress || '-')}</p>
        </div>
        <div>
          <p class="section-label">FOR</p>
          ${label.customerName && label.customerName !== '-' ? `<p class="meta-value-sm">${escapeHtml(label.customerName)}</p>` : ''}
          ${label.scheduledAt ? `<p class="address">Scheduled: ${escapeHtml(label.scheduledAt)}</p>` : ''}
        </div>
        ` : `
        <div>
          <p class="section-label">FROM (PICKUP)</p>
          <p class="address">${escapeHtml(label.pickupAddress || '-')}</p>
        </div>
        <div>
          <p class="section-label">TO (DROPOFF)</p>
          ${label.destinationZone ? `<p class="dest-zone">${escapeHtml(label.destinationZone)}</p>` : ''}
          ${label.customerName && label.customerName !== '-' ? `<p class="meta-value-sm">${escapeHtml(label.customerName)}</p>` : ''}
          <p class="address">${escapeHtml(label.dropoffAddress || '-')}</p>
          ${label.scheduledAt ? `<p class="address">Scheduled: ${escapeHtml(label.scheduledAt)}</p>` : ''}
        </div>
        `}
      </div>

      ${Array.isArray(label.tags) && label.tags.length > 0 ? `
        <div class="tag-row">
          ${label.tags.map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('')}
        </div>
      ` : ''}

      <div class="customer-box">
        <div>
          <p class="meta-label">ITEMS</p>
          <p class="meta-value-sm">${label.itemCount > 0 ? label.itemCount : '-'}</p>
        </div>
        ${label.weight ? `
        <div>
          <p class="meta-label">WEIGHT</p>
          <p class="meta-value-sm">${escapeHtml(label.weight)}</p>
        </div>` : ''}
        <div>
          <p class="meta-label">${isCod ? 'COD' : 'TOTAL'}</p>
          <p class="meta-value-sm">${escapeHtml(hasAmount ? formatMoney(amountValue, label.currency) : '-')}</p>
        </div>
      </div>

      ${trimmedNotes ? `
        <div class="notes-box">
          <p class="meta-label">NOTES</p>
          <p class="notes-text">${escapeHtml(trimmedNotes)}</p>
        </div>
      ` : ''}

      <div class="barcode-box">
        ${barcodeSvg}
        <p class="barcode-text">${escapeHtml(label.barcodeValue)}</p>
        ${label.merchantName ? `<p class="merchant-footer">${escapeHtml(label.merchantName.toUpperCase())}</p>` : ''}
      </div>
    </section>
  `;
}

/**
 * Open a print window with one or more labels. The HTML is fully self-contained:
 * inline styles, PNG data-URL QR codes, SVG barcodes. Nothing depends on the
 * host page's stylesheets or canvas state. The window lifecycle (synchronous open
 * tied to the user gesture, image-decode wait, print) lives in `openPrintWindow`.
 */
export async function printShippingLabels(labels: ShippingLabelData[]): Promise<void> {
  if (!labels.length) return;

  // Build every label's HTML first — a failing QR/barcode encode must not leave a
  // blank print window behind. openPrintWindow only opens once the HTML is ready.
  const labelHtml = (await Promise.all(labels.map(buildPrintableLabelHTML))).join('');

  await openPrintWindow(labelHtml, {
    title: 'Shipping labels',
    stylesheet: PRINT_STYLESHEET,
    width: 800,
    height: 900,
  });
}
