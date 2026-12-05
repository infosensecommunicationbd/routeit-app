import React, { useState } from 'react';
import { useMapModal } from '../../../../../components/common/MapModalProvider';
import ConfirmDialog from '../../../../../components/common/ConfirmDialog';
import ToggleSwitch from '../../../../../components/common/ToggleSwitch';
import VerificationPill from '../../../../../components/common/VerificationPill';
import type { NotificationPreferences } from '../../../../../services/customers';
import { formatRelativeDate } from '../../components/CustomerColumns';
import { fullName } from '../helpers';
import { tagChipLabel } from '../../../../../components/common/tagCatalog';
import type { ProfileTabProps } from '../types';
import { isUsableCoordinate } from '../../../../../utils/coordinates';

/** Dropoff-workflow value → display label for the Order defaults block. Mirrors
 *  the order wizard's dropoffTypeLabels. */
const DROPOFF_WORKFLOW_LABELS: Record<string, string> = {
  customer: 'Customer handoff',
  reception: 'Reception or front desk',
  safe_drop: 'Leave in safe place',
  call_before_arrival: 'Call before arrival',
};

/** Parse a 'YYYY-MM-DD' date-only string in LOCAL time. `new Date('YYYY-MM-DD')`
 *  parses as UTC midnight, which renders as the previous day in western
 *  timezones — building the Date from its parts keeps the displayed day
 *  correct everywhere. */
const parseLocalDate = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/** A calendar date (date of birth) has no zone: format it in the zone it was built in. */
const formatCalendarDate = (d: Date) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(d);

const ProfileTab: React.FC<ProfileTabProps & { noteError?: string | null }> = ({
  customer,
  noteInput,
  setNoteInput,
  isAddingNote,
  noteError,
  onAddNote,
  onDeleteNote,
  onUpdatePref,
}) => {
  const prefs = customer.notification_preferences;
  const { openLocationViewer } = useMapModal();

  // Notification toggles change what the customer actually receives, so both
  // directions park in a confirm step before onUpdatePref fires.
  const [pendingPref, setPendingPref] = useState<{
    key: keyof NotificationPreferences;
    label: string;
    value: boolean;
  } | null>(null);

  return (
    <div className="space-y-6">
      {/* ----- Top: small info sections flowed across responsive columns.
                These blocks have wildly different heights (Contact has three
                rows, Notifications five, Personal and Tags one each). A CSS
                grid stretches every row to its tallest cell, which left a
                short block like Personal sitting beside Notifications with a
                column of dead space under it — most of the page read as
                empty. Column flow packs each block directly under the last
                one instead, so the height difference costs nothing.
                `break-inside-avoid` keeps a block from being split across a
                column boundary mid-card. ----- */}
      <div className="columns-1 md:columns-2 xl:columns-3 gap-5">
        {/* Contact */}
        <div className="break-inside-avoid mb-5">
          <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Contact</p>
          <div className="space-y-2">
            {customer.phone && (
              <a href={`tel:${customer.phone}`} className="flex items-center gap-2.5 py-2.5 px-3.5 bg-gray-50 rounded-lg border border-gray-100 hover:bg-blue-50 hover:border-[#2548AB]/20 transition-colors group">
                <svg className="w-4 h-4 text-gray-400 shrink-0 group-hover:text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                <span className="text-[13px] text-gray-700 font-medium group-hover:text-[#2548AB] truncate">{customer.phone}</span>
                <VerificationPill verified={!!customer.phone_verified_at} className="ml-auto shrink-0" />
              </a>
            )}
            {customer.email && (
              <a href={`mailto:${customer.email}`} className="flex items-center gap-2.5 py-2.5 px-3.5 bg-gray-50 rounded-lg border border-gray-100 hover:bg-blue-50 hover:border-[#2548AB]/20 transition-colors group">
                <svg className="w-4 h-4 text-gray-400 shrink-0 group-hover:text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                <span className="text-[13px] text-gray-700 font-medium group-hover:text-[#2548AB] truncate">{customer.email}</span>
                <VerificationPill verified={!!customer.email_verified_at} className="ml-auto shrink-0" />
              </a>
            )}
            {customer.phone && (
              <a href={`sms:${customer.phone}`} className="flex items-center gap-2.5 py-2.5 px-3.5 bg-gray-50 rounded-lg border border-gray-100 hover:bg-blue-50 hover:border-[#2548AB]/20 transition-colors group">
                <svg className="w-4 h-4 text-gray-400 shrink-0 group-hover:text-[#2548AB]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                <span className="text-[13px] text-gray-700 font-medium group-hover:text-[#2548AB]">Send SMS</span>
              </a>
            )}
          </div>
        </div>

        {/* Personal details — birthday + marketing opt-in. Both are
            optional fields the merchant captures on Add / Edit and may
            be empty for any given customer. Rendered in a single
            block so the merchant can scan them at a glance. */}
        <div className="break-inside-avoid mb-5">
          <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Personal</p>
          <div className="bg-gray-50 rounded-lg border border-gray-100 divide-y divide-gray-100">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-[12px] font-medium text-gray-700">Date of birth</span>
              </div>
              <span className="text-[12px] text-gray-900">
                {customer.date_of_birth ? formatCalendarDate(parseLocalDate(customer.date_of_birth)) : <span className="text-gray-400 italic">Not shared</span>}
              </span>
            </div>
          </div>
        </div>

        {/* Tags — free-form segments set by merchant staff. Rendered
            as compact chips so the merchant can pattern-scan them
            (VIP, gluten-free, weekly-regular, …). */}
        <div className="break-inside-avoid mb-5">
          <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Tags</p>
          {customer.tags && customer.tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {customer.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full bg-[#2548AB]/10 px-2.5 py-1 text-[11px] font-medium text-[#2548AB]"
                >
                  {tagChipLabel(tag)}
                </span>
              ))}
            </div>
          ) : (
            <div className="bg-gray-50 rounded-lg border border-gray-100 px-3.5 py-2.5">
              <p className="text-[12px] text-gray-400 italic">No tags</p>
            </div>
          )}
        </div>

        {/* Delivery preferences */}
        <div className="break-inside-avoid mb-5">
          <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Notes for driver</p>
          <div className="bg-gray-50 rounded-lg border border-gray-100 px-3.5 py-2.5">
            <p className="text-[12px] text-gray-700 whitespace-pre-wrap">
              {customer.delivery_instructions || <span className="text-gray-400 italic">No special instructions</span>}
            </p>
            <p className="mt-1.5 text-[10px] text-gray-400">Prefilled as the driver note when you create a new order for this customer.</p>
          </div>
        </div>

        {/* Order defaults — the dropoff workflow + proof requirement prefilled
            into a new order for this customer (still editable per order). Mirrors
            the Add-order Customer step fields the merchant can set on Edit. */}
        <div className="break-inside-avoid mb-5">
          <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Order defaults</p>
          <div className="bg-gray-50 rounded-lg border border-gray-100 px-3.5 py-2.5 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] text-gray-400">Dropoff workflow</p>
              <p className="text-[12px] text-gray-700 mt-0.5">{DROPOFF_WORKFLOW_LABELS[customer.default_dropoff_workflow ?? 'customer'] ?? 'Customer handoff'}</p>
            </div>
            <div>
              <p className="text-[10px] text-gray-400">Proof of delivery</p>
              <p className="text-[12px] text-gray-700 mt-0.5">{customer.default_proof_required === false ? 'Not required' : 'Required'}</p>
            </div>
          </div>
          <p className="mt-1.5 text-[10px] text-gray-400">Prefilled when you create a new order for this customer.</p>
        </div>

        {/* Notifications */}
        <div className="break-inside-avoid mb-5">
          <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Notifications</p>
          <div className="bg-gray-50 rounded-lg border border-gray-100 divide-y divide-gray-100">
            {([
              // Push is the only channel with a real customer-addressed
              // sender behind it (FCM via PushDispatchService). The email,
              // SMS, WhatsApp and Telegram toggles that used to sit here
              // were dead switches: nothing ever sent a customer a
              // notification on those channels (the WhatsApp/Telegram
              // senders address the MERCHANT's own number/chat, and no SMS
              // sender exists at all). Removed per reviewer round 2,
              // item 44. The preference keys themselves stay in the API
              // payload and stored rows — only the toggles are gone.
              { key: 'push' as const, label: 'Push', desc: 'Real-time mobile alerts' },
            ]).map(({ key, label, desc }) => {
              const isOn = !!prefs[key];
              return (
                <div key={key} className="flex items-center justify-between px-3.5 py-2.5">
                  <div>
                    <p className="text-[12px] font-medium text-gray-700">{label}</p>
                    <p className="text-[11px] text-gray-500">{desc}</p>
                  </div>
                  <ToggleSwitch
                    checked={isOn}
                    onChange={(v) => setPendingPref({ key, label, value: v })}
                    label={label}
                  />
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* ----- Bottom: saved addresses, full width -----
                This used to be a two-column grid holding addresses on the left
                and a Notes memo on the right. The Notes box was removed (see
                below) but the two-column wrapper stayed, so the addresses were
                pinned to half the page and the entire right half rendered
                permanently blank. The cards now tile across the full width.

                The separate "Notes" memo that used to sit on the right is gone
                for good: a customer keeps a single note, the driver-facing one
                ("Notes for driver" above) that prefills the add-order note, and
                two note boxes on one page read as duplicates. ----- */}
      <div>
        <p className="text-[10px] font-semibold tracking-wider text-gray-400 mb-2.5">Saved addresses</p>
        {(customer.addresses ?? []).length === 0 ? (
          <div className="bg-gray-50 rounded-lg border border-dashed border-gray-200 p-6 text-center">
            <svg className="w-8 h-8 text-gray-300 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            <p className="text-[12px] text-gray-500 font-medium">No addresses saved</p>
            <p className="text-[11px] text-gray-400 mt-0.5">Use “Edit customer” to add one.</p>
          </div>
        ) : (
          /* Tiled rather than stacked — a customer with two or three saved
             addresses previously produced three near-empty full-width rows. */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
            {(customer.addresses ?? []).map((addr) => (
              <div key={addr.id} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[12px] font-semibold text-gray-900">{addr.label}</span>
                    {addr.is_default && (
                      <span className="text-[10px] font-semibold text-[#2548AB] bg-blue-50 px-1.5 py-0.5 rounded-full border border-blue-200">
                        Default
                      </span>
                    )}
                    {addr.is_billing && (
                      <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200">
                        Billing
                      </span>
                    )}
                  </div>
                </div>
                <div className="px-4 pb-3">
                  <p className="text-[12px] text-gray-700 break-words">{addr.street}</p>
                  {(addr.city || addr.state || addr.postal_code) && (
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {[addr.city, addr.state, addr.postal_code].filter(Boolean).join(', ')}
                    </p>
                  )}
                  {addr.country && <p className="text-[11px] text-gray-500">{addr.country}</p>}
                  {/* Contact details on the address — same fields the
                      customer's own "My addresses" page shows. */}
                  {(addr.phone || addr.email) && (
                    <p className="text-[11px] text-gray-500 mt-0.5 break-words">
                      {[addr.phone, addr.email].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                {isUsableCoordinate(addr.latitude, addr.longitude) && (
                  <div className="px-4 pb-3">
                    <button
                      type="button"
                      onClick={() => openLocationViewer({
                        lat: addr.latitude!,
                        lng: addr.longitude!,
                        address: [addr.street, addr.city, addr.state, addr.postal_code, addr.country].filter(Boolean).join(', '),
                        title: `${fullName(customer)} · ${addr.label}`,
                      })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-gray-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      View on map
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!pendingPref}
        variant={pendingPref?.value ? 'primary' : 'danger'}
        title={pendingPref
          ? `Turn ${pendingPref.value ? 'on' : 'off'} ${
              // Sentence case mid-sentence — acronyms/brands (SMS, WhatsApp,
              // Telegram) keep their capitals, plain words lowercase.
              pendingPref.label === 'Email' || pendingPref.label === 'Push'
                ? pendingPref.label.toLowerCase()
                : pendingPref.label
            } notifications?`
          : ''}
        message={pendingPref?.value
          ? 'The customer will start receiving order updates on this channel.'
          : 'The customer will stop receiving order updates on this channel.'}
        confirmLabel={pendingPref?.value ? 'Turn on' : 'Turn off'}
        onConfirm={() => {
          if (pendingPref) void onUpdatePref(pendingPref.key, pendingPref.value);
          setPendingPref(null);
        }}
        onCancel={() => setPendingPref(null)}
      />
    </div>
  );
};

export default ProfileTab;
