import React from 'react';
import type { InvoiceData } from '../types';
import { S } from '../constants';

export const InvoiceParties: React.FC<{ data: InvoiceData }> = ({ data }) => {
  return (
    // Bill / Ship parties — always shown side by side.
    <div style={S.twoCol}>
      <div>
        <div style={S.blockTitle}>Bill to</div>
        <div style={S.partyName}>{data.billToName || '-'}</div>
        {data.billToAddress ? <div style={S.blockBody}>{data.billToAddress}</div> : null}
        {data.billToEmail ? <div style={S.blockBody}>{data.billToEmail}</div> : null}
        {data.billToPhone ? <div style={S.blockBody}>{data.billToPhone}</div> : null}
      </div>
      <div>
        <div style={S.blockTitle}>Ship to</div>
        <div style={S.partyName}>{data.shipToName || data.billToName || '-'}</div>
        {data.shipToAddress ? <div style={S.blockBody}>{data.shipToAddress}</div> : null}
        {data.shipToPhone ? <div style={S.blockBody}>{data.shipToPhone}</div> : null}
      </div>
    </div>
  );
};
