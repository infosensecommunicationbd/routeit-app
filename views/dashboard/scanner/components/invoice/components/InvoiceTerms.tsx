import React from 'react';
import { S } from '../constants';

export const InvoiceTerms: React.FC<{ note: string; termsParas: string[] }> = ({ note, termsParas }) => {
  return (
    <>
      {/* Customer note — only when the merchant attached one to the order. */}
      {note ? (
        <div>
          <div style={S.blockTitle}>Notes</div>
          <div style={S.noteBody}>{note}</div>
        </div>
      ) : null}

      {/* Terms & Conditions — multi-paragraph boilerplate generated from
          the merchant identity + payment method. */}
      <div style={S.termsBlock}>
        <div style={S.termsTitle}>Terms &amp; conditions</div>
        {termsParas.map((p, i) => (
          <p key={i} style={S.termsPara}>{p}</p>
        ))}
      </div>
    </>
  );
};
