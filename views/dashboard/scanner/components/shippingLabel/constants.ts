/* ---------- Physical dimensions (Amazon/eBay/USPS 4x6 in thermal label standard) ---------- */
export const LABEL_WIDTH = '4in';
export const LABEL_HEIGHT = '6in';
export const LABEL_PADDING = '0.2in';
/** 1.4 in QR scans from ~2 ft with error correction M — fits any label payload. */
export const QR_PRINT_SIZE = '1.4in';
/** Screen preview uses ~96 DPI so 1.4in = ~135 px. */
export const QR_PREVIEW_PX = 135;

/* ---------- Colour tokens (kept inline so print output matches preview exactly) ---------- */
export const COLOR_INK = '#111827';
export const COLOR_MUTED = '#6b7280';
export const COLOR_RULE = '#1f2937';
export const COLOR_DASHED = '#9ca3af';
export const COLOR_BOX = '#d1d5db';
