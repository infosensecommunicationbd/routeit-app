import {
  PAYMENT_LABELS,
  DELIVERY_TYPE_LABEL_MAP,
  CURRENCY_WORDS,
  ONES,
  TENS,
} from './constants';
import { getMerchantTimezone } from '../../../../../utils/date';

/* ================================================================================
 * Formatting helpers
 * ================================================================================ */

/** "11-05-2026" — matches the date shape on the reference invoice. Rendered in
 *  the merchant's timezone so the printed date matches the merchant's clock
 *  rather than whatever browser prints it. */
export function formatInvoiceDate(value: Date | string | number = new Date()): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: getMerchantTimezone(),
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const day = get('day'), month = get('month'), year = get('year');
    if (day && month && year) return `${day}-${month}-${year}`;
  } catch {
    /* fall through to browser-local formatting below */
  }
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

function numberChunkToWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numberChunkToWords(n % 100) : '');
}

function integerToWords(num: number): string {
  if (num === 0) return 'zero';
  const parts: string[] = [];
  if (num >= 1_000_000_000) {
    parts.push(numberChunkToWords(Math.floor(num / 1_000_000_000)) + ' billion');
    num %= 1_000_000_000;
  }
  if (num >= 1_000_000) {
    parts.push(numberChunkToWords(Math.floor(num / 1_000_000)) + ' million');
    num %= 1_000_000;
  }
  if (num >= 1_000) {
    parts.push(numberChunkToWords(Math.floor(num / 1_000)) + ' thousand');
    num %= 1_000;
  }
  if (num > 0) parts.push(numberChunkToWords(num));
  return parts.join(' ');
}

/**
 * The sentence about payment. It only says the money is in when the invoice
 * is known to be paid: a cancelled order or an unpaid card order must never
 * print "received in full".
 */
export function invoicePaymentLine(paymentMethodLabel: string, paymentStatus?: 'paid' | 'due' | 'cancelled'): string {
  if (paymentStatus === 'cancelled') return 'This order was cancelled. No payment is due.';
  if (paymentStatus === 'paid') return 'Payment has been received in full. Thank you.';
  const isCash = paymentMethodLabel.toLowerCase().includes('cash');
  if (isCash) return 'Payment is due upon delivery. Please have the exact amount ready for the driver.';
  if (paymentStatus === 'due') return 'Payment is due.';
  return `Payment method: ${paymentMethodLabel}.`;
}

/** Build a default multi-paragraph Terms & Conditions block using the
 *  merchant's identity and payment method. Returned as an array so the
 *  renderer can drop blank lines between paragraphs. */
export function defaultInvoiceTerms(data: {
  merchantName: string;
  merchantEmail?: string | null;
  merchantPhone?: string | null;
  paymentMethodLabel: string;
  paymentStatus?: 'paid' | 'due' | 'cancelled';
}): string[] {
  const paymentLine = invoicePaymentLine(data.paymentMethodLabel, data.paymentStatus);
  const reachAt: string[] = [];
  if (data.merchantEmail) reachAt.push(data.merchantEmail);
  if (data.merchantPhone) reachAt.push(data.merchantPhone);
  const contact = reachAt.length ? ` reach us at ${reachAt.join(' or ')}.` : '.';
  const brand = data.merchantName || 'We';
  return [
    `${paymentLine} All sales are final. Goods delivered are non-refundable unless they arrive damaged or do not match the order description. In such cases, please contact us within 7 days of receipt to arrange an exchange or resolution.`,
    `${brand} reserves the right to modify shipping rates and delivery timelines due to carrier delays or circumstances beyond our control. For any billing inquiries,${contact}`,
  ];
}

/** Convert a numeric amount to a check-style words phrase. Capitalised, ends
 *  with "only". Examples:
 *    amountToWords(5, 'USD')    → "Five dollars only"
 *    amountToWords(5.5, 'USD')  → "Five dollars and fifty cents only"
 *    amountToWords(900, 'BDT')  → "Nine hundred takas only" */
export function amountToWords(amount: number, currency: string | null | undefined): string {
  const code = (currency || 'USD').toUpperCase();
  const unit = CURRENCY_WORDS[code];
  const major = Math.floor(Math.abs(amount));
  const minor = Math.round((Math.abs(amount) - major) * 100);
  const majorWord = integerToWords(major);
  const majorUnit = unit
    ? (major === 1 ? unit.major : unit.majorPlural)
    : code; // fallback to currency code itself
  let result = `${majorWord} ${majorUnit}`;
  if (minor > 0) {
    const minorWord = integerToWords(minor);
    const minorUnit = unit ? (minor === 1 ? unit.minor : unit.minorPlural) : 'cents';
    result += ` and ${minorWord} ${minorUnit}`;
  }
  result += ' only';
  return result.charAt(0).toUpperCase() + result.slice(1);
}

export function paymentMethodLabel(method: string | null | undefined): string {
  if (!method) return 'Other';
  return PAYMENT_LABELS[method] ?? method.charAt(0).toUpperCase() + method.slice(1);
}

export function deliveryTypeLabel(type: string | null | undefined): string {
  if (!type) return 'Standard delivery';
  return DELIVERY_TYPE_LABEL_MAP[type] ?? type.charAt(0).toUpperCase() + type.slice(1);
}
