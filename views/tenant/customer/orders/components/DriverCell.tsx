import React from 'react';
import { useNavigate } from 'react-router-dom';
import ProfileAvatar from '../../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../../components/common/DriverRating';
import type { CustomerDriverInfo } from '../../orderData';

interface DriverCellProps {
  driver: string | null;
  driverInfo?: CustomerDriverInfo | null;
  /** Hide the vehicle/plate subline (e.g. in tight card layouts). */
  hideVehicle?: boolean;
  /** Store-pickup orders have no delivery leg, so a driver is never assigned.
   *  Render an explicit "N/A" instead of the "Assigning…" hint, which would
   *  wrongly imply a driver is still being found. */
  isStorePickup?: boolean;
  /** Order status. Drafts and cancelled / failed orders show a dash, not
   *  "Assigning…". */
  status?: string | null;
}

const NO_DRIVER_STATUSES: ReadonlySet<string> = new Set(['draft', 'cancelled', 'failed']);

/** Sentence-case a snake/space vehicle label: "cargo_bike" -> "Cargo bike". */
export const formatVehicle = (v: string) =>
  v.replace(/_/g, ' ').replace(/^\s*./, (c) => c.toUpperCase());

/**
 * Compact driver identity used in the My orders table + cards. Shows the
 * driver's photo (falls back to initials via ProfileAvatar), name, an
 * amber star rating chip, and the vehicle + plate as a muted subline —
 * the same fields the order-detail driver card renders, so the list and
 * detail read consistently. Falls back to an "Assigning…" hint when no
 * driver is assigned yet.
 */
export const DriverCell: React.FC<DriverCellProps> = ({ driver, driverInfo, hideVehicle, isStorePickup, status }) => {
  const navigate = useNavigate();
  const name = driverInfo?.name ?? driver;
  if (!name) {
    // Store pickup never gets a driver — say so plainly rather than implying
    // one is still being assigned.
    if (isStorePickup) {
      return (
        // Opt out of the global sentence-case DOM pass, which would lowercase
        // the trailing "A" ("N/A" → "N/a").
        <span
          className="text-[11px] text-gray-400 dark:text-slate-500"
          title="Store pickup — no driver needed"
          data-no-sentence-case="true"
        >
          N/A
        </span>
      );
    }
    // A draft was never dispatched and a cancelled / failed order never will
    // be — "Assigning…" would promise a driver that is not coming.
    if (status && NO_DRIVER_STATUSES.has(status)) {
      return <span className="text-[11px] text-gray-400 dark:text-slate-500" aria-label="No driver">—</span>;
    }
    return <span className="text-[11px] italic text-gray-400 dark:text-slate-500">Assigning…</span>;
  }

  const driverId = driverInfo?.id ?? null;

  const inner = (
    <>
      <ProfileAvatar name={name} avatar={driverInfo?.avatarUrl ?? null} size="xs" />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span
            className={`truncate text-[13px] text-gray-700 dark:text-slate-200 ${
              driverId != null ? 'group-hover:text-[#2548AB] group-hover:underline' : ''
            }`}
          >
            {name}
          </span>
          {driverInfo?.rating != null && driverInfo.rating > 0 && (
            <DriverRating rating={driverInfo.rating} className="shrink-0" />
          )}
        </div>
        {!hideVehicle && driverInfo?.vehicle && (
          <span className="block truncate text-[11px] text-gray-400 dark:text-slate-500">
            <span>{formatVehicle(driverInfo.vehicle)}</span>
            {driverInfo.plate && <span className="font-mono"> · {driverInfo.plate}</span>}
          </span>
        )}
      </div>
    </>
  );

  // When the driver id is known, the whole cell is a button that opens the
  // customer driver-profile page. stopPropagation so it doesn't also trigger
  // the row's open-order click. Falls back to a static cell pre-assignment.
  if (driverId == null) {
    return <div className="flex min-w-0 items-center gap-2">{inner}</div>;
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        navigate(`/customer/dashboard/drivers/${driverId}`);
      }}
      title={`View ${name}'s profile`}
      className="group -mx-1 flex min-w-0 items-center gap-2 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-slate-800/60"
    >
      {inner}
    </button>
  );
};

export default DriverCell;
