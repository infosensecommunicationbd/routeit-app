import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatAddressString, type AddressData } from '../../../../components/common/AddressFields';
import { readScopedDarkMode } from '../../../../utils/dashboardDarkMode';
import {
  createCustomer,
  createCustomerAddress,
  uploadCustomerAvatar,
} from '../../../../services/customers';
import { inputClass, labelClass, initialForm } from './addCustomer/constants';
import { newAddress, resolveLabel } from './addCustomer/helpers';
import { findDuplicateAddressLabels } from '../addressLabels';
import type { AddCustomerModalProps, DraftAddress } from './addCustomer/types';
import { ErrorBanner } from './addCustomer/components/ErrorBanner';
import { isValidEmail } from '../../../../utils/validation';
import ModalOverlay from '../../../../components/common/ModalOverlay';
import { IdentitySection } from './addCustomer/components/IdentitySection';
import { AddressList } from './addCustomer/components/AddressList';
import { OptionalDetails } from './addCustomer/components/OptionalDetails';

export const AddCustomerModal: React.FC<AddCustomerModalProps> = ({
  showAddModal,
  setShowAddModal,
  onCustomerCreated,
}) => {
  const [form, setForm] = useState(initialForm);
  const [addresses, setAddresses] = useState<DraftAddress[]>([newAddress(true)]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Synchronous re-entry guard. The `isSubmitting` state + disabled button can't
  // stop a same-tick double-click (the second click's handler closure still sees
  // the stale `false`, and the browser can fire it before React paints the
  // disabled state) — which is how the merchant created two identical customers.
  // A ref is read/written synchronously, so the second call returns immediately.
  const submittingRef = useRef(false);
  const [submitError, setSubmitError] = useState('');
  // Non-fatal follow-up failures (photo / addresses) are surfaced through this
  // toast AFTER the modal closes. The customer already exists and the list is
  // already updated, so keeping the modal open just to retry those steps risks
  // a confusing second createCustomer call — we close and report instead.
  const [partialToast, setPartialToast] = useState<string | null>(null);
  const [touchedName, setTouchedName] = useState({ firstName: false, lastName: false });
  const [touchedPassword, setTouchedPassword] = useState({ password: false, confirm: false });
  /** Optional fields live behind a collapse so the merchant who just
   *  wants to add a name + phone doesn't scroll past birthday / tag
   *  inputs that don't apply. Collapsed by default; opens when the
   *  merchant clicks the header. */
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  // Self-portal to document.body so the modal's fixed overlay is always sized
  // and centred against the viewport — not against a transformed dashboard
  // ancestor, which is what made the inline (Customers page) render narrower
  // than the order-wizard one that was already portaled. Portaling escapes the
  // dashboard's `.dark-mode` root, so we re-establish the scope here (merchant
  // module) or the modal's `dark:` classes wouldn't resolve. Recomputed when the
  // modal opens so a dark-mode toggle taken while it's closed is reflected.
  const isDark = useMemo(() => {
    let userId: number | null = null;
    try {
      userId = (JSON.parse(localStorage.getItem('routeit_auth_user') || '{}') as { id?: number }).id ?? null;
    } catch { /* ignore */ }
    return readScopedDarkMode('merchant', userId);
  }, [showAddModal]);
  const renderPortaled = (node: React.ReactNode): React.ReactNode =>
    typeof document !== 'undefined'
      ? createPortal(<div className={isDark ? 'dark-mode' : ''}>{node}</div>, document.body)
      : node;

  // Auto-dismiss the follow-up-failure toast so it doesn't linger forever, but
  // give the merchant long enough to read which step (photo / address) failed.
  useEffect(() => {
    if (!partialToast) return;
    const t = setTimeout(() => setPartialToast(null), 9000);
    return () => clearTimeout(t);
  }, [partialToast]);

  const reset = () => {
    setForm(initialForm);
    setAddresses([newAddress(true)]);
    setSubmitError('');
    setTouchedName({ firstName: false, lastName: false });
    setTouchedPassword({ password: false, confirm: false });
  };

  const handleClose = () => {
    setShowAddModal(false);
    reset();
  };

  /* -------- validation -------- */
  // The password is OPTIONAL on create — the preferred path is to email the
  // customer a setup link (see the invite checkbox) so they choose their own.
  // We only validate the field when the merchant actually typed something.
  // Mirrors the backend rule in CustomerController::store — min 8, at least
  // one letter and one number, no whitespace.
  const hasPassword = form.password.length > 0 || form.passwordConfirm.length > 0;
  const passwordOk =
    !hasPassword || (
      form.password.length >= 8 &&
      /[A-Za-z]/.test(form.password) &&
      /[0-9]/.test(form.password) &&
      !/\s/.test(form.password)
    );
  const passwordsMatch = !hasPassword || form.password === form.passwordConfirm;

  const errors = (() => {
    const e: {
      firstName?: string;
      lastName?: string;
      contact?: string;
      email?: string;
      password?: string;
      passwordConfirm?: string;
      addresses?: Record<string, string>;
      /** Keyed by address row key, like `addresses` — but rendered against the
       *  Label field rather than the map address. */
      addressLabels?: Record<string, string>;
    } = {};
    if (!form.firstName.trim()) e.firstName = 'First name is required.';
    if (!form.lastName.trim()) e.lastName = 'Last name is required.';
    if (!form.email.trim() && !form.phone.trim()) e.contact = 'Either email or phone is required';
    // Same rule the Add Driver dialog applies, so the server's 422 is never
    // the first thing to tell the merchant the address cannot be delivered to.
    if (form.email.trim() && !isValidEmail(form.email.trim())) e.email = 'Enter a valid email address.';
    if (!passwordOk) e.password = 'Password must be at least 8 characters and include a letter and a number.';
    if (!passwordsMatch) {
      e.passwordConfirm = form.password && !form.passwordConfirm
        ? 'Re-enter the password to confirm it.'
        : 'Passwords do not match.';
    }
    const addrErrs: Record<string, string> = {};
    addresses.forEach((a) => {
      const v = a.value;
      const anyFilled = v.street.trim() || v.city.trim() || v.state.trim() || v.postalCode.trim() || v.latitude !== null;
      // The street line is merged into the single "Map address" field (see
      // AddressInput) — there is no field labeled "Street", so the error must
      // name the field the user actually sees, or they hunt for a phantom input.
      if (anyFilled && !v.street.trim()) addrErrs[a.key] = 'Map address is required';
    });
    if (Object.keys(addrErrs).length > 0) e.addresses = addrErrs;

    // Label collisions are checked only across the rows that will actually be
    // persisted (same `street.trim()` gate handleCreate uses to pick them), so
    // a freshly added blank row — which defaults to "Home" — doesn't show an
    // error before the merchant has typed anything into it.
    const labelErrs = findDuplicateAddressLabels(
      addresses
        .filter((a) => a.value.street.trim())
        .map((a) => ({ key: a.key, label: resolveLabel(a) })),
    );
    if (Object.keys(labelErrs).length > 0) e.addressLabels = labelErrs;
    return e;
  })();

  const isValid =
    !errors.firstName &&
    !errors.lastName &&
    !errors.contact &&
    !errors.email &&
    !errors.password &&
    !errors.passwordConfirm &&
    !errors.addresses &&
    !errors.addressLabels;

  const handleCreate = async () => {
    if (!isValid) return;
    // Synchronous guard — bail if a create is already in flight. Must run before
    // any await/setState so a rapid second click can't slip through.
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError('');
    try {
      // Pick the marked-default address (or the first non-empty one) as the
      // legacy single-line address sent on the create payload — keeps the
      // existing customer record's `address` field populated for surfaces
      // that haven't moved to the addresses[] relation yet.
      const defaultAddr =
        addresses.find((a) => a.isDefault && a.value.street.trim()) ||
        addresses.find((a) => a.value.street.trim()) ||
        null;
      // `formatAddressString` only reads the AddressData fields, so it
      // works directly off the new `value` (which extends AddressData).
      const legacyAddress = defaultAddr ? formatAddressString(defaultAddr.value as AddressData) : undefined;

      // Split the raw comma-separated tag string into a clean array.
      // The server also accepts arrays directly (and re-normalises on
      // its side), but pre-splitting here keeps the request payload
      // honest and lets the merchant see exactly what we're sending.
      const tags = form.tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const { customer } = await createCustomer({
        first_name: form.firstName.trim(),
        last_name: form.lastName.trim(),
        name: `${form.firstName.trim()} ${form.lastName.trim()}`.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        // Password is optional — only sent when the merchant chose to seed one.
        // Otherwise the customer sets their own via the setup link below.
        ...(form.password
          ? { password: form.password, password_confirmation: form.passwordConfirm }
          : {}),
        // Only invite when the merchant opted in AND there's an email to send to
        // (the checkbox is locked off without one; the backend guards too).
        send_invite: form.sendInvite && !!form.email.trim(),
        // Avatar is NOT sent here — the picked image is a local `blob:` preview
        // URL the backend can't fetch. The real File is uploaded via the
        // dedicated avatar endpoint right after the customer exists (below).
        type: form.type,
        address: legacyAddress || undefined,
        delivery_instructions: form.instructions.trim() || undefined,
        // Optional profile fields. Each one converts a blank UI input
        // to `undefined` (omitted from the payload) so the server
        // stores NULL — distinct from sending an empty string, which
        // some validators would reject.
        date_of_birth: form.dateOfBirth || undefined,
        internal_notes: form.internalNotes.trim() || undefined,
        tags: tags.length > 0 ? tags : undefined,
        // Always send the boolean (never omit) so the create payload
        // reflects an explicit opt-in/out choice. Coerced off when there's no
        // email — promotional emails need a destination, and the toggle is
        // locked off in the UI without one, so this guards a stale opt-in that
        // was flipped on before the email was cleared.
        marketing_opt_in: form.marketingOptIn && !!form.email.trim(),
        // Delivery perk. free_delivery waives the fee; delivery_discount_percent
        // is a 0–100 percent off that the backend ignores while free_delivery is
        // on. No email dependency, so send both as-is.
        free_delivery: form.freeDelivery,
        delivery_discount_percent: form.deliveryDiscountPercent,
      });

      // Upload the picked photo now that the customer has an id. The File was
      // captured from AvatarUpload (already compressed to <=512px JPEG); the
      // create payload only carried a local blob preview, which the backend
      // can't use. Non-fatal: the customer already exists, so a failed upload
      // is surfaced like an address failure rather than rolled back.
      let createdCustomer = customer;
      let avatarFailure: string | null = null;
      if (form.avatarFile) {
        try {
          const res = await uploadCustomerAvatar(customer.id, form.avatarFile);
          createdCustomer = res.customer;
        } catch (err) {
          avatarFailure = err instanceof Error ? err.message : 'Failed to upload photo';
        }
      }

      // Persist every populated address row through the addresses endpoint —
      // we couldn't do it inline on create because the customer didn't have an
      // id yet. Skipped if the row is empty (user clicked "Add another" but
      // never filled it in).
      const populated = addresses.filter((a) => a.value.street.trim());
      const addressFailures: string[] = [];
      for (const a of populated) {
        try {
          await createCustomerAddress(customer.id, {
            label: resolveLabel(a),
            street: a.value.street.trim(),
            city: a.value.city || undefined,
            state: a.value.state || undefined,
            postal_code: a.value.postalCode || undefined,
            country: a.value.country || undefined,
            country_id: a.value.country_id,
            state_id: a.value.state_id,
            city_id: a.value.city_id,
            latitude: a.value.latitude,
            longitude: a.value.longitude,
            is_default: a.isDefault,
          });
        } catch (err) {
          // Capture the failure so the merchant actually sees what
          // happened — silently swallowing here is what made the user
          // think address saves "didn't work". The customer record is
          // already created, so we don't roll that back, but we do
          // surface the error and keep the modal open so the merchant
          // can fix and retry.
          addressFailures.push(err instanceof Error ? err.message : 'Failed to save address');
        }
      }

      // Hand back the avatar-updated record so the list row shows the photo.
      onCustomerCreated?.(createdCustomer);

      // The customer is created and the list is already updated. Collect any
      // non-fatal follow-up failures (photo / addresses), then close the modal
      // and report them through a toast. We deliberately do NOT keep the modal
      // open for a retry: a second submit would re-run createCustomer, and even
      // though the backend de-dupes the customer, closing removes any chance of
      // the merchant triggering a confusing duplicate-create attempt.
      const partialFailures: string[] = [];
      if (avatarFailure) partialFailures.push(`the photo didn't upload (${avatarFailure})`);
      if (addressFailures.length > 0) {
        partialFailures.push(
          populated.length === 1
            ? `the address didn't save (${addressFailures[0]})`
            : `${addressFailures.length} of ${populated.length} addresses didn't save (${addressFailures.join('; ')})`,
        );
      }
      if (partialFailures.length > 0) {
        setPartialToast(`Customer created, but ${partialFailures.join(', and ')}.`);
      }
      handleClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to create customer. Please try again.');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Rendered above the modal's overlay and, crucially, still shown once the
  // modal itself has closed — this component stays mounted at the call site, so
  // the follow-up-failure toast survives handleClose().
  const partialFailureToast = partialToast && (
    <div className="fixed bottom-6 right-6 z-[2200] max-w-sm bg-gray-900 text-white px-4 py-3 rounded-xl shadow-2xl text-[12px] font-medium flex items-start gap-3">
      <svg className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>
      <span className="flex-1">{partialToast}</span>
      <button onClick={() => setPartialToast(null)} aria-label="Dismiss" className="ml-1 text-gray-400 hover:text-white shrink-0"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
    </div>
  );

  if (!showAddModal) return partialToast ? renderPortaled(partialFailureToast) : null;

  return renderPortaled(
    <>
      <ModalOverlay title="Add customer" onClose={handleClose} busy={isSubmitting}>
        <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden dark:bg-slate-800" onClick={(e) => e.stopPropagation()}>
          {/* Header */}
          <div className="border-b border-gray-100 px-5 py-3 flex items-center justify-between dark:border-slate-700">
            <div>
              <h2 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">Add customer</h2>
              <p className="text-[11px] text-gray-400 dark:text-slate-500">Create a new customer profile</p>
            </div>
            <button onClick={handleClose} aria-label="Close" className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors dark:text-slate-500 dark:hover:text-slate-300 dark:hover:bg-slate-700">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          {/* Body */}
          <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
            <IdentitySection
              form={form}
              setForm={setForm}
              errors={errors}
              touchedName={touchedName}
              setTouchedName={setTouchedName}
              touchedPassword={touchedPassword}
              setTouchedPassword={setTouchedPassword}
            />

            {/* Account-setup invite — merchant-created customers never learn the
                password the merchant typed above, so offer to email them a link
                to set their own and take control of their account. Only sends
                when an email is on file; the checkbox locks off without one. */}
            <label
              className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                form.email.trim()
                  ? 'border-gray-200 bg-gray-50/60 cursor-pointer hover:bg-gray-50 dark:border-slate-600 dark:bg-slate-700/40 dark:hover:bg-slate-700/60'
                  : 'border-gray-100 bg-gray-50/40 opacity-60 cursor-not-allowed dark:border-slate-700 dark:bg-slate-800'
              }`}
            >
              <input
                type="checkbox"
                checked={form.sendInvite && !!form.email.trim()}
                disabled={!form.email.trim()}
                onChange={(e) => setForm((prev) => ({ ...prev, sendInvite: e.target.checked }))}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#2548AB] disabled:cursor-not-allowed"
              />
              <span className="min-w-0">
                <span className="block text-[12px] font-semibold text-gray-800 dark:text-slate-200">
                  Email the customer a link to set their password
                </span>
                <span className="mt-0.5 block text-[11px] text-gray-500 dark:text-slate-400">
                  {form.email.trim()
                    ? 'They’ll get a secure link to choose their own password and access their account.'
                    : 'Add an email above to send an account-setup link.'}
                </span>
              </span>
            </label>

            {/* Addresses */}
            <AddressList addresses={addresses} setAddresses={setAddresses} errors={errors} />

            {/* Instructions */}
            <div>
              <label className={labelClass}>Notes for driver</label>
              <textarea
                value={form.instructions}
                onChange={(e) => setForm((prev) => ({ ...prev, instructions: e.target.value }))}
                placeholder="e.g. Leave at door, ring bell twice…"
                rows={2}
                className={`${inputClass} resize-none`}
              />
            </div>

            <OptionalDetails
              form={form}
              setForm={setForm}
              showOptionalDetails={showOptionalDetails}
              setShowOptionalDetails={setShowOptionalDetails}
              hasEmail={!!form.email.trim()}
            />
          </div>

          {/* Submit error — sits just above the footer so it's always visible
              next to the action button, matching AddDriverModal. */}
          {submitError && (
            <div className="px-5 pb-3">
              <ErrorBanner message={submitError} />
            </div>
          )}

          {/* Footer */}
          <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-end gap-2 dark:border-slate-700">
            <button onClick={handleClose} disabled={isSubmitting} className="px-4 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all disabled:opacity-50 dark:text-slate-300 dark:border-slate-600 dark:hover:bg-slate-700">Cancel</button>
            <button
              onClick={handleCreate}
              disabled={isSubmitting || !isValid}
              className="px-4 py-2 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] transition-all shadow-sm disabled:opacity-60 flex items-center gap-1.5"
            >
              {isSubmitting && (
                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
              )}
              {isSubmitting ? 'Creating…' : 'Create customer'}
            </button>
          </div>
        </div>
      </ModalOverlay>

      {/* Pin-on-map modal lives inside <AddressInput> now — each address
          row owns its own picker. No top-level modal needed here. */}
      {partialFailureToast}
    </>
  );
};
