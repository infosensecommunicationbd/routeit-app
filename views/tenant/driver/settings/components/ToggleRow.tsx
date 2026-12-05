import React from 'react';
import ToggleSwitch from '../../../../../components/common/ToggleSwitch';

const ToggleRow: React.FC<{
  title: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
}> = ({ title, description, value, onChange }) => (
  <div className="flex items-start justify-between gap-4 py-3">
    <div className="min-w-0 flex-1">
      <p className="text-[13px] font-semibold text-gray-900">{title}</p>
      <p className="text-[11px] text-gray-500 mt-0.5">{description}</p>
    </div>
    <ToggleSwitch checked={value} onChange={onChange} />
  </div>
);

export default ToggleRow;
