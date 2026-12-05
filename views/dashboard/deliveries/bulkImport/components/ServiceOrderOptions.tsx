import React from 'react';

/** Fallback delivery-type list — the platform seed keys — used only until the
 *  merchant's own configured `delivery_types` load (or if that fetch fails).
 *  Every key here is a VALID `delivery_type` the backend can price, so the fee
 *  never silently drops to the flat floor the way the old marketing-string
 *  `e_commerce` default did. */
const FALLBACK_SERVICE_TYPES: Array<{ key: string; label: string }> = [
  { key: 'standard', label: 'Standard' },
  { key: 'express', label: 'Express' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'food', label: 'Food' },
  { key: 'grocery', label: 'Grocery' },
  { key: 'parcel', label: 'Parcel' },
  { key: 'documents', label: 'Documents' },
];

interface ServiceOrderOptionsProps {
  serviceType: string;
  orderType: string;
  vehicleType: string;
  weightUnit: string;
  /** Merchant's configured delivery types (from Settings) — the same source
   *  the manual Add Order wizard reads. Each `key` is a real `delivery_type`,
   *  so whatever the merchant picks (and the default row fallback) prices off a
   *  real Settings rate. Empty until the fetch resolves → fall back to seed. */
  deliveryTypes: Array<{ key: string; label: string }>;
  onServiceTypeChange: (value: string) => void;
  onOrderTypeChange: (value: string) => void;
  onVehicleTypeChange: (value: string) => void;
  onWeightUnitChange: (value: string) => void;
}

const ServiceOrderOptions: React.FC<ServiceOrderOptionsProps> = ({
  serviceType,
  orderType,
  vehicleType,
  weightUnit,
  deliveryTypes,
  onServiceTypeChange,
  onOrderTypeChange,
  onVehicleTypeChange,
  onWeightUnitChange,
}) => {
  const serviceTypeOptions = deliveryTypes.length > 0 ? deliveryTypes : FALLBACK_SERVICE_TYPES;
  return (
  <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
    <div className="flex gap-8">
      <div className="flex-1">
        <h3 className="text-[13px] font-semibold text-gray-800 mb-3">Service and order type</h3>
        <div className="flex items-center gap-2 mb-3">
          <select
            value={serviceType}
            onChange={(e) => onServiceTypeChange(e.target.value)}
            className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 appearance-none cursor-pointer"
          >
            {serviceTypeOptions.map((t) => (
              <option key={t.key} value={t.key}>{t.label}</option>
            ))}
          </select>
          <select
            value={orderType}
            onChange={(e) => onOrderTypeChange(e.target.value)}
            className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 appearance-none cursor-pointer"
          >
            <option value="">Please select</option>
            <option value="on_demand">On demand</option>
            <option value="scheduled">Scheduled</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={weightUnit}
            onChange={(e) => onWeightUnitChange(e.target.value)}
            className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-700 focus:outline-none appearance-none cursor-pointer"
          >
            <option value="kg">Weight (kg)</option>
            <option value="lb">Weight (lb)</option>
          </select>
        </div>
      </div>
      <div className="w-px bg-gray-200" />
      <div className="flex-1">
        <h3 className="text-[13px] font-semibold text-gray-800 mb-3">Vehicle type</h3>
        <select
          value={vehicleType}
          onChange={(e) => onVehicleTypeChange(e.target.value)}
          className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 appearance-none cursor-pointer"
        >
          <option value="">Please select</option>
          <option value="bike">Motorbike</option>
          <option value="cargo_bike">Cargo bike</option>
          <option value="car">Car</option>
          <option value="van">Van</option>
          <option value="truck">Truck</option>
        </select>
      </div>
    </div>
  </div>
  );
};

export default ServiceOrderOptions;
