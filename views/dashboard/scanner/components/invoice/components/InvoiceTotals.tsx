import React from 'react';
import { formatCodAmount } from '../../ShippingLabel';
import type { InvoiceData } from '../types';
import { S } from '../constants';

export const InvoiceTotals: React.FC<{ data: InvoiceData; totalInWords: string }> = ({ data, totalInWords }) => {
  // A discounted order arrives with total < subtotal + shipping. Surface the
  // gap as an explicit Discount line (rounded to cents to kill float noise) so
  // the invoice foots: Subtotal + Shipping - Discount = Total.
  const discount = Math.max(0, Math.round((data.subtotal + data.shippingFee - data.total) * 100) / 100);
  return (
    // Totals — Subtotal/Shipping stack right-aligned, then a full-width
    // row carrying the "In words" phrase on the left and TOTAL on the
    // right, joined by a single hairline above.
    <div style={S.totalsStack}>
      <div style={S.totalsTopRows}>
        <div style={S.totalsLine}>
          <span style={S.totalsKey}>Subtotal</span>
          <span style={S.totalsVal}>{formatCodAmount(data.subtotal, data.currency)}</span>
        </div>
        <div style={S.totalsLine}>
          <span style={S.totalsKey}>
            Shipping{data.shippingMethod ? ` (${data.shippingMethod})` : ''}
          </span>
          <span style={S.totalsVal}>{formatCodAmount(data.shippingFee, data.currency)}</span>
        </div>
        {discount > 0 && (
          <div style={S.totalsLine}>
            <span style={S.totalsKey}>Discount</span>
            <span style={S.totalsVal}>{formatCodAmount(-discount, data.currency)}</span>
          </div>
        )}
      </div>
      <div style={S.totalsRuleRow}>
        <div style={S.totalsRule} />
      </div>
      <div style={S.totalsGrandRow}>
        <div style={S.totalsWords}>In words: {totalInWords}</div>
        <div style={S.totalsGrand}>
          <span>TOTAL</span>
          <span>{formatCodAmount(data.total, data.currency)}</span>
        </div>
      </div>
    </div>
  );
};
