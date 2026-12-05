import React from 'react';
import ProfileAvatar from '../../../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../../../components/common/DriverRating';
import AssignDriverButton from '../../../../../../components/common/AssignDriverButton';
import CallAndChatActions from '../../../../../tenant/chat/CallAndChatActions';
import { driverStatusDotClass } from '../../../../../../services/driverStatus';
import type { DummyOrder, AvailableDriver } from '../../../types';
import { isStorePickupOrder } from '../../../fulfillment';

interface DriverCardProps {
  order: DummyOrder;
  dummyDrivers: AvailableDriver[];
  /** Omitted when the role cannot assign drivers — the buttons are hidden. */
  onAssignDriver?: (order: DummyOrder) => void;
  goToDriver: (driverId: string | number) => void;
}

export const DriverCard: React.FC<DriverCardProps> = ({ order, dummyDrivers, onAssignDriver, goToDriver }) => {
  // Store pickup is collected at the store — there's no driver to assign, so
  // we show a settled state instead of the "Assign driver" CTA.
  if (isStorePickupOrder(order) && !order.driver) {
    return (
      <div className="bg-emerald-50 rounded-xl p-3">
        <p className="text-[10px] font-semibold text-emerald-600 tracking-wider mb-2">Fulfillment</p>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5L12 3l9 6.5M5 10v9a1 1 0 001 1h12a1 1 0 001-1v-9" /><path strokeLinecap="round" strokeLinejoin="round" d="M9 20v-6h6v6" /></svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-gray-900">Store pickup</p>
            <p className="text-[10px] text-gray-500 mt-0.5">No driver — collected at the store</p>
          </div>
        </div>
      </div>
    );
  }
  // Genuinely unassigned — show the empty state with the
  // "Assign driver" CTA.
  if (!order.driver) {
    return (
      <div className="bg-gray-50 rounded-xl p-3">
        <p className="text-[10px] font-semibold text-gray-400 tracking-wider mb-2">Driver</p>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
          </div>
          <div>
            <p className="text-[11px] text-gray-500">Not assigned</p>
            {/* Drafts must not offer assignment — assigning silently flipped
                the draft to a live 'assigned' order, skipping every publish
                side-effect (stock, dispatch, notifications). Publish first. */}
            {onAssignDriver && order.status !== 'delivered' && order.status !== 'cancelled' && order.status !== 'draft' && (
              <AssignDriverButton variant="card" onClick={() => onAssignDriver(order)} className="mt-0.5" />
            )}
            {order.status === 'draft' && (
              <p className="mt-0.5 text-[10px] text-gray-400">Publish the draft to assign a driver.</p>
            )}
          </div>
        </div>
      </div>
    );
  }
  // Look up the driver's full record (vehicle / rating /
  // online status) from the local roster. When the order's
  // driver isn't in the roster (different tenant scope, API
  // pagination, demo data drift), we still want to render
  // the assigned name + avatar — the previous code fell
  // through to "Not assigned" which wrongly suggested the
  // order had no driver.
  const fullDriver = dummyDrivers.find(d => d.id === order.driver!.id);
  const driverName = fullDriver?.name ?? order.driver.name;
  const driverAvatar = fullDriver?.avatar ?? order.driver.avatar;
  // Roster first, then the presence the order payload carries (drivers
  // outside the assignable roster otherwise always read offline-gray).
  const driverStatus = fullDriver?.status ?? order.driver.status;
  const statusColor = driverStatusDotClass(driverStatus);
  // Reassign is gated on the order still being active — once
  // it's delivered or cancelled the driver is locked in for the
  // historical record.
  const canReassign = order.status !== 'delivered' && order.status !== 'cancelled';
  return (
    <div onClick={() => goToDriver(order.driver!.id)} className="bg-gray-50 rounded-xl p-3 cursor-pointer hover:bg-gray-100 transition-colors group">
      <p className="text-[10px] font-semibold text-gray-400 tracking-wider mb-2">Driver</p>
      <div className="flex items-center gap-2">
        <div className="relative shrink-0">
          <ProfileAvatar name={driverName} avatar={driverAvatar} size="sm" />
          {fullDriver && (
            <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-gray-50 ${statusColor}`} />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold text-gray-900 truncate group-hover:text-[#2548AB]" data-no-sentence-case="true">{driverName}</p>
          <p className="text-[10px] text-gray-500 truncate">{fullDriver?.vehicle ?? 'Assigned'}</p>
        </div>
        {canReassign && onAssignDriver && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onAssignDriver(order); }}
            className="shrink-0 rounded-md border border-[#2548AB]/20 bg-white px-2 py-1 text-[10px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/5"
            title="Pick a different driver for this order"
          >
            Reassign
          </button>
        )}
      </div>
      {fullDriver && (
        <div className="flex items-center gap-3 mt-2 pt-2 border-t border-gray-200/50 text-[10px] text-gray-500">
          <DriverRating rating={fullDriver.rating} />
          <span>{fullDriver.onTimeRate}%</span>
          <span>{fullDriver.activeOrders} active</span>
        </div>
      )}
      {/* Call + Message the driver — the Message button opens THIS order's
          merchant ↔ driver dispatch thread, so the history shown is only this
          order's conversation (the driver detail page lists all of them).
          stopPropagation keeps the buttons from triggering the card's
          navigate-to-driver click. */}
      {/* No point calling or messaging about an order that was cancelled or
          failed — the thread is closed and the driver is off the job. */}
      {Number.isFinite(Number(order.driver.id)) && order.status !== 'cancelled' && order.status !== 'failed' && (
        <div className="mt-2 pt-2 border-t border-gray-200/50" onClick={(e) => e.stopPropagation()}>
          <CallAndChatActions
            orderId={Number(order.id)}
            role="merchant"
            thread="dispatch"
            phoneNumber={fullDriver?.phone ?? null}
            counterpartName={driverName}
            orderNumber={order.orderNumber}
            calleeRole="driver"
            avatarUrl={driverAvatar ?? null}
            variant="compact"
          />
        </div>
      )}
      {/* The review THIS customer left for this delivery — distinct from the
          driver's aggregate rating above. Only shows once a review exists. */}
      {order.deliveryReview && (
        <div
          className="mt-2 pt-2 border-t border-gray-200/50"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold text-gray-400 tracking-wider">Order review</p>
            <span className="inline-flex items-center gap-0.5" aria-label={`${order.deliveryReview.rating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <svg key={n} width={11} height={11} viewBox="0 0 20 20" className={n <= Math.round(order.deliveryReview!.rating) ? 'text-amber-400' : 'text-gray-200'} fill="currentColor" aria-hidden="true">
                  <path d="M10 1.5l2.6 5.27 5.82.85-4.21 4.1.99 5.79L10 14.77l-5.2 2.73.99-5.79L1.58 7.62l5.82-.85L10 1.5z" />
                </svg>
              ))}
            </span>
          </div>
          {order.deliveryReview.comment && (
            <p className="mt-1 text-[11px] text-gray-700">{order.deliveryReview.comment}</p>
          )}
          {order.deliveryReview.tags.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {order.deliveryReview.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-medium text-gray-600 ring-1 ring-gray-200">{tag}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
