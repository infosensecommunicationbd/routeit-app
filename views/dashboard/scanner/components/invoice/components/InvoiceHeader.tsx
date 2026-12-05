import React from 'react';
import type { InvoiceData } from '../types';
import { S } from '../constants';
import { barcodeToSvgString } from '../../shippingLabel/barcode';

export const InvoiceHeader: React.FC<{ data: InvoiceData; tagline: string }> = ({ data, tagline }) => {
  // Order # only earns its own row when it differs from the invoice number —
  // for order-derived invoices the two are often identical and a duplicate
  // row is noise. Persisted invoices carry a distinct INV-xxxx number.
  const showOrderRow = !!data.orderNumber && data.orderNumber !== data.invoiceNumber;
  return (
    // Header — brand wordmark on the left, INVOICE wordmark on the right,
    // with a thin rule separating the masthead from the body. The merchant
    // logo is intentionally omitted on the invoice — the wordmark carries
    // the identity and keeps the masthead light.
    <div style={S.headerRow}>
      <div style={S.brandIdentity}>
        <div style={S.brandName}>{(data.merchantName || '-').toUpperCase()}</div>
        {tagline ? <div style={S.brandTagline}>{tagline}</div> : null}
        {data.merchantAddress ? <div style={S.brandLine}>{data.merchantAddress}</div> : null}
        {(data.merchantPhone || data.merchantEmail) ? (
          <div style={S.brandLine}>
            {data.merchantPhone}{data.merchantPhone && data.merchantEmail ? ' | ' : ''}{data.merchantEmail}
          </div>
        ) : null}
        {data.merchantWebsite ? <div style={S.brandLine}>{data.merchantWebsite}</div> : null}
      </div>
      <div style={S.invoiceMeta}>
        <h1 style={S.invoiceWord}>INVOICE</h1>
        <div style={S.metaTableRight}>
          <div style={S.metaRow}><span style={S.metaKey}>Invoice #</span><span style={S.metaVal}>{data.invoiceNumber}</span></div>
          {showOrderRow ? (
            <div style={S.metaRow}><span style={S.metaKey}>Order #</span><span style={S.metaVal}>{data.orderNumber}</span></div>
          ) : null}
          <div style={S.metaRow}><span style={S.metaKey}>Date</span><span style={S.metaVal}>{data.invoiceDate}</span></div>
          <div style={S.metaRow}><span style={S.metaKey}>Payment</span><span style={S.metaVal}>{data.paymentMethodLabel}</span></div>
          {data.deliveryTypeLabel ? (
            <div style={S.metaRow}><span style={S.metaKey}>Delivery</span><span style={S.metaVal}>{data.deliveryTypeLabel}</span></div>
          ) : null}
        </div>
        {/* Code128 barcode of the invoice/order reference — scannable back
            into the scanner tools. Skipped when there is nothing to encode. */}
        {data.barcodeValue ? (
          <div style={S.metaBarcode}>
            <div
              // eslint-disable-next-line react/no-danger
              dangerouslySetInnerHTML={{ __html: barcodeToSvgString(data.barcodeValue, 22, 150) }}
            />
            <span style={S.metaBarcodeText}>{data.barcodeValue}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
};
