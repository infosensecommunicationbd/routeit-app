import React from 'react';
import { FIELD_LABEL_CLASS } from '../../inputSanitisers';
import type { InvoiceMode } from '../types';

interface ModeToggleProps {
  mode: InvoiceMode;
  onChange: (mode: InvoiceMode) => void;
}

export const ModeToggle: React.FC<ModeToggleProps> = ({ mode, onChange }) => (
  <div>
    <label className={FIELD_LABEL_CLASS}>Source</label>
    <div className="flex gap-2">
      <button
        onClick={() => onChange('existing')}
        className={`flex-1 py-2 text-[13px] font-semibold rounded-lg border transition-all ${
          mode === 'existing' ? 'bg-[#2548AB] text-white border-[#2548AB] shadow-sm' : 'text-gray-500 border-gray-200 hover:bg-gray-50'
        }`}
      >
        From order
      </button>
      <button
        onClick={() => onChange('manual')}
        className={`flex-1 py-2 text-[13px] font-semibold rounded-lg border transition-all ${
          mode === 'manual' ? 'bg-[#2548AB] text-white border-[#2548AB] shadow-sm' : 'text-gray-500 border-gray-200 hover:bg-gray-50'
        }`}
      >
        Manual entry
      </button>
    </div>
  </div>
);
