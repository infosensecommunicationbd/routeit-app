import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { formatMoney } from '../../../../../../utils/money';
import { barcodeToSvgString } from '../barcode';
import { COLOR_INK, QR_PREVIEW_PX } from '../constants';
import { getLabelStyles } from '../styles';
import type { ShippingLabelData } from '../types';

/* ================================================================================
 * <ShippingLabel /> — on-screen preview component (uses inline styles so the preview
 * renders identically to the printed version)
 * ================================================================================ */

export const ShippingLabel: React.FC<{ label: ShippingLabelData }> = ({ label }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current && label.qrPayload) {
      QRCode.toCanvas(canvasRef.current, label.qrPayload, {
        width: QR_PREVIEW_PX,
        margin: 1,
        color: { dark: COLOR_INK, light: '#ffffff' },
        errorCorrectionLevel: 'M',
      }).catch(() => {});
    }
  }, [label.qrPayload]);

  // Styles as JS objects so screen preview ≈ printed HTML.
  const styles = getLabelStyles();

  const tagline = (label.merchantTagline ?? '').trim();

  // `data-no-sentence-case` opts this subtree out of the global sentence-case
  // MutationObserver in App.tsx — otherwise "Beau Chap" would be rewritten to
  // "Beau chap" in the preview after the user types it.
  const trimmedNotes = (label.notes ?? '').trim();
  const hasRecipient = !!label.customerName && label.customerName !== '-';

  return (
    <div style={styles.label} data-no-sentence-case="true">
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.brand}>{label.merchantName || '-'}</h1>
          {tagline ? <p style={styles.tagline}>{tagline}</p> : null}
        </div>
        <div style={{ textAlign: 'right' }}>
          {/* High/urgent dispatch priority prints as an inverted badge so the
              sorter spots rush packages first; normal stays silent. */}
          {label.priority === 'high' || label.priority === 'urgent' ? (
            <p><span style={styles.priorityBadge}>{label.priority}</span></p>
          ) : null}
          <p style={styles.deliveryType}>{label.deliveryType}</p>
          <p style={styles.labelNumber}>{label.labelNumber}</p>
          {label.printedAt ? <p style={styles.printedAt}>{label.printedAt}</p> : null}
        </div>
      </div>

      {/* QR + Meta — customer phone now sits directly under the name so
          the driver has the contact and recipient identity in the same
          glance as the order/tracking IDs. */}
      <div style={styles.qrRow}>
        <canvas ref={canvasRef} style={styles.qrCanvas} />
        <div style={styles.qrMeta}>
          <p style={styles.metaLabel}>ORDER</p>
          <p style={styles.metaValue}>{label.orderNumber || '-'}</p>
          <p style={styles.metaLabel}>TRACKING</p>
          <p style={styles.metaValueSmall}>{label.trackingId}</p>
          <p style={styles.metaLabel}>CUSTOMER</p>
          <p style={styles.metaValueSmall}>{label.customerName || '-'}</p>
          {label.customerPhone ? <p style={styles.metaValueSmall}>{label.customerPhone}</p> : null}
        </div>
      </div>

      <div style={styles.dashedRule} />

      {/* From / To */}
      <div style={styles.fromToRow}>
        {label.isStorePickup ? (
          <>
            <div>
              <p style={styles.sectionLabel}>COLLECT AT</p>
              <p style={styles.address}>{label.pickupAddress || label.dropoffAddress || '-'}</p>
            </div>
            <div>
              <p style={styles.sectionLabel}>FOR</p>
              {hasRecipient ? <p style={styles.metaValueSmall}>{label.customerName}</p> : null}
              {label.scheduledAt ? <p style={styles.address}>Scheduled: {label.scheduledAt}</p> : null}
            </div>
          </>
        ) : (
          <>
            <div>
              <p style={styles.sectionLabel}>FROM (PICKUP)</p>
              <p style={styles.address}>{label.pickupAddress || '-'}</p>
            </div>
            <div>
              <p style={styles.sectionLabel}>TO (DROPOFF)</p>
              {/* Destination zone — the city (+ state) rendered large as the
                  sorting hint (same idea as courier hub codes). */}
              {label.destinationZone ? <p style={styles.destZone}>{label.destinationZone}</p> : null}
              {hasRecipient ? <p style={styles.metaValueSmall}>{label.customerName}</p> : null}
              <p style={styles.address}>{label.dropoffAddress || '-'}</p>
              {label.scheduledAt ? <p style={styles.address}>Scheduled: {label.scheduledAt}</p> : null}
            </div>
          </>
        )}
      </div>

      {/* Handling tags — only render when the merchant attached any. Sits
          right above the customer info box so the driver spots the
          handling cues at the same glance as the contact details. */}
      {Array.isArray(label.tags) && label.tags.length > 0 ? (
        <div style={styles.tagRow}>
          {label.tags.map((t, i) => (
            <span key={`${t}-${i}`} style={styles.tagChip}>{t}</span>
          ))}
        </div>
      ) : null}

      {/* Customer info — phone lives up next to the name; email isn't
          driver-actionable so it's dropped. Three cells: items, weight,
          COD/TOTAL — the item count lets the driver verify a multi-package
          handoff without opening the app. */}
      <div style={styles.customerBox}>
        <div>
          <p style={styles.metaLabel}>ITEMS</p>
          <p style={styles.metaValueSmall}>{label.itemCount > 0 ? label.itemCount : '-'}</p>
        </div>
        {label.weight ? (
          <div>
            <p style={styles.metaLabel}>WEIGHT</p>
            <p style={styles.metaValueSmall}>{label.weight}</p>
          </div>
        ) : null}
        <div>
          {/* Cash orders flip the label to COD so the driver knows to collect. */}
          <p style={styles.metaLabel}>{typeof label.codAmount === 'number' && label.codAmount > 0 ? 'COD' : 'TOTAL'}</p>
          <p style={styles.metaValueSmall}>
            {typeof label.totalAmount === 'number' && label.totalAmount > 0
              ? formatMoney(label.totalAmount, label.currency)
              : typeof label.codAmount === 'number' && label.codAmount > 0
                ? formatMoney(label.codAmount, label.currency)
                : '-'}
          </p>
        </div>
      </div>

      {/* Notes — only when present */}
      {trimmedNotes ? (
        <div style={styles.notesBox}>
          <p style={styles.metaLabel}>NOTES</p>
          <p style={styles.notesText}>{trimmedNotes}</p>
        </div>
      ) : null}

      {/* Bottom barcode */}
      <div style={styles.barcodeBox}>
        <div
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: barcodeToSvgString(label.barcodeValue, 28, 180) }}
        />
        <p style={styles.barcodeText}>{label.barcodeValue}</p>
        {label.merchantName ? <p style={styles.merchantFooter}>{label.merchantName.toUpperCase()}</p> : null}
      </div>
    </div>
  );
};
