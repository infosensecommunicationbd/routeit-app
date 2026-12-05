import React from 'react';
import type { Delivery } from '../../../../../../data/mockDashboardData';

interface ActiveRowActionsParams {
  onPrint: (row: Delivery) => void;
  onDelete: (row: Delivery) => void;
}

export function buildActiveRowActions({ onPrint, onDelete }: ActiveRowActionsParams) {
  return [
    {
      label: 'Print label',
      // Tag icon to match the Orders row-action affordance — the
      // generic printer glyph used to live here but it duplicated
      // the bulk-print button's icon above; the tag reads as
      // "label" at a glance, which is what this action prints.
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
        </svg>
      ),
      onClick: (row: Delivery) => { onPrint(row); },
    },
    {
      label: 'Delete',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>
      ),
      variant: 'danger' as const,
      onClick: (row: Delivery) => { onDelete(row); },
    },
  ];
}

interface TrashRowActionsParams {
  onRestore: (row: Delivery) => void;
  onForceDelete: (row: Delivery) => void;
}

export function buildTrashRowActions({ onRestore, onForceDelete }: TrashRowActionsParams) {
  return [
    {
      label: 'Restore',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
      ),
      onClick: (row: Delivery) => { onRestore(row); },
    },
    {
      label: 'Delete forever',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M10 7V5a2 2 0 012-2h0a2 2 0 012 2v2" /></svg>
      ),
      variant: 'danger' as const,
      onClick: (row: Delivery) => { onForceDelete(row); },
    },
  ];
}

interface KebabItemParams {
  trashView: boolean;
  trashCount: number;
  onToggle: () => void;
}

export function buildTrashKebabItem({ trashView, trashCount, onToggle }: KebabItemParams) {
  return {
    label: trashView ? 'Back to active' : 'Trash',
    count: trashCount,
    icon: trashView
      ? <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
      : <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" /></svg>,
    onClick: onToggle,
  };
}
