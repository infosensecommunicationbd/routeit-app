import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchCustomer as apiFetchCustomer,
  updateCustomer as apiUpdateCustomer,
  uploadCustomerAvatar as apiUploadAvatar,
  deleteCustomerAvatar as apiDeleteAvatar,
  createCustomerAddress as apiCreateAddress,
  updateCustomerAddress as apiUpdateAddress,
  deleteCustomerAddress as apiDeleteAddress,
  setDefaultCustomerAddress as apiSetDefaultAddress,
  fetchCustomerAddresses as apiFetchAddresses,
  restoreCustomerAddress as apiRestoreAddress,
  sendCustomerPasswordReset as apiSendCustomerPasswordReset,
  type ApiCustomer,
  type ApiCustomerAddress,
  type CustomerType,
  type CustomerStatus,
} from '../../../../services/customers';
import { apiAddressToDraft, resolveLabelText } from './helpers';
import { isDuplicateAddressLabel, DUPLICATE_ADDRESS_LABEL_MESSAGE } from '../addressLabels';
import type { AddressDraft } from './types';

export function useCustomerEdit(customerId: number) {
  const [customer, setCustomer] = useState<ApiCustomer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  /* ---------- profile form state ---------- */
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  // Read-only on this page — the customer owns their contact details and the
  // API refuses a merchant change (OwnedContactGuard). Held for display only.
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [type, setType] = useState<CustomerType>('new');
  const [status, setStatus] = useState<CustomerStatus>('active');
  // Merchant verification override (mirrors the list's Verified/Pending
  // dropdown) — maps to ApiCustomer.is_verified, PATCHed as `verified`.
  const [verified, setVerified] = useState(false);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  /* ---------- order defaults (prefill the Add-order wizard) ---------- */
  const [defaultDropoffWorkflow, setDefaultDropoffWorkflow] = useState('customer');
  const [defaultProofRequired, setDefaultProofRequired] = useState(true);

  /* ---------- optional profile fields ---------- */
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  /* ---------- delivery perk ---------- */
  const [freeDelivery, setFreeDelivery] = useState(false);
  const [deliveryDiscountPercent, setDeliveryDiscountPercent] = useState(0);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  /* ---------- avatar ---------- */
  // Avatar changes are staged locally (preview + pending file/removal flag)
  // and only persisted when the merchant clicks Save. This matches the
  // rest of the profile form's "click Save to commit" model and lets the
  // Save button reflect whether the avatar has unsaved edits.
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingAvatarRemoval, setPendingAvatarRemoval] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  /* ---------- account access (setup-link only) ----------
   * Merchants cannot set or change a customer's password directly — the
   * customer owns their credential and sets it via the emailed setup link.
   * So there are no password inputs here, only the send-link state. */
  const [isSendingResetEmail, setIsSendingResetEmail] = useState(false);
  const [resetEmailFeedback, setResetEmailFeedback] = useState<string | null>(null);

  /* ---------- addresses ---------- */
  const [addresses, setAddresses] = useState<AddressDraft[]>([]);
  const [savingAddressKey, setSavingAddressKey] = useState<string | null>(null);
  const [deletingAddressId, setDeletingAddressId] = useState<number | null>(null);

  /* ---------- save state ---------- */
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Whether any of the editable text/select fields differ from the
  // server copy. Avatar staging is tracked separately so the save flow
  // can skip the customer PATCH when only the photo changed.
  const isTextDirty = useMemo(() => {
    if (!customer) return false;
    const origFirst = customer.first_name ?? customer.name?.split(/\s+/)[0] ?? '';
    const origLast = customer.last_name ?? customer.name?.split(/\s+/).slice(1).join(' ') ?? '';
    const origTagsRaw = (customer.tags ?? []).join(', ');
    return (
      firstName !== origFirst ||
      lastName !== origLast ||
      type !== customer.type ||
      status !== customer.status ||
      verified !== !!customer.is_verified ||
      deliveryInstructions !== (customer.delivery_instructions ?? '') ||
      dateOfBirth !== (customer.date_of_birth ?? '') ||
      internalNotes !== (customer.internal_notes ?? '') ||
      tagsRaw !== origTagsRaw ||
      marketingOptIn !== !!customer.marketing_opt_in ||
      freeDelivery !== !!customer.free_delivery ||
      deliveryDiscountPercent !== (customer.delivery_discount_percent ?? 0) ||
      defaultDropoffWorkflow !== (customer.default_dropoff_workflow ?? 'customer') ||
      defaultProofRequired !== (customer.default_proof_required ?? true)
    );
  }, [customer, firstName, lastName, type, status, verified, deliveryInstructions, dateOfBirth, internalNotes, tagsRaw, marketingOptIn, freeDelivery, deliveryDiscountPercent, defaultDropoffWorkflow, defaultProofRequired]);

  const isProfileDirty = isTextDirty || pendingAvatarFile != null || pendingAvatarRemoval;

  const reload = useCallback(async () => {
    if (!Number.isFinite(customerId)) {
      setLoadError('Customer not found');
      setIsLoading(false);
      return;
    }
    try {
      const { customer } = await apiFetchCustomer(customerId);
      setCustomer(customer);
      setFirstName(customer.first_name ?? customer.name?.split(/\s+/)[0] ?? '');
      setLastName(customer.last_name ?? customer.name?.split(/\s+/).slice(1).join(' ') ?? '');
      setEmail(customer.email ?? '');
      setPhone(customer.phone ?? '');
      setType(customer.type);
      setStatus(customer.status);
      setVerified(!!customer.is_verified);
      setDeliveryInstructions(customer.delivery_instructions ?? '');
      setDefaultDropoffWorkflow(customer.default_dropoff_workflow ?? 'customer');
      setDefaultProofRequired(customer.default_proof_required ?? true);
      setDateOfBirth(customer.date_of_birth ?? '');
      setInternalNotes(customer.internal_notes ?? '');
      setTagsRaw((customer.tags ?? []).join(', '));
      setMarketingOptIn(!!customer.marketing_opt_in);
      setFreeDelivery(!!customer.free_delivery);
      setDeliveryDiscountPercent(customer.delivery_discount_percent ?? 0);
      setAddresses((customer.addresses ?? []).map(apiAddressToDraft));
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load customer');
    } finally {
      setIsLoading(false);
    }
  }, [customerId]);

  // Address-only refresh. Used after an address mutation (save / delete / set
  // default) instead of the full `reload()` — which re-seeds every profile
  // field from the server and silently discarded the merchant's unsaved
  // profile edits the moment they clicked "Update address". This only touches
  // the addresses list + the address relation on the baseline customer, so
  // dirty profile fields survive.
  //
  // Merge (don't replace): keep the server rows, then re-append any unsaved
  // local draft rows (id == null) the merchant is still filling in — otherwise
  // saving/deleting one row would wipe their other in-progress new rows.
  // `savedKey` is the just-created row's key: its server copy now appears in
  // the fresh list, so drop that one local draft to avoid a duplicate.
  const reloadAddresses = useCallback(async (savedKey?: string) => {
    try {
      const { customer: fresh } = await apiFetchCustomer(customerId);
      setCustomer((prev) => (prev ? { ...prev, addresses: fresh.addresses } : fresh));
      setAddresses((prev) => {
        const serverRows = (fresh.addresses ?? []).map(apiAddressToDraft);
        const pendingDrafts = prev.filter((a) => a.id == null && a.key !== savedKey);
        return [...serverRows, ...pendingDrafts];
      });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to refresh addresses.');
    }
  }, [customerId]);

  // Trashed addresses — the SAME soft-deleted set the customer's own
  // Addresses page lists, so a delete on either side is visible (and
  // restorable) from both modules instead of silently vanishing.
  const [trashedAddresses, setTrashedAddresses] = useState<ApiCustomerAddress[]>([]);
  const [restoringAddressId, setRestoringAddressId] = useState<number | null>(null);
  const reloadTrashedAddresses = useCallback(async () => {
    try {
      const { addresses: trashed } = await apiFetchAddresses(customerId, { trash: 'only' });
      setTrashedAddresses(trashed);
    } catch {
      // Best-effort: a failed trash load just leaves the section empty.
    }
  }, [customerId]);

  useEffect(() => {
    setIsLoading(true);
    reload();
    reloadTrashedAddresses();
  }, [reload, reloadTrashedAddresses]);

  const handleRestoreAddress = async (addressId: number) => {
    setRestoringAddressId(addressId);
    try {
      await apiRestoreAddress(customerId, addressId);
      await Promise.all([reloadAddresses(), reloadTrashedAddresses()]);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to restore address.');
    } finally {
      setRestoringAddressId(null);
    }
  };

  const handleSendResetEmail = async () => {
    if (!customer) return;
    setIsSendingResetEmail(true);
    setResetEmailFeedback(null);
    try {
      const { email: sentTo } = await apiSendCustomerPasswordReset(customerId);
      setResetEmailFeedback(`Account-setup link sent to ${sentTo}.`);
    } catch (err) {
      setResetEmailFeedback(
        err instanceof Error ? err.message : 'Failed to send password reset email.',
      );
    } finally {
      setIsSendingResetEmail(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!customer) return;
    if (!firstName.trim() || !lastName.trim()) {
      setSaveError('First name and last name are required.');
      return;
    }
    setIsSavingProfile(true);
    setSaveError(null);
    try {
      let updated: ApiCustomer = customer;

      // Only PATCH the customer record when something on the text/select
      // side actually changed. Firing a no-op PATCH every Save click
      // wastes a round trip and was surfacing as confusing failures when
      // the merchant only wanted to change the photo.
      if (isTextDirty) {
        const tags = tagsRaw
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t.length > 0);

        const { customer: patched } = await apiUpdateCustomer(customerId, {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          name: `${firstName.trim()} ${lastName.trim()}`.trim(),
          type,
          status,
          verified,
          delivery_instructions: deliveryInstructions,
          default_dropoff_workflow: defaultDropoffWorkflow,
          default_proof_required: defaultProofRequired,
          date_of_birth: dateOfBirth || null,
          internal_notes: internalNotes.trim() || null,
          tags,
          // Send the toggle state as-is. The UI already locks the toggle off
          // until an email exists, so it can only be true when a destination
          // was present — and deriving it from the live email input here would
          // silently revoke consent the instant the merchant blanked the email
          // box (a pending, separate decision), which we must not do.
          marketing_opt_in: marketingOptIn,
          // Delivery perk. free_delivery waives the fee outright;
          // delivery_discount_percent is a 0–100 percentage the backend
          // ignores while free_delivery is true (so we can send it as-is).
          free_delivery: freeDelivery,
          delivery_discount_percent: deliveryDiscountPercent,
          // No password here — merchants can't change a customer's password;
          // the customer sets it themselves via the setup link.
        });
        updated = patched;
      }

      // Commit any staged avatar change as part of the same Save. Upload
      // wins over removal if both were somehow set, but the UI mutually
      // excludes them.
      if (pendingAvatarFile) {
        setIsUploadingAvatar(true);
        try {
          const { customer: avatarUpdated } = await apiUploadAvatar(customerId, pendingAvatarFile);
          updated = avatarUpdated;
        } finally {
          setIsUploadingAvatar(false);
        }
      } else if (pendingAvatarRemoval) {
        setIsUploadingAvatar(true);
        try {
          const { customer: avatarUpdated } = await apiDeleteAvatar(customerId);
          updated = avatarUpdated;
        } finally {
          setIsUploadingAvatar(false);
        }
      }

      setCustomer(updated);
      // Re-sync every editable field from the canonical server response so
      // the form isn't immediately re-flagged dirty when the backend
      // normalizes a value (trims/reformats), and so name fields don't blank
      // out if first/last are omitted.
      setFirstName(updated.first_name ?? updated.name?.split(/\s+/)[0] ?? '');
      setLastName(updated.last_name ?? updated.name?.split(/\s+/).slice(1).join(' ') ?? '');
      setEmail(updated.email ?? '');
      setPhone(updated.phone ?? '');
      setType(updated.type);
      setStatus(updated.status);
      setVerified(!!updated.is_verified);
      setDeliveryInstructions(updated.delivery_instructions ?? '');
      setDefaultDropoffWorkflow(updated.default_dropoff_workflow ?? 'customer');
      setDefaultProofRequired(updated.default_proof_required ?? true);
      setDateOfBirth(updated.date_of_birth ?? '');
      setInternalNotes(updated.internal_notes ?? '');
      setTagsRaw((updated.tags ?? []).join(', '));
      setMarketingOptIn(!!updated.marketing_opt_in);
      setFreeDelivery(!!updated.free_delivery);
      setDeliveryDiscountPercent(updated.delivery_discount_percent ?? 0);
      setPendingAvatarFile(null);
      setPendingAvatarRemoval(false);
      setAvatarPreview(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Stage avatar changes locally — the upload / delete runs as part of
  // the Save button's flow so the merchant sees a unified "click Save to
  // commit" experience for every field on the form.
  const handleAvatarChange = (url: string | null, file?: File | null) => {
    setAvatarPreview(url);
    if (file) {
      setPendingAvatarFile(file);
      setPendingAvatarRemoval(false);
    } else if (url === null) {
      // Distinguish "discard the unsaved pick" (pendingAvatarFile set) from
      // "remove the saved photo" (no pending file). Only the latter should
      // stage a server-side delete.
      const wasUndoingPick = pendingAvatarFile != null;
      setPendingAvatarFile(null);
      setPendingAvatarRemoval(!wasUndoingPick && !!customer?.avatar_url);
    }
  };

  const updateAddress = (key: string, patch: Partial<AddressDraft>) => {
    setAddresses((prev) =>
      prev.map((a) => (a.key === key ? { ...a, ...patch, dirty: true } : a)),
    );
  };

  const handleSaveAddressRow = async (draft: AddressDraft) => {
    if (!draft.value.street.trim()) return;

    // Two addresses sharing a label make the customer's own address list and
    // the order wizard's picker ambiguous. Checked against the other rows in
    // this customer's book — excluding the row being saved, so re-saving an
    // unchanged address never collides with itself.
    const labelText = resolveLabelText(draft);
    const otherLabels = addresses
      .filter((a) => a.key !== draft.key && a.value.street.trim())
      .map(resolveLabelText);
    if (isDuplicateAddressLabel(labelText, otherLabels)) {
      setSaveError(DUPLICATE_ADDRESS_LABEL_MESSAGE);
      return;
    }

    setSavingAddressKey(draft.key);
    setSaveError(null);
    try {
      const payload = {
        country_id: draft.value.country_id,
        state_id: draft.value.state_id,
        city_id: draft.value.city_id,
        label: labelText,
        street: draft.value.street.trim(),
        city: draft.value.city || undefined,
        state: draft.value.state || undefined,
        postal_code: draft.value.postalCode || undefined,
        country: draft.value.country || undefined,
        latitude: draft.value.latitude,
        longitude: draft.value.longitude,
        phone: draft.phone.trim() || undefined,
        email: draft.email.trim() || undefined,
        is_default: draft.isDefault,
        is_billing: draft.isBilling,
      };
      if (draft.id == null) {
        await apiCreateAddress(customerId, payload);
      } else {
        await apiUpdateAddress(customerId, draft.id, payload);
      }
      // Pass the saved row's key so its now-persisted server copy replaces the
      // local draft while every other unsaved new row is preserved.
      await reloadAddresses(draft.key);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save address.');
    } finally {
      setSavingAddressKey(null);
    }
  };

  const handleDeleteAddress = async (draft: AddressDraft) => {
    if (draft.id == null) {
      setAddresses((prev) => prev.filter((a) => a.key !== draft.key));
      return;
    }
    setDeletingAddressId(draft.id);
    try {
      await apiDeleteAddress(customerId, draft.id);
      // Delete is a soft delete into the shared trash — refresh both lists so
      // the row moves to the Trash section instead of disappearing.
      await Promise.all([reloadAddresses(), reloadTrashedAddresses()]);
    } finally {
      setDeletingAddressId(null);
    }
  };

  const handleSetDefault = async (draft: AddressDraft) => {
    if (draft.id == null) {
      setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.key === draft.key, dirty: a.key === draft.key ? true : a.dirty })));
      return;
    }
    await apiSetDefaultAddress(customerId, draft.id);
    await reloadAddresses();
  };

  return {
    customer,
    setCustomer,
    isLoading,
    loadError,

    firstName, setFirstName,
    lastName, setLastName,
    email,
    phone,
    type, setType,
    status, setStatus,
    verified, setVerified,
    deliveryInstructions, setDeliveryInstructions,
    defaultDropoffWorkflow, setDefaultDropoffWorkflow,
    defaultProofRequired, setDefaultProofRequired,

    dateOfBirth, setDateOfBirth,
    internalNotes, setInternalNotes,
    tagsRaw, setTagsRaw,
    marketingOptIn, setMarketingOptIn,
    freeDelivery, setFreeDelivery,
    deliveryDiscountPercent, setDeliveryDiscountPercent,
    showOptionalDetails, setShowOptionalDetails,

    avatarPreview,
    isUploadingAvatar,

    isSendingResetEmail,
    resetEmailFeedback,

    addresses, setAddresses,
    savingAddressKey,
    deletingAddressId,

    isSavingProfile,
    saveError,

    isProfileDirty,

    handleSendResetEmail,
    handleSaveProfile,
    handleAvatarChange,
    updateAddress,
    handleSaveAddressRow,
    handleDeleteAddress,
    handleSetDefault,
    trashedAddresses,
    restoringAddressId,
    handleRestoreAddress,
  };
}
