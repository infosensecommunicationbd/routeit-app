import type { CSSProperties } from 'react';
import {
  COLOR_BOX,
  COLOR_DASHED,
  COLOR_INK,
  COLOR_MUTED,
  COLOR_RULE,
  LABEL_HEIGHT,
  LABEL_PADDING,
  LABEL_WIDTH,
  QR_PRINT_SIZE,
} from './constants';

/* ================================================================================
 * Screen-only styles for the preview. Uses JS object inline styles so the preview
 * matches print without requiring Tailwind.
 * ================================================================================ */

export function getLabelStyles(): Record<string, CSSProperties> {
  return {
    label: {
      width: LABEL_WIDTH,
      minHeight: LABEL_HEIGHT,
      padding: LABEL_PADDING,
      border: `1px solid ${COLOR_INK}`,
      background: '#ffffff',
      color: COLOR_INK,
      fontFamily: '"Helvetica Neue", Arial, sans-serif',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.1in',
    },
    header: {
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      borderBottom: `2px solid ${COLOR_RULE}`,
      paddingBottom: '0.08in',
    },
    brand: { fontSize: '16pt', fontWeight: 900, letterSpacing: '-0.2pt', lineHeight: 1 },
    tagline: { fontSize: '7pt', color: COLOR_MUTED, letterSpacing: '0.5pt', textTransform: 'uppercase', marginTop: '2pt' },
    deliveryType: { fontSize: '9pt', fontWeight: 800 },
    priorityBadge: {
      display: 'inline-block',
      fontSize: '6.5pt',
      fontWeight: 800,
      letterSpacing: '0.6pt',
      textTransform: 'uppercase',
      color: '#ffffff',
      background: COLOR_INK,
      borderRadius: '2pt',
      padding: '1pt 4pt',
      marginBottom: '1pt',
    },
    labelNumber: { fontSize: '7pt', color: COLOR_MUTED, marginTop: '1pt', fontFamily: '"Courier New", monospace' },
    printedAt: { fontSize: '6.5pt', color: COLOR_MUTED, marginTop: '1pt', fontFamily: '"Courier New", monospace' },
    qrRow: { display: 'flex', gap: '0.12in', alignItems: 'flex-start', marginTop: '0.08in' },
    qrCanvas: {
      width: QR_PRINT_SIZE,
      height: QR_PRINT_SIZE,
      display: 'block',
      flexShrink: 0,
    },
    qrMeta: { flex: 1, minWidth: 0 },
    metaLabel: { fontSize: '6pt', color: COLOR_MUTED, letterSpacing: '0.5pt', textTransform: 'uppercase' },
    metaValue: { fontSize: '11pt', fontWeight: 800, marginBottom: '3pt', wordBreak: 'break-word' },
    metaValueSmall: { fontSize: '8pt', fontWeight: 500, marginBottom: '3pt', wordBreak: 'break-word' },
    dashedRule: { borderTop: `1px dashed ${COLOR_DASHED}`, margin: '0.04in 0' },
    fromToRow: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.1in' },
    sectionLabel: { fontSize: '6pt', color: COLOR_MUTED, letterSpacing: '0.5pt', textTransform: 'uppercase', fontWeight: 700, marginBottom: '2pt' },
    address: { fontSize: '8pt', fontWeight: 500, lineHeight: 1.3, wordBreak: 'break-word', marginBottom: '1pt' },
    destZone: { fontSize: '12pt', fontWeight: 900, lineHeight: 1.1, textTransform: 'uppercase', letterSpacing: '0.3pt', wordBreak: 'break-word', marginBottom: '2pt' },
    notesBox: {
      border: `1px dashed ${COLOR_DASHED}`,
      borderRadius: '2pt',
      padding: '0.05in 0.08in',
    },
    notesText: { fontSize: '8pt', fontWeight: 500, lineHeight: 1.3, wordBreak: 'break-word' },
    tagRow: { display: 'flex', flexWrap: 'wrap' as const, gap: '2pt' },
    tagChip: {
      display: 'inline-block',
      fontSize: '5.5pt',
      fontWeight: 600,
      letterSpacing: '0.4pt',
      textTransform: 'uppercase' as const,
      color: '#92400e',
      background: '#fef3c7',
      border: '1px solid #fbbf24',
      borderRadius: '6pt',
      padding: '0.5pt 4pt',
      lineHeight: 1.4,
    },
    customerBox: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: '0.08in',
      border: `1px solid ${COLOR_BOX}`,
      borderRadius: '2pt',
      padding: '0.06in 0.08in',
    },
    barcodeBox: {
      marginTop: 'auto',
      paddingTop: '0.05in',
      borderTop: `1px solid ${COLOR_RULE}`,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '1pt',
    },
    barcodeText: {
      fontFamily: '"Courier New", monospace',
      fontSize: '7.5pt',
      fontWeight: 500,
      letterSpacing: '1.5pt',
    },
    merchantFooter: {
      fontSize: '6.5pt',
      fontWeight: 600,
      letterSpacing: '1.5pt',
      color: COLOR_MUTED,
      marginTop: '1pt',
    },
  };
}

/** Self-contained print stylesheet — driven by physical `in` units so WYSIWYG. */
export const PRINT_STYLESHEET = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { background: #fff; color: ${COLOR_INK}; font-family: 'Helvetica Neue', Arial, sans-serif; }
  @page { size: ${LABEL_WIDTH} ${LABEL_HEIGHT}; margin: 0; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }

  .label {
    width: ${LABEL_WIDTH};
    height: ${LABEL_HEIGHT};
    padding: ${LABEL_PADDING};
    border: 1px solid ${COLOR_INK};
    font-family: 'Helvetica Neue', Arial, sans-serif;
    color: ${COLOR_INK};
    display: flex;
    flex-direction: column;
    gap: 0.1in;
    page-break-after: always;
  }
  .label:last-child { page-break-after: auto; }

  .label-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    border-bottom: 2px solid ${COLOR_RULE};
    padding-bottom: 0.08in;
  }
  .label-header h1 {
    font-size: 16pt;
    font-weight: 900;
    letter-spacing: -0.2pt;
    line-height: 1;
  }
  .label-header .tagline {
    font-size: 7pt;
    color: ${COLOR_MUTED};
    letter-spacing: 0.5pt;
    text-transform: uppercase;
    margin-top: 2pt;
  }
  .header-right { text-align: right; }
  .delivery-type { font-size: 9pt; font-weight: 800; }
  .priority-badge {
    display: inline-block;
    font-size: 6.5pt;
    font-weight: 800;
    letter-spacing: 0.6pt;
    text-transform: uppercase;
    color: #ffffff;
    background: ${COLOR_INK};
    border-radius: 2pt;
    padding: 1pt 4pt;
    margin-bottom: 1pt;
  }
  .label-number { font-size: 7pt; color: ${COLOR_MUTED}; margin-top: 1pt; font-family: 'Courier New', monospace; }
  .printed-at { font-size: 6.5pt; color: ${COLOR_MUTED}; margin-top: 1pt; font-family: 'Courier New', monospace; }

  .qr-row {
    display: flex;
    gap: 0.12in;
    align-items: flex-start;
    margin-top: 0.08in;
  }
  .qr {
    width: ${QR_PRINT_SIZE};
    height: ${QR_PRINT_SIZE};
    display: block;
    flex-shrink: 0;
  }
  .qr-meta { flex: 1; min-width: 0; }
  .meta-label { font-size: 6pt; color: ${COLOR_MUTED}; letter-spacing: 0.5pt; text-transform: uppercase; }
  .meta-value { font-size: 11pt; font-weight: 800; margin-bottom: 3pt; word-break: break-word; }
  .meta-value-sm { font-size: 8pt; font-weight: 500; margin-bottom: 3pt; word-break: break-word; }

  .dashed-rule {
    border-top: 1px dashed ${COLOR_DASHED};
    margin: 0.04in 0;
  }

  .from-to {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.1in;
  }
  .section-label { font-size: 6pt; color: ${COLOR_MUTED}; letter-spacing: 0.5pt; text-transform: uppercase; font-weight: 700; margin-bottom: 2pt; }
  .address { font-size: 8pt; font-weight: 500; line-height: 1.3; word-break: break-word; margin-bottom: 1pt; }
  .dest-zone { font-size: 12pt; font-weight: 900; line-height: 1.1; text-transform: uppercase; letter-spacing: 0.3pt; word-break: break-word; margin-bottom: 2pt; }

  .notes-box {
    border: 1px dashed ${COLOR_DASHED};
    border-radius: 2pt;
    padding: 0.05in 0.08in;
  }
  .notes-text { font-size: 8pt; font-weight: 500; line-height: 1.3; word-break: break-word; }

  .tag-row {
    display: flex;
    flex-wrap: wrap;
    gap: 2pt;
  }
  .tag-chip {
    display: inline-block;
    font-size: 5.5pt;
    font-weight: 600;
    letter-spacing: 0.4pt;
    text-transform: uppercase;
    color: #92400e;
    background: #fef3c7;
    border: 1px solid #fbbf24;
    border-radius: 6pt;
    padding: 0.5pt 4pt;
    line-height: 1.4;
  }

  .customer-box {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 0.08in;
    border: 1px solid ${COLOR_BOX};
    border-radius: 2pt;
    padding: 0.06in 0.08in;
  }

  .barcode-box {
    margin-top: auto;
    padding-top: 0.05in;
    border-top: 1px solid ${COLOR_RULE};
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1pt;
  }
  .barcode-text {
    font-family: 'Courier New', monospace;
    font-size: 7.5pt;
    font-weight: 500;
    letter-spacing: 1.5pt;
  }
  .merchant-footer {
    font-size: 6.5pt;
    font-weight: 600;
    letter-spacing: 1.5pt;
    color: ${COLOR_MUTED};
    margin-top: 1pt;
  }
`;
