import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { resolveAvatarUrl, type ApiCustomerAddress } from '../../../services/customers';
import PageLoader from '../../../components/common/PageLoader';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import AddressesCard from './editPage/components/AddressesCard';
import BreadcrumbHeader from './editPage/components/BreadcrumbHeader';
import ErrorState from './editPage/components/ErrorState';
import ProfileCard from './editPage/components/ProfileCard';
import SaveErrorBanner from './editPage/components/SaveErrorBanner';
import { fullName } from './editPage/helpers';
import { useCustomerEdit } from './editPage/useCustomerEdit';
import type { AddressDraft } from './editPage/types';

/** Destructive / restorative edit-page actions parked behind a confirm step.
 *  Deleting an UNSAVED address row (no id) skips this — it only exists
 *  locally, so it keeps deleting silently. */
type PendingEditConfirm =
  | { kind: 'deleteAddress'; draft: AddressDraft }
  | { kind: 'restoreAddress'; address: ApiCustomerAddress }
  | { kind: 'removeAvatar' };

const pendingConfirmCopy = (pending: PendingEditConfirm) => {
  switch (pending.kind) {
    case 'deleteAddress':
      return {
        title: 'Move this address to trash?',
        message: 'The address moves to the trash section below, where it can be restored at any time.',
        confirmLabel: 'Move to trash',
        variant: 'danger' as const,
      };
    case 'restoreAddress':
      return {
        title: 'Restore this address?',
        message: `"${pending.address.label}" moves out of trash and back onto the customer's address list.`,
        confirmLabel: 'Restore',
        variant: 'primary' as const,
      };
    default:
      return {
        title: 'Remove profile photo?',
        message: "The customer's photo is removed and their initials show instead.",
        confirmLabel: 'Remove',
        variant: 'danger' as const,
      };
  }
};

/**
 * Full-page customer edit. Mirrors `CustomerDetailPage` layout — same hero
 * card, same sectioned grid — but every read-only display becomes a form
 * input. Mounted at `/dashboard/customers/:id/edit`.
 *
 * Saves run inline against the existing API endpoints; the Save button
 * persists profile fields (name/email/phone/type/status/instructions) in
 * one PATCH and address mutations go through their own endpoints as the
 * merchant clicks Save / Delete / Set default per row.
 */
const CustomerEditPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const customerId = Number(id);

  const edit = useCustomerEdit(customerId);

  // Confirmation step for saved-address delete/restore and avatar removal —
  // the underlying useCustomerEdit handlers only fire from the dialog.
  const [pendingConfirm, setPendingConfirm] = useState<PendingEditConfirm | null>(null);
  const handleConfirmPending = () => {
    if (pendingConfirm) {
      if (pendingConfirm.kind === 'deleteAddress') edit.handleDeleteAddress(pendingConfirm.draft);
      else if (pendingConfirm.kind === 'restoreAddress') edit.handleRestoreAddress(pendingConfirm.address.id);
      else edit.handleAvatarChange(null);
    }
    setPendingConfirm(null);
  };
  const confirmCopy = pendingConfirm ? pendingConfirmCopy(pendingConfirm) : null;

  /* ---------- render ---------- */
  if (edit.isLoading) {
    return <PageLoader message="Loading customer…" />;
  }

  if (edit.loadError || !edit.customer) {
    return (
      <ErrorState
        loadError={edit.loadError}
        onBack={() => navigate('/dashboard/customers')}
      />
    );
  }

  const customer = edit.customer;
  const displayName = fullName(customer);
  const avatarUrl = edit.avatarPreview ?? (resolveAvatarUrl(customer.avatar_url) || undefined);

  return (
    <div className="dashboard-page min-h-screen pb-12">
      {/* ===== Top breadcrumb + actions ===== */}
      <BreadcrumbHeader
        displayName={displayName}
        customerId={customer.id}
        isSavingProfile={edit.isSavingProfile}
        isProfileDirty={edit.isProfileDirty}
        onNavigateCustomers={() => navigate('/dashboard/customers')}
        onNavigateDetail={() => navigate(`/dashboard/customers/${customer.id}`)}
        onCancel={() => navigate(`/dashboard/customers/${customer.id}`)}
        onSave={edit.handleSaveProfile}
      />

      <SaveErrorBanner saveError={edit.saveError} />

      {/* ===== Two-column form layout ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* ----- Profile card (left, 1/3) ----- */}
        <ProfileCard
          customer={customer}
          displayName={displayName}
          avatarUrl={avatarUrl}
          firstName={edit.firstName}
          setFirstName={edit.setFirstName}
          lastName={edit.lastName}
          setLastName={edit.setLastName}
          email={edit.email}
          phone={edit.phone}
          type={edit.type}
          setType={edit.setType}
          status={edit.status}
          setStatus={edit.setStatus}
          verified={edit.verified}
          setVerified={edit.setVerified}
          deliveryInstructions={edit.deliveryInstructions}
          setDeliveryInstructions={edit.setDeliveryInstructions}
          defaultDropoffWorkflow={edit.defaultDropoffWorkflow}
          setDefaultDropoffWorkflow={edit.setDefaultDropoffWorkflow}
          defaultProofRequired={edit.defaultProofRequired}
          setDefaultProofRequired={edit.setDefaultProofRequired}
          onAvatarChange={(url, file) => {
            // Removal (null) is destructive — confirm first. Upload/replace
            // keeps the immediate path.
            if (url === null) setPendingConfirm({ kind: 'removeAvatar' });
            else edit.handleAvatarChange(url, file);
          }}
          isUploadingAvatar={edit.isUploadingAvatar}
          isSendingResetEmail={edit.isSendingResetEmail}
          resetEmailFeedback={edit.resetEmailFeedback}
          onSendResetEmail={edit.handleSendResetEmail}
          showOptionalDetails={edit.showOptionalDetails}
          setShowOptionalDetails={edit.setShowOptionalDetails}
          dateOfBirth={edit.dateOfBirth}
          setDateOfBirth={edit.setDateOfBirth}
          marketingOptIn={edit.marketingOptIn}
          setMarketingOptIn={edit.setMarketingOptIn}
          freeDelivery={edit.freeDelivery}
          setFreeDelivery={edit.setFreeDelivery}
          deliveryDiscountPercent={edit.deliveryDiscountPercent}
          setDeliveryDiscountPercent={edit.setDeliveryDiscountPercent}
          tagsRaw={edit.tagsRaw}
          setTagsRaw={edit.setTagsRaw}
          internalNotes={edit.internalNotes}
          setInternalNotes={edit.setInternalNotes}
        />

        {/* ----- Addresses card (right, 2/3) ----- */}
        <AddressesCard
          addresses={edit.addresses}
          setAddresses={edit.setAddresses}
          savingAddressKey={edit.savingAddressKey}
          deletingAddressId={edit.deletingAddressId}
          updateAddress={edit.updateAddress}
          onSetDefault={edit.handleSetDefault}
          onDelete={(draft) => {
            // Saved rows (with an id) confirm — they move to trash. Local-only
            // unsaved rows delete silently, nothing is lost.
            if (draft.id != null) setPendingConfirm({ kind: 'deleteAddress', draft });
            else edit.handleDeleteAddress(draft);
          }}
          onSave={edit.handleSaveAddressRow}
          trashedAddresses={edit.trashedAddresses}
          restoringAddressId={edit.restoringAddressId}
          onRestore={(addressId) => {
            const address = edit.trashedAddresses.find((a) => a.id === addressId);
            if (address) setPendingConfirm({ kind: 'restoreAddress', address });
            else edit.handleRestoreAddress(addressId);
          }}
        />
      </div>

      {/* Pin-on-map modal lives inside <AddressInput> now. */}

      <ConfirmDialog
        open={!!pendingConfirm}
        variant={confirmCopy?.variant ?? 'danger'}
        title={confirmCopy?.title ?? ''}
        message={confirmCopy?.message}
        confirmLabel={confirmCopy?.confirmLabel}
        onConfirm={handleConfirmPending}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
};

export default CustomerEditPage;
