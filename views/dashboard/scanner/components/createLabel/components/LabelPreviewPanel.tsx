import React from 'react';
import { ShippingLabel, type ShippingLabelData } from '../../ShippingLabel';
import type { Mode } from '../types';

interface LabelPreviewPanelProps {
  previewData: ShippingLabelData | null;
  mode: Mode;
  /** The preview is the order's saved label, codes included. */
  isFinal?: boolean;
}

export const LabelPreviewPanel: React.FC<LabelPreviewPanelProps> = ({ previewData, mode, isFinal = false }) => (
  <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
    <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
      <h2 className="text-[14px] font-bold text-gray-900">Label preview</h2>
      <span className="text-[13px] font-semibold px-3 py-1 rounded-full bg-blue-50 text-blue-600">
        4 × 6 in
      </span>
    </div>

    {previewData && (
      <p className="px-5 pt-4 text-[11px] text-gray-500">
        {isFinal
          ? 'This is the label as it will print, with its own number, tracking code and QR code.'
          : 'A preview of the layout. The label number, tracking code and QR code are set when you print.'}
      </p>
    )}

    <div className="p-5 flex items-start justify-center">
      {previewData ? (
        <ShippingLabel label={previewData} />
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <svg className="w-16 h-16 mb-3 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
          </svg>
          <p className="text-[13px] font-medium text-gray-400">No label to preview</p>
          <p className="text-[11px] text-gray-300 mt-1">
            {mode === 'existing' ? 'Select an order to generate a label' : 'Fill in the details to generate a label'}
          </p>
        </div>
      )}
    </div>
  </div>
);
