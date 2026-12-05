import { formatCodAmount } from '../ShippingLabel';
import { barcodeToSvgString, escapeHtml } from '../shippingLabel/barcode';
import { openPrintWindow } from '../printing/openPrintWindow';
import type { InvoiceData } from './types';
import { amountToWords, defaultInvoiceTerms } from './formatters';
import {
  PAGE_WIDTH,
  PAGE_MIN_HEIGHT,
  PAGE_PADDING,
  COLOR_INK,
  COLOR_MUTED,
  COLOR_FAINT,
  COLOR_SOFT_RULE,
} from './constants';

/* ================================================================================
 * Printable HTML builder + window opener — mirrors the renderer above with inline
 * CSS so the print window has no external dependencies.
 * ================================================================================ */

function buildPrintableInvoiceHtml(data: InvoiceData): string {
  const tagline = (data.merchantTagline ?? '').trim();
  const note = (data.customerNote ?? '').trim();
  const totalInWords = amountToWords(data.total, data.currency);
  // Discounted orders arrive with total < subtotal + shipping; surface the gap
  // as an explicit Discount line (rounded to cents) so the printed invoice
  // foots: Subtotal + Shipping - Discount = Total.
  const discount = Math.max(0, Math.round((data.subtotal + data.shippingFee - data.total) * 100) / 100);
  const termsParas = defaultInvoiceTerms(data);
  const itemRows = data.items.length
    ? data.items.map((it) => `
        <tr>
          <td class="td">${it.quantity}</td>
          <td class="td td-strong">${escapeHtml(it.name)}</td>
          <td class="td td-right">${escapeHtml(formatCodAmount(it.unitPrice, data.currency))}</td>
          <td class="td td-right td-bold">${escapeHtml(formatCodAmount(it.quantity * it.unitPrice, data.currency))}</td>
        </tr>
      `).join('')
    : `<tr><td class="td td-center td-faint" colspan="4">No items on this order.</td></tr>`;

  const contactLine = [data.merchantPhone, data.merchantEmail].filter(Boolean).join(' | ');

  return `
    <section class="invoice">
      <div class="header-row">
        <div class="brand-identity">
          <div class="brand-name">${escapeHtml((data.merchantName || '-').toUpperCase())}</div>
          ${tagline ? `<div class="brand-tagline">${escapeHtml(tagline)}</div>` : ''}
          ${data.merchantAddress ? `<div class="brand-line">${escapeHtml(data.merchantAddress)}</div>` : ''}
          ${contactLine ? `<div class="brand-line">${escapeHtml(contactLine)}</div>` : ''}
          ${data.merchantWebsite ? `<div class="brand-line">${escapeHtml(data.merchantWebsite)}</div>` : ''}
        </div>
        <div class="invoice-meta">
          <h1 class="invoice-word">INVOICE</h1>
          <div class="meta-rows">
            <div class="meta-row"><span class="meta-key">Invoice #</span><span class="meta-val">${escapeHtml(data.invoiceNumber)}</span></div>
            ${data.orderNumber && data.orderNumber !== data.invoiceNumber ? `<div class="meta-row"><span class="meta-key">Order #</span><span class="meta-val">${escapeHtml(data.orderNumber)}</span></div>` : ''}
            <div class="meta-row"><span class="meta-key">Date</span><span class="meta-val">${escapeHtml(data.invoiceDate)}</span></div>
            <div class="meta-row"><span class="meta-key">Payment</span><span class="meta-val">${escapeHtml(data.paymentMethodLabel)}</span></div>
            ${data.deliveryTypeLabel ? `<div class="meta-row"><span class="meta-key">Delivery</span><span class="meta-val">${escapeHtml(data.deliveryTypeLabel)}</span></div>` : ''}
          </div>
          ${data.barcodeValue ? `
            <div class="meta-barcode">
              ${barcodeToSvgString(data.barcodeValue, 22, 150)}
              <span class="meta-barcode-text">${escapeHtml(data.barcodeValue)}</span>
            </div>
          ` : ''}
        </div>
      </div>

      <div class="head-rule"></div>

      <div class="two-col">
        <div>
          <div class="block-title">Bill to</div>
          <div class="party-name">${escapeHtml(data.billToName || '-')}</div>
          ${data.billToAddress ? `<div class="block-body">${escapeHtml(data.billToAddress)}</div>` : ''}
          ${data.billToEmail ? `<div class="block-body">${escapeHtml(data.billToEmail)}</div>` : ''}
          ${data.billToPhone ? `<div class="block-body">${escapeHtml(data.billToPhone)}</div>` : ''}
        </div>
        <div>
          <div class="block-title">Ship to</div>
          <div class="party-name">${escapeHtml(data.shipToName || data.billToName || '-')}</div>
          ${data.shipToAddress ? `<div class="block-body">${escapeHtml(data.shipToAddress)}</div>` : ''}
          ${data.shipToPhone ? `<div class="block-body">${escapeHtml(data.shipToPhone)}</div>` : ''}
        </div>
      </div>

      <table class="items">
        <thead>
          <tr>
            <th class="th th-qty">Qty</th>
            <th class="th">Description</th>
            <th class="th th-price th-right">Unit price</th>
            <th class="th th-price th-right">Amount</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>

      <div class="totals-stack">
        <div class="totals-top-rows">
          <div class="totals-line"><span class="td-muted">Subtotal</span><span>${escapeHtml(formatCodAmount(data.subtotal, data.currency))}</span></div>
          <div class="totals-line"><span class="td-muted">Shipping${data.shippingMethod ? ` (${escapeHtml(data.shippingMethod)})` : ''}</span><span>${escapeHtml(formatCodAmount(data.shippingFee, data.currency))}</span></div>
          ${discount > 0 ? `<div class="totals-line"><span class="td-muted">Discount</span><span>${escapeHtml(formatCodAmount(-discount, data.currency))}</span></div>` : ''}
        </div>
        <div class="totals-rule-row"><div class="totals-rule"></div></div>
        <div class="totals-grand-row">
          <div class="totals-words">In words: ${escapeHtml(totalInWords)}</div>
          <div class="totals-grand"><span>TOTAL</span><span>${escapeHtml(formatCodAmount(data.total, data.currency))}</span></div>
        </div>
      </div>

      ${note ? `
        <div>
          <div class="block-title">Notes</div>
          <div class="note-body">${escapeHtml(note)}</div>
        </div>
      ` : ''}

      <div class="terms-block">
        <div class="terms-title">Terms &amp; conditions</div>
        ${termsParas.map((p) => `<p class="terms-para">${escapeHtml(p)}</p>`).join('')}
      </div>

      <div class="footer-wrap">
        <div class="footer-rule"></div>
        <div class="footer-thanks">THANK YOU FOR YOUR BUSINESS.</div>
        <div class="footer-disclaimer">This is a software-generated invoice. Signature not required.</div>
      </div>
    </section>
  `;
}

const PRINT_STYLESHEET = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { background: #fff; color: ${COLOR_INK}; font-family: 'Helvetica Neue', Arial, sans-serif; }
  @page { size: A4; margin: 0; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }

  .invoice {
    width: ${PAGE_WIDTH};
    min-height: ${PAGE_MIN_HEIGHT};
    padding: ${PAGE_PADDING};
    display: flex;
    flex-direction: column;
    gap: 16pt;
    page-break-after: always;
  }
  .invoice:last-child { page-break-after: auto; }

  .header-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24pt;
  }
  .brand-identity { display: flex; flex-direction: column; gap: 3pt; max-width: 60%; }
  .brand-name { font-size: 18pt; font-weight: 900; line-height: 1.05; letter-spacing: 0.4pt; }
  .brand-tagline { font-size: 7.5pt; color: ${COLOR_MUTED}; letter-spacing: 0.8pt; text-transform: uppercase; margin-top: 2pt; }
  .brand-line { font-size: 8.5pt; color: ${COLOR_MUTED}; line-height: 1.5; }
  .invoice-meta {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8pt;
    min-width: 190pt;
  }
  .invoice-word { font-size: 24pt; font-weight: 900; letter-spacing: 1.5pt; color: ${COLOR_INK}; line-height: 1; }
  .meta-rows { display: flex; flex-direction: column; gap: 2pt; min-width: 190pt; width: 190pt; }
  .meta-barcode { display: flex; flex-direction: column; align-items: flex-end; gap: 1pt; margin-top: 2pt; }
  .meta-barcode-text { font-family: 'Courier New', monospace; font-size: 7pt; letter-spacing: 1pt; color: ${COLOR_MUTED}; }
  .head-rule { height: 0.5pt; background: ${COLOR_SOFT_RULE}; margin-top: -4pt; }

  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 24pt; }
  .block-title { font-size: 7.5pt; font-weight: 700; letter-spacing: 1pt; text-transform: uppercase; color: ${COLOR_MUTED}; margin-bottom: 4pt; }
  .party-name { font-size: 10pt; font-weight: 700; margin-bottom: 2pt; }
  .block-body { font-size: 9pt; color: ${COLOR_MUTED}; line-height: 1.5; white-space: pre-wrap; }
  .meta-row { display: flex; justify-content: space-between; gap: 16pt; font-size: 9pt; line-height: 1.6; }
  .meta-key { color: ${COLOR_MUTED}; }
  .meta-val { color: ${COLOR_INK}; font-weight: 700; }

  .items { width: 100%; border-collapse: collapse; font-size: 9pt; }
  .th {
    color: ${COLOR_INK};
    text-align: left;
    padding: 7pt 6pt 6pt 6pt;
    font-size: 7.5pt;
    font-weight: 800;
    letter-spacing: 1pt;
    text-transform: uppercase;
    border-bottom: 0.75pt solid ${COLOR_SOFT_RULE};
  }
  .th-qty { width: 46pt; }
  .th-price { width: 110pt; }
  .th-center, .td-center { text-align: center; }
  .th-right, .td-right { text-align: right; }
  .td { padding: 7pt 6pt; border-bottom: 0.5pt solid ${COLOR_SOFT_RULE}; vertical-align: top; font-size: 9pt; }
  .td-strong { font-weight: 500; }
  .td-bold { font-weight: 700; }
  .td-muted { color: ${COLOR_MUTED}; }
  .td-faint { color: ${COLOR_FAINT}; }

  .totals-stack { display: flex; flex-direction: column; gap: 0; margin-top: 4pt; }
  .totals-top-rows { display: flex; flex-direction: column; gap: 3pt; align-self: flex-end; width: 230pt; }
  .totals-line { display: flex; justify-content: space-between; font-size: 9pt; line-height: 1.55; }
  .totals-rule-row { display: flex; justify-content: flex-end; margin-top: 6pt; }
  .totals-rule { width: 230pt; border-top: 0.75pt solid ${COLOR_INK}; }
  .totals-grand-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 6pt;
    gap: 24pt;
  }
  .totals-words {
    flex: 1;
    font-size: 8.5pt;
    color: ${COLOR_MUTED};
    font-style: italic;
    line-height: 1.4;
  }
  .totals-grand {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    width: 230pt;
    font-size: 13pt;
    font-weight: 900;
    color: ${COLOR_INK};
    letter-spacing: 0.3pt;
  }

  .note-body { font-size: 9pt; color: ${COLOR_INK}; line-height: 1.5; }
  .terms-block { padding-top: 6pt; }
  .terms-title { font-size: 9.5pt; font-weight: 800; letter-spacing: 0.5pt; text-transform: uppercase; color: ${COLOR_INK}; margin-bottom: 6pt; }
  .terms-para { font-size: 8.5pt; color: ${COLOR_INK}; line-height: 1.55; margin-bottom: 6pt; }
  .terms-para:last-child { margin-bottom: 0; }

  .footer-wrap { margin-top: auto; padding-top: 16pt; }
  .footer-rule { height: 0.5pt; background: ${COLOR_SOFT_RULE}; margin-bottom: 10pt; }
  .footer-thanks { font-size: 9pt; font-weight: 800; color: ${COLOR_INK}; text-align: center; letter-spacing: 1pt; text-transform: uppercase; margin-bottom: 4pt; }
  .footer-disclaimer { font-size: 8pt; color: ${COLOR_MUTED}; text-align: center; }
`;

/** Open a print window with one or more invoices. The lifecycle (synchronous
 *  window.open tied to the user gesture, image-decode wait, print) lives in the
 *  shared `openPrintWindow` helper; here we just build the self-contained HTML. */
export async function printInvoices(invoices: InvoiceData[]): Promise<void> {
  if (!invoices.length) return;

  const html = invoices.map(buildPrintableInvoiceHtml).join('');
  await openPrintWindow(html, {
    title: 'Invoice',
    stylesheet: PRINT_STYLESHEET,
    width: 900,
    height: 1100,
  });
}
