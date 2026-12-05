import React from 'react';
import { S } from '../constants';

export const InvoiceFooter: React.FC = () => {
  return (
    // Footer — centered "thank you" with disclaimer below, separated
    // from the body by a hairline.
    <div style={S.footerWrap}>
      <div style={S.footerRule} />
      <div style={S.footerThanks}>THANK YOU FOR YOUR BUSINESS.</div>
      <div style={S.footerDisclaimer}>This is a software-generated invoice. Signature not required.</div>
    </div>
  );
};
