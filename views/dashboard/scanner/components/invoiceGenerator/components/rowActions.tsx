import React from 'react';
import type { ApiInvoice } from '../../../../../../services/invoices';

interface ActiveActionsOptions {
  onPrint: (row: ApiInvoice) => void;
  onDelete: (row: ApiInvoice) => void;
}

export function buildActiveRowActions({ onPrint, onDelete }: ActiveActionsOptions) {
  return [
    {
      label: 'Print invoice',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      onClick: (row: ApiInvoice) => { onPrint(row); },
    },
    {
      label: 'Delete',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>
      ),
      variant: 'danger' as const,
      onClick: (row: ApiInvoice) => { onDelete(row); },
    },
  ];
}

interface TrashActionsOptions {
  onRestore: (row: ApiInvoice) => void;
  onForceDelete: (row: ApiInvoice) => void;
}

export function buildTrashRowActions({ onRestore, onForceDelete }: TrashActionsOptions) {
  return [
    {
      label: 'Restore',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
      ),
      onClick: (row: ApiInvoice) => { onRestore(row); },
    },
    {
      label: 'Delete forever',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>
      ),
      variant: 'danger' as const,
      onClick: (row: ApiInvoice) => { onForceDelete(row); },
    },
  ];
}

interface KebabOptions {
  trashView: 'active' | 'only';
  trashCount: number;
  onToggle: () => void;
}

export function buildKebabItems({ trashView, trashCount, onToggle }: KebabOptions) {
  return [{
    label: trashView === 'only' ? 'Back to active' : 'Trash',
    count: trashCount,
    icon: trashView === 'only'
      ? <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
      : <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>,
    onClick: onToggle,
  }];
}
