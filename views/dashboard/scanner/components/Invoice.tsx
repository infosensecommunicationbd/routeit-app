import React from 'react';

import type { InvoiceData } from './invoice/types';
import { S } from './invoice/constants';
import { amountToWords, defaultInvoiceTerms } from './invoice/formatters';

import { InvoiceHeader } from './invoice/components/InvoiceHeader';
import { InvoiceParties } from './invoice/components/InvoiceParties';
import { InvoiceItemsTable } from './invoice/components/InvoiceItemsTable';
import { InvoiceTotals } from './invoice/components/InvoiceTotals';
import { InvoiceTerms } from './invoice/components/InvoiceTerms';
import { InvoiceFooter } from './invoice/components/InvoiceFooter';

/* ================================================================================
 * Re-exports — preserve the existing public API of this module. Consumers
 * import these names from `./Invoice` directly (OrdersView, OrderDetailPage,
 * CreateInvoice, InvoiceGenerator).
 * ================================================================================ */

export type { InvoiceData, InvoiceLineItem } from './invoice/types';
export {
  formatInvoiceDate,
  amountToWords,
  defaultInvoiceTerms,
} from './invoice/formatters';
export {
  apiLabelToInvoiceData,
  dummyOrderToInvoiceData,
  apiInvoiceToInvoiceData,
} from './invoice/converters';
export { printInvoices } from './invoice/printing';

/* ================================================================================
 * <Invoice /> — A4 preview component (uses inline styles so the preview matches
 * the printed page exactly). Composed from the sub-components in `./invoice/`.
 * ================================================================================ */

export const Invoice: React.FC<{ data: InvoiceData }> = ({ data }) => {
  const tagline = (data.merchantTagline ?? '').trim();
  const note = (data.customerNote ?? '').trim();
  const totalInWords = amountToWords(data.total, data.currency);

  const termsParas = defaultInvoiceTerms(data);

  return (
    <div style={S.page} data-no-sentence-case="true">
      <InvoiceHeader data={data} tagline={tagline} />

      <div style={S.headRule} />

      <InvoiceParties data={data} />

      <InvoiceItemsTable data={data} />

      <InvoiceTotals data={data} totalInWords={totalInWords} />

      <InvoiceTerms note={note} termsParas={termsParas} />

      <InvoiceFooter />
    </div>
  );
};
