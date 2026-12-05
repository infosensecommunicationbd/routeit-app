import React from 'react';
import { formatCodAmount } from '../../ShippingLabel';
import type { InvoiceData } from '../types';
import { S, COLOR_INK, COLOR_FAINT } from '../constants';

export const InvoiceItemsTable: React.FC<{ data: InvoiceData }> = ({ data }) => {
  return (
    // Items table — light treatment with hairlines only.
    <table style={S.itemsTable}>
      <thead>
        <tr>
          <th style={{ ...S.th, width: '46pt', textAlign: 'left' }}>Qty</th>
          <th style={S.th}>Description</th>
          <th style={{ ...S.th, width: '110pt', textAlign: 'right' }}>Unit price</th>
          <th style={{ ...S.th, width: '110pt', textAlign: 'right' }}>Amount</th>
        </tr>
      </thead>
      <tbody>
        {data.items.length ? data.items.map((it, idx) => (
          <tr key={idx}>
            <td style={{ ...S.td, textAlign: 'left' }}>{it.quantity}</td>
            <td style={{ ...S.td, fontWeight: 500 }}>{it.name}</td>
            <td style={{ ...S.td, textAlign: 'right', color: COLOR_INK }}>{formatCodAmount(it.unitPrice, data.currency)}</td>
            <td style={{ ...S.td, textAlign: 'right', fontWeight: 700 }}>{formatCodAmount(it.quantity * it.unitPrice, data.currency)}</td>
          </tr>
        )) : (
          <tr>
            <td style={{ ...S.td, textAlign: 'center', color: COLOR_FAINT }} colSpan={4}>No items on this order.</td>
          </tr>
        )}
      </tbody>
    </table>
  );
};
