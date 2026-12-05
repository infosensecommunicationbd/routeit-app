import React from 'react';
import { useMapModal } from '../../../../../components/common/MapModalProvider';
import VerificationPill from '../../../../../components/common/VerificationPill';
import CopyButton from '../../../../../components/common/CopyButton';
import DriverBranchCard from '../../components/DriverBranchCard';
import { getFuelLabel, getVehicleIcon, getVehicleLabel } from '../../components/DriverHelpers';
import type { ApiDriver } from '../../../../../services/drivers';
import { formatDate, formatRelative } from '../formatters';
import { isUsableCoordinate } from '../../../../../utils/coordinates';

interface ProfileTabProps {
  driver: ApiDriver;
  driverId: number;
  /** Fired with a whole refreshed driver (branch save / request decision). */
  onDriverReplaced?: (driver: ApiDriver) => void;
}

const ProfileTab: React.FC<ProfileTabProps> = ({ driver, driverId, onDriverReplaced }) => {
  const home = {
    address: driver.home_address ?? driver.default_address ?? null,
    lat: driver.home_latitude ?? driver.default_latitude ?? null,
    lng: driver.home_longitude ?? driver.default_longitude ?? null,
  };

  return (
    <div className="space-y-5">
      {/* Profile facts only, in three balanced columns — everything the
          merchant reviews or decides (verification, vehicle approval, photos,
          documents) lives on the Verification tab. */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1 space-y-5">
          <ContactSection
            email={driver.email}
            phone={driver.phone}
            emailVerified={!!driver.email_verified_at}
            phoneVerified={!!driver.phone_verified_at}
          />
          {/* PerformanceSection removed - the hero card at the top of the
              page already shows Rating / Deliveries / On-time / Acceptance,
              so the circular-progress duplicate was redundant. */}
          <EmergencyContactSection name={driver.emergency_contact_name} phone={driver.emergency_contact_phone} />
          <VehicleSection driver={driver} />
        </div>

        <div className="lg:col-span-1 space-y-5">
          <HomeLocationSection driverName={driver.name} address={home.address} lat={home.lat} lng={home.lng} />
          {/* Branch assignment + the driver's own request to move. Hidden for
              single-branch tenants. */}
          <DriverBranchCard driver={driver} driverId={driverId} onUpdated={onDriverReplaced} />
          <DispatcherNotesSection notes={driver.dispatcher_notes} />
        </div>

        <div className="lg:col-span-1 space-y-5">
          <ZonesSection zones={driver.zones} />
          <TagsSection tags={driver.tags} />
          <MetaSection driver={driver} />
        </div>
      </div>
    </div>
  );
};

/* The customer detail page has carried these pills for a while; the driver
   page didn't, so a merchant had no way to see whether a driver's email or
   phone was confirmed. That mattered more once merchant-created drivers
   stopped being auto-verified — most drivers now legitimately start
   unverified, and the merchant needs to see it. */
const ContactSection: React.FC<{
  email: string | null;
  phone: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
}> = ({ email, phone, emailVerified, phoneVerified }) => (
  <div>
    <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Contact</p>
    <div className="space-y-2">
      {phone && (
        <ContactRow href={`tel:${phone}`} label={phone} verified={phoneVerified} copyValue={phone} copyLabel="Copy phone number">
          <svg className="w-4 h-4 text-gray-400 shrink-0 group-hover:text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
        </ContactRow>
      )}
      {email && (
        <ContactRow href={`mailto:${email}`} label={email} verified={emailVerified} copyValue={email} copyLabel="Copy email address">
          <svg className="w-4 h-4 text-gray-400 shrink-0 group-hover:text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
        </ContactRow>
      )}
      {phone && (
        <ContactRow href={`sms:${phone}`} label="Send SMS">
          <svg className="w-4 h-4 text-gray-400 shrink-0 group-hover:text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
        </ContactRow>
      )}
    </div>
  </div>
);

const ContactRow: React.FC<{
  href: string;
  label: string;
  /** Omitted for action rows like "Send SMS", which aren't identifiers. */
  verified?: boolean;
  /** When set, a copy button lifts this value to the clipboard. The row is a
   *  tel:/mailto: link, so dragging to select the text used to fire the link
   *  instead — the button is the reliable way to copy it. */
  copyValue?: string;
  copyLabel?: string;
  children: React.ReactNode;
}> = ({ href, label, verified, copyValue, copyLabel, children }) => (
  // The link and the copy button are siblings — a button nested inside an
  // <a> is invalid HTML and reads as part of the link to screen readers.
  <div className="flex items-center gap-2 py-2.5 px-3.5 bg-gray-50 rounded-lg border border-gray-100 hover:bg-blue-50 hover:border-[#2548AB]/20 transition-colors group">
    <a href={href} className="flex min-w-0 flex-1 items-center gap-2.5">
      {children}
      <span className="text-[13px] text-gray-700 font-medium group-hover:text-[#2548AB] truncate">{label}</span>
      {/* The pill says whether THIS contact channel is confirmed — not the
          driver's merchant verification, which the list's badge shows. */}
      {verified !== undefined && (
        <span
          className="ml-auto shrink-0"
          title={`${href.startsWith('mailto:') ? 'Email address' : 'Phone number'} ${verified ? 'confirmed' : 'not confirmed'} by the driver`}
        >
          <VerificationPill verified={verified} />
        </span>
      )}
    </a>
    {copyValue && <CopyButton value={copyValue} label={copyLabel ?? 'Copy'} className="shrink-0" />}
  </div>
);

const VehicleSection: React.FC<{ driver: ApiDriver }> = ({ driver }) => {
  const v = driver.vehicle;
  // Full spec line the driver keyed in from their portal — the same record
  // their Vehicle tab shows, so both sides read one vehicle.
  const specChips = [
    v.make && `Make: ${v.make}`,
    v.year && `Year: ${v.year}`,
    v.color && `Color: ${v.color}`,
    v.fuel_type && `Fuel: ${getFuelLabel(v.fuel_type)}`,
  ].filter(Boolean) as string[];
  const insuranceExpiry = driver.vehicle_insurance_expiry ? new Date(driver.vehicle_insurance_expiry) : null;
  const insuranceExpired = insuranceExpiry != null && !Number.isNaN(insuranceExpiry.getTime()) && insuranceExpiry.getTime() < Date.now();
  return (
    <div>
      <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Vehicle</p>
      <div className="bg-gray-50 rounded-lg border border-gray-100 p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center border border-gray-200 text-gray-500">
            {getVehicleIcon(v.type, 'w-5 h-5')}
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-gray-900 truncate">{v.model || 'No model on file'}</p>
            <p className="text-[11px] text-gray-500">{getVehicleLabel(v.type)}{v.plate ? ` · ${v.plate}` : ''}</p>
          </div>
        </div>
        {specChips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {specChips.map((chip) => (
              <span key={chip} className="inline-flex items-center text-[10px] font-medium rounded-full border border-gray-200 bg-white text-gray-600 px-2 py-[2px]">
                {chip}
              </span>
            ))}
          </div>
        )}
        {(driver.vehicle_insurance_policy || driver.vehicle_insurance_expiry) && (
          <div className="mt-3 pt-3 border-t border-gray-200/70 text-[11px] text-gray-600 space-y-1">
            {driver.vehicle_insurance_policy && (
              <p>Insurance policy: <span className="font-semibold text-gray-800">{driver.vehicle_insurance_policy}</span></p>
            )}
            {driver.vehicle_insurance_expiry && (
              <p className={insuranceExpired ? 'text-rose-600 font-semibold' : ''}>
                {insuranceExpired ? 'Insurance expired ' : 'Insurance expires '}
                {insuranceExpiry && !Number.isNaN(insuranceExpiry.getTime()) ? formatDate(insuranceExpiry) : driver.vehicle_insurance_expiry}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// Emergency contact the driver keyed in from their portal — read-only here so
// dispatch can reach someone when the driver is unreachable mid-route. Hidden
// when the driver hasn't provided one.
const EmergencyContactSection: React.FC<{ name?: string | null; phone?: string | null }> = ({ name, phone }) => {
  if (!name?.trim() && !phone?.trim()) return null;
  return (
    <div>
      <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Emergency contact</p>
      <div className="bg-gray-50 rounded-lg border border-gray-100 p-4 flex items-center gap-3">
        <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center border border-gray-200 text-rose-500 shrink-0">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
        </div>
        <div className="min-w-0">
          {name?.trim() && <p className="text-[13px] font-semibold text-gray-900 truncate">{name}</p>}
          {phone?.trim() && (
            <span className="flex items-center gap-1">
              <a href={`tel:${phone}`} className="text-[11px] text-[#2548AB] hover:underline font-medium">{phone}</a>
              <CopyButton value={phone} label="Copy emergency contact phone" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

// Merchant-assigned delivery zones — the same list the driver sees on their
// dashboard greeting, so both sides agree on coverage. Hidden when none.
const ZonesSection: React.FC<{ zones?: string[] | null }> = ({ zones }) => {
  const list = (zones ?? []).filter(Boolean);
  if (!list.length) return null;
  return (
    <div>
      <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Delivery zones</p>
      <div className="flex flex-wrap gap-2">
        {list.map((zone) => (
          <span key={zone} className="inline-flex items-center text-[11px] bg-[#2548AB]/10 text-[#2548AB] px-3 py-1.5 rounded-lg font-medium border border-[#2548AB]/15">
            {zone}
          </span>
        ))}
      </div>
    </div>
  );
};

const HomeLocationSection: React.FC<{ driverName: string; address: string | null; lat: number | null; lng: number | null }> = ({ driverName, address, lat: rawLat, lng: rawLng }) => {
  const { openLocationViewer } = useMapModal();
  // A 0,0 home never got geocoded. Drop it here so the coordinate line and the
  // "View on map" button disappear together — a map centred on open water with
  // no pin reads as a broken page, an address-only card reads as the truth.
  const pinned = isUsableCoordinate(rawLat, rawLng);
  const lat = pinned ? rawLat : null;
  const lng = pinned ? rawLng : null;
  return (
    <div>
      <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Home location</p>
      {address || lat != null ? (
        <div className="bg-white rounded-xl border border-gray-100 p-4 dark:bg-slate-800/60 dark:border-slate-700">
          <div className="flex items-start gap-2.5">
            <svg className="w-4 h-4 text-gray-400 shrink-0 mt-0.5 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-gray-700 break-words dark:text-slate-200">
                {address || `${lat?.toFixed(5)}, ${lng?.toFixed(5)}`}
              </p>
              {lat != null && lng != null && (
                <p className="text-[10px] text-gray-400 mt-0.5 dark:text-slate-500">{lat.toFixed(5)}, {lng.toFixed(5)}</p>
              )}
            </div>
          </div>
          {lat != null && lng != null && (
            <button
              type="button"
              onClick={() => openLocationViewer({
                lat,
                lng,
                address: address ?? undefined,
                title: `${driverName} · home`,
              })}
              className="mt-3 text-[11px] font-semibold text-[#2548AB] hover:text-[#1e3d8f] transition-colors inline-flex items-center gap-1 dark:text-blue-300 dark:hover:text-blue-200"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
              View on map
            </button>
          )}
        </div>
      ) : (
        <div className="bg-gray-50 rounded-lg border border-dashed border-gray-200 p-6 text-center dark:bg-slate-800/60 dark:border-slate-700">
          <svg className="w-8 h-8 text-gray-300 mx-auto mb-2 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          <p className="text-[12px] text-gray-500 font-medium dark:text-slate-300">No home location set</p>
          <p className="text-[11px] text-gray-400 mt-0.5 dark:text-slate-500">Use “Edit driver” to pin one.</p>
        </div>
      )}
    </div>
  );
};

// Internal-only dispatcher notes — merchant dashboard, never shown to the
// driver. Hidden entirely when there's nothing on file.
const DispatcherNotesSection: React.FC<{ notes?: string | null }> = ({ notes }) => {
  if (!notes?.trim()) return null;
  return (
    <div>
      <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Dispatcher notes</p>
      <div className="bg-amber-50 rounded-lg border border-amber-100 p-4">
        <p className="text-[12px] text-gray-700 whitespace-pre-wrap break-words">{notes}</p>
      </div>
    </div>
  );
};

const TagsSection: React.FC<{ tags?: string[] | null }> = ({ tags }) => {
  if (!tags?.length) return null;
  return (
    <div>
      <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Tags</p>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span key={tag} className="inline-flex items-center text-[11px] bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg font-medium border border-blue-100">
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
};

const MetaSection: React.FC<{ driver: ApiDriver }> = ({ driver }) => (
  <div>
    <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Meta</p>
    <div className="bg-gray-50 rounded-lg border border-gray-100 divide-y divide-gray-100 text-[12px] dark:bg-slate-800/60 dark:border-slate-700 dark:divide-slate-700">
      <MetaRow label="Avg working hours" value={`${driver.avg_working_hours} hrs/day`} />
      <MetaRow label="Active orders" value={String(driver.active_orders)} />
      <MetaRow label="Open tickets" value={String(driver.unresolved_tickets)} valueClass={driver.unresolved_tickets > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-gray-800 dark:text-slate-100'} />
      <MetaRow label="Last active" value={driver.last_active_date ? formatRelative(new Date(driver.last_active_date)) : '-'} />
      <MetaRow label="Joined" value={driver.joined_date ? formatDate(new Date(driver.joined_date)) : '—'} />
    </div>
  </div>
);

const MetaRow: React.FC<{ label: string; value: string; valueClass?: string }> = ({ label, value, valueClass = 'text-gray-800 dark:text-slate-100' }) => (
  <div className="flex items-center justify-between px-3.5 py-2.5">
    <span className="text-gray-500 dark:text-slate-400">{label}</span>
    <span className={`font-semibold ${valueClass}`}>{value}</span>
  </div>
);

export default ProfileTab;
