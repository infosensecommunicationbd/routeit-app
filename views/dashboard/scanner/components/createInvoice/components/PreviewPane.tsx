import React from 'react';
import { Invoice, type InvoiceData } from '../../Invoice';
import type { InvoiceMode } from '../types';
import { FitToWidth } from './FitToWidth';

interface PreviewPaneProps {
  previewData: InvoiceData | null;
  mode: InvoiceMode;
}

export const PreviewPane: React.FC<PreviewPaneProps> = ({ previewData, mode }) => (
  <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
    <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
      <h2 className="text-[14px] font-bold text-gray-900">Invoice preview</h2>
      <span className="text-[13px] font-semibold px-3 py-1 rounded-full bg-blue-50 text-blue-600">A4</span>
    </div>
    <div className="p-5 bg-gray-100">
      {previewData ? (
        <FitToWidth>
          <div style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
            <Invoice data={previewData} />
          </div>
        </FitToWidth>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <svg className="w-16 h-16 mb-3 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="text-[13px] font-medium text-gray-400">No invoice to preview</p>
          <p className="text-[11px] text-gray-300 mt-1">
            {mode === 'existing' ? 'Select an order to generate an invoice' : 'Add line items to generate an invoice'}
          </p>
        </div>
      )}
    </div>
  </div>
);
