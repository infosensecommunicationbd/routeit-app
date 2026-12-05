import React from 'react';
import { Link } from 'react-router-dom';
import type { ColDef } from '../../../../components/common/DataTable';
import type { Driver } from '../../../../data/mockDashboardData';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../components/common/DriverRating';
import { InlineEditPill } from '../../../../components/common/InlineEditPill';
import HoverTooltip from '../../../../components/common/HoverTooltip';
import { getStatusDot, getDocStatus } from './DriverHelpers';
import { DRIVER_STATUS_OPTIONS, driverStatusLabel } from '../../../../services/driverStatus';

interface DriverColumnsParams {
  driverStatuses: Record<string, string>;
  getVehicleIcon: (type: string, className?: string) => React.ReactNode;
  getStatusColor: (status: string) => string;
  formatCurrency: (n: number) => string;
  /** Inline Status-cell dropdown handler. When omitted the cell falls back to a
   *  static pill (read-only surfaces). */
  onStatusChange?: (driverId: string, status: Driver['status']) => void;
}

/* Operational statuses a merchant can set from the list Status dropdown and
   their labels come from the shared presence vocabulary, so the dropdown, the
   stats cards and the filter chips can never disagree. */

const statusLabel = driverStatusLabel;

export function getDriverColumns(params: DriverColumnsParams): ColDef<Driver>[] {
  const { driverStatuses, getVehicleIcon, getStatusColor, formatCurrency, onStatusChange } = params;

  return [
    {
      field: 'name',
      headerName: 'Driver',
      flex: 2,
      minWidth: 200,
      cellRenderer: (p: any) => {
        const driver = p.data as Driver;
        if (!driver) return null;
        const status = driverStatuses[driver.id] || driver.status;
        // Account-level verification — the merchant decision that opens the
        // driver portal. An unverified driver is confined to settings and
        // support, which is worth seeing from the roster rather than having to
        // open each detail page.
        const isVerified = !!driver.isVerified;
        return (
          <div className="flex items-center gap-2.5">
            <div className="relative flex-shrink-0">
              <ProfileAvatar name={driver.name} avatar={driver.avatar} size="sm" />
              <div className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-[1.5px] border-white ${getStatusDot(status)}`} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <Link
                  to={`/dashboard/drivers/${driver.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-xs font-semibold text-gray-900 whitespace-nowrap hover:text-[#2548AB] hover:underline transition-colors"
                  data-no-sentence-case="true"
                >
                  {driver.name}
                </Link>
                {isVerified ? (
                  <span
                    title="Verified by the merchant — full app access"
                    aria-label="Verified driver"
                    className="inline-flex h-4 items-center gap-1 rounded-full bg-emerald-100 px-1.5 text-[9px] font-bold uppercase tracking-wider text-emerald-700 shrink-0 dark:bg-emerald-500/20 dark:text-emerald-300"
                  >
                    <svg className="h-2 w-2" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Verified
                  </span>
                ) : (
                  /* Portalled — an absolutely-positioned panel was clipped by
                     the table row's overflow, cutting the copy off mid-word. */
                  <HoverTooltip
                    label="Unverified driver — not yet verified by the merchant"
                    content={
                      <>
                        <span className="mb-0.5 block font-semibold text-amber-700 dark:text-amber-400">Awaiting verification</span>
                        This driver can only reach settings and support. Open their profile to review their details and verify them.
                      </>
                    }
                  >
                    <span className="inline-flex h-4 cursor-default items-center rounded-full bg-amber-100 px-1.5 text-[9px] font-bold uppercase tracking-wider text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                      Unverified
                    </span>
                  </HoverTooltip>
                )}
                {driver.isBlocked && (
                  <span
                    title="Blocked — hard-offline, excluded from dispatch and the live map"
                    aria-label="Blocked driver"
                    className="inline-flex h-4 items-center rounded-full bg-rose-100 px-1.5 text-[9px] font-bold uppercase tracking-wider text-rose-700 shrink-0 dark:bg-rose-500/20 dark:text-rose-300"
                  >
                    Blocked
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 whitespace-nowrap">{driver.email}</p>
              {driver.locationName && (
                <p className="flex items-center gap-1 text-[10px] text-gray-400 whitespace-nowrap">
                  <svg className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {driver.locationName}
                </p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      flex: 1,
      minWidth: 120,
      cellRenderer: (p: any) => {
        const driver = p.data as Driver;
        if (!driver) return null;
        const status = (driverStatuses[driver.id] || driver.status) as Driver['status'];
        const pillClass = `inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider px-2 py-0.5 rounded-full ${getStatusColor(status)}`;
        const content = <><span className={`w-1.5 h-1.5 rounded-full ${getStatusDot(status)}`} />{statusLabel(status)}</>;
        if (!onStatusChange) {
          return <span className={pillClass}>{content}</span>;
        }
        return (
          <InlineEditPill
            title="Change driver status"
            triggerClass={pillClass}
            triggerContent={content}
            currentValue={status}
            options={DRIVER_STATUS_OPTIONS.map(s => ({ value: s, label: statusLabel(s), dot: getStatusDot(s) }))}
            onSelect={(v) => { void onStatusChange(driver.id, v as Driver['status']); }}
          />
        );
      },
    },
    {
      field: 'vehicle',
      headerName: 'Vehicle',
      flex: 1.5,
      minWidth: 150,
      valueGetter: ({ data }: any) => {
        if (!data) return '';
        const v = (data as Driver).vehicle;
        return [v.type, v.model, v.plate].filter(Boolean).join(' ').trim();
      },
      cellRenderer: (p: any) => {
        const driver = p.data as Driver;
        if (!driver) return null;
        return (
          <div className="flex items-center gap-1.5">
            <span className="text-gray-400">{getVehicleIcon(driver.vehicle.type, 'w-3.5 h-3.5')}</span>
            <div>
              <p className="text-xs text-gray-700 font-medium">{driver.vehicle.model}</p>
              <p className="text-xs text-gray-500">{driver.vehicle.plate}</p>
            </div>
          </div>
        );
      },
    },
    {
      field: 'rating',
      headerName: 'Rating',
      flex: 0.8,
      minWidth: 90,

      cellRenderer: (p: any) => {
        const driver = p.data as Driver;
        if (!driver) return null;
        return (
          <div className="flex items-center justify-center">
            {driver.rating > 0 ? <DriverRating rating={driver.rating} /> : <span className="text-[11px] text-gray-400">—</span>}
          </div>
        );
      },
    },
    {
      field: 'onTimeRate',
      headerName: 'On-time',
      flex: 0.8,
      minWidth: 80,

      cellRenderer: (p: any) => {
        const driver = p.data as Driver;
        if (!driver) return null;
        return (
          <span className={`text-[11px] font-semibold ${driver.onTimeRate >= 90 ? 'text-emerald-600' : driver.onTimeRate >= 75 ? 'text-amber-600' : 'text-rose-600'}`}>
            {driver.onTimeRate}%
          </span>
        );
      },
    },
    {
      field: 'acceptanceRate',
      headerName: 'Accept',
      flex: 0.8,
      minWidth: 80,

      cellRenderer: (p: any) => {
        const driver = p.data as Driver;
        if (!driver) return null;
        return (
          <span className={`text-[11px] font-semibold ${driver.acceptanceRate >= 80 ? 'text-blue-600' : driver.acceptanceRate >= 60 ? 'text-amber-600' : 'text-rose-600'}`}>
            {driver.acceptanceRate}%
          </span>
        );
      },
    },
    {
      field: 'completedDeliveries',
      headerName: 'Deliveries',
      flex: 0.8,
      minWidth: 90,
      hide: true,

      cellRenderer: (p: any) => {
        const driver = p.data as Driver;
        if (!driver) return null;
        return <span className="text-[11px] font-medium text-gray-700">{driver.completedDeliveries.toLocaleString()}</span>;
      },
    },
    {
      field: 'earnings',
      headerName: 'Earned today',
      flex: 0.8,
      minWidth: 100,
      hide: true,

      cellRenderer: (p: any) => {
        const driver = p.data as Driver;
        if (!driver) return null;
        return <span className="text-[11px] font-semibold text-gray-900">{formatCurrency(driver.earnings.today)}</span>;
      },
      valueGetter: (p: any) => {
        const driver = p.data as Driver;
        return driver ? driver.earnings.today : 0;
      },
    },
    {
      field: 'documents',
      headerName: 'Docs',
      flex: 0.7,
      minWidth: 70,
      hide: true,

      cellRenderer: (p: any) => {
        const driver = p.data as Driver;
        if (!driver) return null;
        const docs = getDocStatus(driver.documents, driver.vehicle?.type);
        // Count = documents submitted, so the badge answers "has this driver
        // sent their paperwork?". Colour carries the review state on top:
        // green once every slot is approved, amber while something is still
        // awaiting review, grey when nothing has arrived yet.
        const tone = docs.verified === docs.total
          ? 'text-emerald-700 bg-emerald-50'
          : docs.submitted > 0
            ? 'text-amber-700 bg-amber-50'
            : 'text-gray-600 bg-gray-100';
        return (
          <span
            className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${tone}`}
            title={`${docs.submitted} of ${docs.total} documents submitted · ${docs.verified} verified`}
          >
            {docs.submitted}/{docs.total}
          </span>
        );
      },
    },
  ];
}
