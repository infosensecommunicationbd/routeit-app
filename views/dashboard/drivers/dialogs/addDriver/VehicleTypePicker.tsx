import React from 'react';
import { BicycleIcon, BikeIcon, CarIcon, VanIcon, TruckIcon } from '../../components/DriverIcons';
import RequiredMark from '../../../../../components/common/RequiredMark';

type VehicleType = 'bicycle' | 'bike' | 'car' | 'van' | 'truck';

const OPTIONS: Array<{ value: VehicleType; label: string }> = [
  { value: 'bicycle', label: 'Bicycle' },
  { value: 'bike', label: 'Motorbike' },
  { value: 'car', label: 'Car' },
  { value: 'van', label: 'Van' },
  { value: 'truck', label: 'Truck' },
];

const renderIcon = (value: VehicleType) => {
  switch (value) {
    case 'bicycle': return <BicycleIcon />;
    case 'bike': return <BikeIcon />;
    case 'car': return <CarIcon />;
    case 'van': return <VanIcon />;
    case 'truck': return <TruckIcon />;
  }
};

interface VehicleTypePickerProps {
  value: VehicleType;
  onChange: (value: VehicleType) => void;
}

const VehicleTypePicker: React.FC<VehicleTypePickerProps> = ({ value, onChange }) => (
  <div>
    <label className="block text-[11px] font-medium text-gray-700 mb-1 uppercase tracking-wide dark:text-slate-300">
      Vehicle type<RequiredMark />
    </label>
    <div className="grid grid-cols-5 gap-2">
      {OPTIONS.map(({ value: v, label }) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border transition-all text-[10px] font-medium ${
            value === v
              ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB] dark:border-[#5b7cd6] dark:bg-[#2548AB]/20 dark:text-[#9db4e8]'
              : 'border-gray-200 bg-white text-gray-500 hover:bg-gray-50 hover:border-gray-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:border-slate-500'
          }`}
        >
          {renderIcon(v)}
          {label}
        </button>
      ))}
    </div>
  </div>
);

export default VehicleTypePicker;
