import React from 'react';
import { driverStatusLabel } from '../../../../services/driverStatus';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import { IconStar } from './Icons';
import { getVehicleLabel } from '../../drivers/components/DriverHelpers';
import type { Driver, Analytics } from '../../../../data/mockDashboardData';
import type { AnalyticsSection } from '../types';

interface DriverDetailModalProps {
  selectedDriver: string | null;
  drivers: Driver[];
  topDrivers: Analytics['topDrivers'];
  driverAvgTimes: Record<string, number>;
  setSelectedDriver: (id: string | null) => void;
  setActiveSection: (s: AnalyticsSection) => void;
}

export const DriverDetailModal: React.FC<DriverDetailModalProps> = ({
  selectedDriver, drivers, topDrivers, driverAvgTimes,
  setSelectedDriver, setActiveSection,
}) => {
  if (!selectedDriver) return null;
  const driver = drivers.find(d => d.id === selectedDriver) || topDrivers.find(d => d.id === selectedDriver);
  if (!driver) return null;
  const fullDriver = drivers.find(d => d.id === selectedDriver);
  const avgTime = driverAvgTimes[driver.id];
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedDriver(null)}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-gray-900">Driver details</h3>
            <button onClick={() => setSelectedDriver(null)} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="flex items-center gap-3">
            <ProfileAvatar name={driver.name} avatar={fullDriver?.avatar} size="lg" className="shadow-sm" />
            <div>
              <p className="text-sm font-bold text-gray-900">{driver.name}</p>
              {fullDriver && <p className="text-xs text-gray-500">{getVehicleLabel(fullDriver.vehicle.type)} - {fullDriver.vehicle.model} ({fullDriver.vehicle.plate})</p>}
            </div>
          </div>
        </div>
        <div className="p-5 grid grid-cols-2 gap-3">
          <div className="bg-emerald-50 rounded-lg p-3 text-center">
            <p className="text-xs font-semibold text-emerald-600">Deliveries</p>
            <p className="text-xl font-bold text-emerald-700">{fullDriver?.completedDeliveries ?? (driver as any).deliveries ?? 0}</p>
          </div>
          <div className="bg-blue-50 rounded-lg p-3 text-center">
            <p className="text-xs font-semibold text-blue-600">On-time</p>
            <p className="text-xl font-bold text-blue-700">{fullDriver?.onTimeRate ?? 0}%</p>
          </div>
          <div className="bg-amber-50 rounded-lg p-3 text-center">
            <p className="text-xs font-semibold text-amber-600">Avg time</p>
            <p className="text-xl font-bold text-amber-700">{avgTime ? `${avgTime} min` : '-'}</p>
          </div>
          <div className="bg-violet-50 rounded-lg p-3 text-center">
            <p className="text-xs font-semibold text-violet-600">Rating</p>
            <p className="text-xl font-bold text-violet-700 flex items-center justify-center gap-1"><IconStar className="w-4 h-4 text-amber-400" />{driver.rating}</p>
          </div>
          {fullDriver && (
            <>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-xs font-semibold text-gray-500">Accept rate</p>
                <p className="text-xl font-bold text-gray-900">{fullDriver.acceptanceRate}%</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-xs font-semibold text-gray-500">Status</p>
                <p className={`text-sm font-bold capitalize ${
                  fullDriver.status === 'online' || fullDriver.status === 'available'
                    ? 'text-emerald-600'
                    : fullDriver.status === 'busy'
                      ? 'text-blue-600'
                      : 'text-gray-500'
                }`}>
                  {driverStatusLabel(fullDriver.status)}
                </p>
              </div>
            </>
          )}
        </div>
        <div className="px-5 py-3 border-t border-gray-100 flex justify-end">
          <button onClick={() => { setSelectedDriver(null); setActiveSection('drivers'); }} className="px-3 py-1.5 text-xs font-medium text-white bg-[#2548AB] rounded-lg hover:bg-[#1a3278] transition-colors">
            View full profile
          </button>
        </div>
      </div>
    </div>
  );
};
