import type { CSSProperties } from 'react';

/* ================================================================================
 * Constants — page size, paddings, colours (kept inline so the print copy matches
 * the in-app preview without depending on Tailwind).
 * ================================================================================ */

export const PAGE_WIDTH = '210mm';        // A4 portrait
export const PAGE_MIN_HEIGHT = '297mm';
export const PAGE_PADDING = '16mm 18mm';

export const COLOR_INK = '#111827';
export const COLOR_MUTED = '#6b7280';
export const COLOR_FAINT = '#9ca3af';
export const COLOR_RULE = '#1f2937';
export const COLOR_SOFT_RULE = '#d1d5db';
export const COLOR_TABLE_HEAD = '#f3f4f6';

export const COLOR_ACCENT = '#1f2937';

export const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Cash on delivery',
  card: 'Card',
  online: 'Online',
  other: 'Other',
  wallet: 'Wallet',
};

export const DELIVERY_TYPE_LABEL_MAP: Record<string, string> = {
  standard: 'Standard delivery',
  express: 'Express delivery',
  scheduled: 'Scheduled delivery',
  food: 'Food delivery',
  grocery: 'Grocery delivery',
  parcel: 'Parcel delivery',
  documents: 'Documents delivery',
};

/** Currency code → { major unit, minor unit, fractional name } for amount-in-words.
 *  The list covers the currencies merchants are most likely to configure; an
 *  unknown code falls back to using the code itself as the major unit. */
export const CURRENCY_WORDS: Record<string, { major: string; majorPlural: string; minor: string; minorPlural: string }> = {
  USD: { major: 'dollar', majorPlural: 'dollars', minor: 'cent', minorPlural: 'cents' },
  CAD: { major: 'dollar', majorPlural: 'dollars', minor: 'cent', minorPlural: 'cents' },
  AUD: { major: 'dollar', majorPlural: 'dollars', minor: 'cent', minorPlural: 'cents' },
  NZD: { major: 'dollar', majorPlural: 'dollars', minor: 'cent', minorPlural: 'cents' },
  EUR: { major: 'euro', majorPlural: 'euros', minor: 'cent', minorPlural: 'cents' },
  GBP: { major: 'pound', majorPlural: 'pounds', minor: 'pence', minorPlural: 'pence' },
  BDT: { major: 'taka', majorPlural: 'takas', minor: 'paisa', minorPlural: 'paisa' },
  INR: { major: 'rupee', majorPlural: 'rupees', minor: 'paisa', minorPlural: 'paisa' },
  PKR: { major: 'rupee', majorPlural: 'rupees', minor: 'paisa', minorPlural: 'paisa' },
};

export const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
export const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/* ================================================================================
 * Inline style map — keeps the React preview byte-identical to the print HTML.
 * ================================================================================ */

export const S = {
  page: {
    width: PAGE_WIDTH,
    minHeight: PAGE_MIN_HEIGHT,
    padding: PAGE_PADDING,
    background: '#ffffff',
    color: COLOR_INK,
    fontFamily: '"Helvetica Neue", Arial, sans-serif',
    display: 'flex',
    flexDirection: 'column',
    gap: '16pt',
  } as CSSProperties,
  headerRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: '24pt',
  } as CSSProperties,
  brandIdentity: { display: 'flex', flexDirection: 'column' as const, gap: '3pt', maxWidth: '60%' } as CSSProperties,
  brandName: { fontSize: '18pt', fontWeight: 900, color: COLOR_INK, lineHeight: 1.05, letterSpacing: '0.4pt' } as CSSProperties,
  brandTagline: { fontSize: '7.5pt', color: COLOR_MUTED, letterSpacing: '0.8pt', textTransform: 'uppercase' as const, marginTop: '2pt' } as CSSProperties,
  brandLine: { fontSize: '8.5pt', color: COLOR_MUTED, lineHeight: 1.5 } as CSSProperties,
  invoiceMeta: { display: 'flex', flexDirection: 'column' as const, alignItems: 'flex-end', gap: '8pt', minWidth: '190pt' } as CSSProperties,
  invoiceWord: { fontSize: '24pt', fontWeight: 900, letterSpacing: '1.5pt', color: COLOR_INK, lineHeight: 1 } as CSSProperties,
  metaTableRight: { display: 'flex', flexDirection: 'column' as const, gap: '2pt', minWidth: '190pt', width: '190pt' } as CSSProperties,
  metaBarcode: { display: 'flex', flexDirection: 'column' as const, alignItems: 'flex-end', gap: '1pt', marginTop: '2pt' } as CSSProperties,
  metaBarcodeText: { fontFamily: '"Courier New", monospace', fontSize: '7pt', letterSpacing: '1pt', color: COLOR_MUTED } as CSSProperties,
  headRule: { height: '0.5pt', background: COLOR_SOFT_RULE, marginTop: '-4pt' } as CSSProperties,
  twoCol: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24pt' } as CSSProperties,
  blockTitle: { fontSize: '7.5pt', fontWeight: 700, letterSpacing: '1pt', textTransform: 'uppercase' as const, color: COLOR_MUTED, marginBottom: '4pt' } as CSSProperties,
  blockBody: { fontSize: '9pt', color: COLOR_MUTED, lineHeight: 1.5, whiteSpace: 'pre-wrap' as const } as CSSProperties,
  partyName: { fontSize: '10pt', fontWeight: 700, color: COLOR_INK, marginBottom: '2pt' } as CSSProperties,
  metaRow: { display: 'flex', justifyContent: 'space-between', gap: '16pt', fontSize: '9pt', lineHeight: 1.6 } as CSSProperties,
  metaKey: { color: COLOR_MUTED, fontWeight: 400 } as CSSProperties,
  metaVal: { color: COLOR_INK, fontWeight: 700 } as CSSProperties,
  itemsTable: { width: '100%', borderCollapse: 'collapse' as const, fontSize: '9pt' } as CSSProperties,
  th: {
    color: COLOR_INK,
    textAlign: 'left' as const,
    padding: '7pt 6pt 6pt 6pt',
    fontSize: '7.5pt',
    fontWeight: 800,
    letterSpacing: '1pt',
    textTransform: 'uppercase' as const,
    borderBottom: `0.75pt solid ${COLOR_SOFT_RULE}`,
  } as CSSProperties,
  td: { padding: '7pt 6pt', borderBottom: `0.5pt solid ${COLOR_SOFT_RULE}`, verticalAlign: 'top' as const, fontSize: '9pt' } as CSSProperties,
  totalsStack: { display: 'flex', flexDirection: 'column' as const, gap: '0', marginTop: '4pt' } as CSSProperties,
  totalsTopRows: { display: 'flex', flexDirection: 'column' as const, gap: '3pt', alignSelf: 'flex-end', width: '230pt' } as CSSProperties,
  totalsLine: { display: 'flex', justifyContent: 'space-between', fontSize: '9pt', lineHeight: 1.55 } as CSSProperties,
  totalsKey: { color: COLOR_MUTED } as CSSProperties,
  totalsVal: { color: COLOR_INK, fontWeight: 500 } as CSSProperties,
  totalsRuleRow: { display: 'flex', justifyContent: 'flex-end', marginTop: '6pt' } as CSSProperties,
  totalsRule: { width: '230pt', borderTop: `0.75pt solid ${COLOR_INK}` } as CSSProperties,
  totalsGrandRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '6pt',
    gap: '24pt',
  } as CSSProperties,
  totalsWords: {
    fontSize: '8.5pt',
    color: COLOR_MUTED,
    fontStyle: 'italic' as const,
    lineHeight: 1.4,
    flex: 1,
  } as CSSProperties,
  totalsGrand: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    width: '230pt',
    fontSize: '13pt',
    fontWeight: 900,
    color: COLOR_INK,
    letterSpacing: '0.3pt',
  } as CSSProperties,
  noteBody: { fontSize: '9pt', color: COLOR_INK, lineHeight: 1.5 } as CSSProperties,
  termsBlock: { paddingTop: '6pt' } as CSSProperties,
  termsTitle: { fontSize: '9.5pt', fontWeight: 800, letterSpacing: '0.5pt', textTransform: 'uppercase' as const, color: COLOR_INK, marginBottom: '6pt' } as CSSProperties,
  termsPara: { fontSize: '8.5pt', color: COLOR_INK, lineHeight: 1.55, marginBottom: '6pt' } as CSSProperties,
  footerWrap: { marginTop: 'auto', paddingTop: '16pt' } as CSSProperties,
  footerRule: { height: '0.5pt', background: COLOR_SOFT_RULE, marginBottom: '10pt' } as CSSProperties,
  footerThanks: { fontSize: '9pt', fontWeight: 800, color: COLOR_INK, textAlign: 'center' as const, letterSpacing: '1pt', textTransform: 'uppercase' as const, marginBottom: '4pt' } as CSSProperties,
  footerDisclaimer: { fontSize: '8pt', color: COLOR_MUTED, textAlign: 'center' as const } as CSSProperties,
};
