import React from 'react';
import { Ui, type GuideNextItem } from './GuideParts';

/** The tabs of the Print page. */
export type PrintTab = 'scan' | 'labels' | 'invoices' | 'create' | 'create-invoice' | 'log';

export interface PrintGuide {
  /** Remembers, per guide, whether it is folded away. */
  id: string;
  title: string;
  steps: ReadonlyArray<{ title: string; body: React.ReactNode }>;
  notes: ReadonlyArray<React.ReactNode>;
  next: ReadonlyArray<GuideNextItem<PrintTab>>;
}

/**
 * How to use each tab, in the order somebody does it.
 *
 * Every name in <Ui> is written exactly as the button, tab or column it
 * refers to — when one of those is renamed, rename it here too. The Scan tab
 * has its own guide (scan/ScanGuide.tsx) because its third step shows the
 * coloured answers themselves.
 */
export const PRINT_GUIDES: Partial<Record<PrintTab, PrintGuide>> = {
  labels: {
    id: 'labels',
    title: 'How to print labels',
    steps: [
      {
        title: 'You do not create labels',
        body: (
          <>
            As soon as an order exists, its label is in this list with its own label number, tracking code, QR code
            and barcode.
          </>
        ),
      },
      {
        title: 'Find the label',
        body: (
          <>
            The list opens on labels that are <Ui>Not printed</Ui> yet. Type an order number or a customer in{' '}
            <Ui>Search</Ui>, or select <Ui>Filters</Ui> to show printed labels and narrow the list.
          </>
        ),
      },
      {
        title: 'Print it',
        body: (
          <>
            For one label, select the first icon at the end of its row, <Ui>Print label</Ui>. For several, tick their
            boxes and select <Ui>Bulk print</Ui>. Your browser's print window opens. A label is 4 × 6 in.
          </>
        ),
      },
      {
        title: 'Stick it on the parcel',
        body: <>Keep the QR code and the barcode flat and uncovered, so they can be scanned later.</>,
      },
      {
        title: 'Keep track of what is printed',
        body: (
          <>
            A printed label is marked <Ui>Printed</Ui> and leaves the not-printed view. To change that, use the{' '}
            <Ui>Print</Ui> column in its row, or tick rows and select <Ui>Change print status</Ui>.
          </>
        ),
      },
    ],
    notes: [
      <>A label always shows the order as it is now. If you correct an address on the order, print the label again.</>,
      <>
        A label you delete goes to <Ui>Trash</Ui>, in the menu with three dots at the top right of the list, and can
        be restored there. Printing the order again also brings its label back with the same number.
      </>,
      <>You can print the same label from <Ui>Orders</Ui>, in the order's row or on the order's page.</>,
    ],
    next: [
      { text: 'Label on the parcel?', label: 'Check the parcel on the Scan tab', tab: 'scan' },
      { text: 'Parcel not in your order list?', label: 'Make a label by hand', tab: 'create' },
    ],
  },

  invoices: {
    id: 'invoices',
    title: 'How to print invoices',
    steps: [
      {
        title: 'You do not create invoices for orders',
        body: <>An invoice is added to this list when an order goes live. A draft has none until it is published.</>,
      },
      {
        title: 'Find the invoice',
        body: (
          <>
            The list opens on invoices that are <Ui>Not printed</Ui> yet. Type an invoice number, an order number or a
            customer in <Ui>Search</Ui>, or select <Ui>Filters</Ui> to show printed invoices and narrow the list. Each
            invoice shows whether it is <Ui>Paid</Ui>, <Ui>Due</Ui> or <Ui>Cancelled</Ui>.
          </>
        ),
      },
      {
        title: 'Print it',
        body: (
          <>
            For one invoice, select the first icon at the end of its row, <Ui>Print invoice</Ui>. For several, tick
            their boxes and select <Ui>Bulk print</Ui>. Invoices print on A4.
          </>
        ),
      },
      {
        title: 'Keep track of what is printed',
        body: (
          <>
            A printed invoice is marked <Ui>Printed</Ui> and leaves the not-printed view. To change that, use the{' '}
            <Ui>Print</Ui> column in its row, or tick rows and select <Ui>Change print status</Ui>.
          </>
        ),
      },
    ],
    notes: [
      <>An invoice carries its number as a barcode. Scanning it on the Scan tab finds the order it belongs to.</>,
      <>
        An invoice you delete goes to <Ui>Trash</Ui>, in the menu with three dots at the top right of the list, and
        can be restored there.
      </>,
    ],
    next: [
      { text: 'Need an invoice that has no order?', label: 'Write an invoice by hand', tab: 'create-invoice' },
      { text: 'Looking for shipping labels?', label: 'Go to Labels', tab: 'labels' },
    ],
  },

  create: {
    id: 'create-label',
    title: 'How to create a label',
    steps: [
      {
        title: 'Choose the source',
        body: (
          <>
            <Ui>From order</Ui> prints the label of an order you already have. <Ui>Manual entry</Ui> makes a label for
            a parcel that is not in your order list.
          </>
        ),
      },
      {
        title: 'From order: pick the order',
        body: (
          <>
            Its customer and addresses are shown as they are on the order. They cannot be changed here: open the order
            and edit it, and the label follows.
          </>
        ),
      },
      {
        title: 'Manual entry: type the details',
        body: (
          <>
            The customer's name, the pickup address and the drop-off address are needed. A reference of your own,
            phone, delivery type, priority, weight, amount and notes are optional.
          </>
        ),
      },
      {
        title: 'Check it and print',
        body: (
          <>
            Select <Ui>Show preview</Ui> to see the label, then <Ui>Print label</Ui>. The label is saved in the list
            of labels and marked as printed.
          </>
        ),
      },
    ],
    notes: [
      <>
        An order has one label. Printing it here, from the list of labels or from <Ui>Orders</Ui> gives the same label
        with the same codes.
      </>,
      <>
        A label made by hand gets its own label number and tracking code when you print it. It can be scanned like any
        other label, and is not linked to an order.
      </>,
    ],
    next: [
      { text: 'Want to see every label?', label: 'Go to Labels', tab: 'labels' },
      { text: 'Label on the parcel?', label: 'Check the parcel on the Scan tab', tab: 'scan' },
    ],
  },

  'create-invoice': {
    id: 'create-invoice',
    title: 'How to create an invoice',
    steps: [
      {
        title: 'Choose the source',
        body: (
          <>
            <Ui>From order</Ui> prints the invoice of an order you already have. <Ui>Manual entry</Ui> writes a one-off
            invoice that has no order.
          </>
        ),
      },
      {
        title: 'From order: pick the order',
        body: (
          <>
            The invoice takes the order's customer, items and totals. If it ships somewhere else, untick{' '}
            <Ui>Ship to is the same as bill to</Ui> and type the address.
          </>
        ),
      },
      {
        title: 'Manual entry: type the details',
        body: (
          <>
            Type the customer and add each item with its quantity and price. A reference, phone, email, address,
            shipping fee and notes are optional.
          </>
        ),
      },
      {
        title: 'Save and print',
        body: (
          <>
            Select <Ui>Save &amp; print invoice</Ui>. The invoice is saved in the list of invoices and marked as
            printed.
          </>
        ),
      },
    ],
    notes: [
      <>
        Every live order already has an invoice in the list of invoices, so this tab is mostly for a one-off invoice.
      </>,
      <>Invoices print on A4.</>,
    ],
    next: [{ text: 'Want to see every invoice?', label: 'Go to Invoices', tab: 'invoices' }],
  },

  log: {
    id: 'scan-log',
    title: 'How to read the scan log',
    steps: [
      {
        title: 'Every scan is here',
        body: (
          <>
            Each time a code is scanned or typed on the Scan tab, a row is added here, newest first. Scans that did not
            match are kept too.
          </>
        ),
      },
      {
        title: 'Find what needs a look',
        body: (
          <>
            Select <Ui>Check this</Ui> or <Ui>No match</Ui> to see only those scans. Use the search box for an order
            number, a code or a team member's name.
          </>
        ),
      },
      {
        title: 'Read a row',
        body: (
          <>
            <Ui>What happened</Ui> gives the reason. <Ui>Entered as</Ui> tells you whether the label's QR code or
            its barcode was scanned, or the code was typed. <Ui>Scanned by</Ui> is the team member who was signed in.
          </>
        ),
      },
      {
        title: 'Open the order',
        body: <>Select the order number in a row to open that order.</>,
      },
    ],
    notes: [
      <>A scan never changes an order. The log is a record of what was checked, where and by whom.</>,
      <>Each order's own scans are also listed on the order's page, under <Ui>Parcel scans</Ui>.</>,
      <>
        The newest 500 scans are shown. Select <Ui>Refresh</Ui> to load scans made on another computer.
      </>,
    ],
    next: [{ text: 'More parcels to check?', label: 'Go to Scan', tab: 'scan' }],
  },
};
