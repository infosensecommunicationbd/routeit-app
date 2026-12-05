import React from 'react';
import type { AddressInputValue } from '../../../../../components/common/AddressInput';
import type { SavedAddress } from '../types';
import { AddressModalHeader } from './AddressModalHeader';
import { AddressSummaryPanel } from './AddressSummaryPanel';
import { AddressEditForm } from './AddressEditForm';

interface AddressDetailModalProps {
  amberActive: boolean;
  isAddMode: boolean;
  isSubmitting: boolean;
  isLocating: boolean;
  error: string;
  selectedLocal: SavedAddress | null;

  formLabel: string;
  setFormLabel: (v: string) => void;
  formPhone: string;
  setFormPhone: (v: string) => void;
  formEmail: string;
  setFormEmail: (v: string) => void;
  formAddress: AddressInputValue;
  setFormAddress: React.Dispatch<React.SetStateAction<AddressInputValue>>;
  formSetDefault: boolean;
  setFormSetDefault: (v: boolean) => void;
  formUseBilling: boolean;
  setFormUseBilling: (v: boolean) => void;

  onDiscard: () => void;
  onSave: () => void;
  onEnterEditMode: () => void;
  onSetDefault: (id: number) => void;
  onDelete: (id: number) => void;
}

export const AddressDetailModal: React.FC<AddressDetailModalProps> = (props) => {
  const {
    amberActive,
    isAddMode,
    isSubmitting,
    isLocating,
    error,
    selectedLocal,
    formAddress,
    onDiscard,
    onSave,
    onEnterEditMode,
    onSetDefault,
    onDelete,
  } = props;

  // View mode (not adding, not editing) → the body is read-only. Only
  // after the user clicks "Edit" in the header (amberActive flips on)
  // do the form fields + preference toggles become editable.
  const readOnly = !amberActive;

  // Save stays disabled until both required fields are filled. Say which one is
  // missing instead of leaving a dead button with no explanation.
  const missingLabel = !props.formLabel.trim();
  const missingStreet = !formAddress.street.trim();
  const canSave = !missingLabel && !missingStreet;
  const saveHint = canSave
    ? ''
    : missingLabel && missingStreet
      ? 'Add a label and a street address to save.'
      : missingLabel
        ? 'Add a label to save this address.'
        : 'Enter a street address, or pick one on the map, to save.';

  // Full-page layout instead of a centered popup — the customer
  // flagged the modal-over-list pattern as cramped. The shell now
  // renders inside the dashboard content area (the parent view swaps
  // its list for this component when an address is selected for
  // edit), so the user gets the whole viewport for the form.
  return (
    <div className="dashboard-page min-h-screen">
      <div
        className={`flex w-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 ${amberActive ? 'ring-2 ring-amber-400/60' : ''}`}
      >
        {/* Header */}
        <AddressModalHeader
          amberActive={amberActive}
          isAddMode={isAddMode}
          isSubmitting={isSubmitting}
          selectedLocal={selectedLocal}
          canSave={canSave}
          onDiscard={onDiscard}
          onSave={onSave}
          onEnterEditMode={onEnterEditMode}
        />

        {/* Two-column body — same column shape as the merchant
            OrderDetailModal in page mode: summary rail caps at a
            comfortable width, edit form takes the remainder. On
            narrow widths the rail stacks above the form so nothing
            gets compressed below readable size. */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)]">
          {/* Left column — address summary + set-default + delete.
              The "Location / Pick on map" block was removed at the
              customer's request — Pick-on-map already lives inside
              the AddressInput on the right column. */}
          <AddressSummaryPanel
            isAddMode={isAddMode}
            formAddress={formAddress}
            selectedLocal={selectedLocal}
            formSetDefault={props.formSetDefault}
            setFormSetDefault={props.setFormSetDefault}
            formUseBilling={props.formUseBilling}
            setFormUseBilling={props.setFormUseBilling}
            onDelete={onDelete}
            readOnly={readOnly}
          />

          {/* Right column — edit form. */}
          <div className="min-w-0 p-6">
            <AddressEditForm
              error={error}
              isLocating={isLocating}
              isSubmitting={isSubmitting}
              readOnly={readOnly}
              saveHint={saveHint}
              formLabel={props.formLabel}
              setFormLabel={props.setFormLabel}
              formPhone={props.formPhone}
              setFormPhone={props.setFormPhone}
              formEmail={props.formEmail}
              setFormEmail={props.setFormEmail}
              formAddress={props.formAddress}
              setFormAddress={props.setFormAddress}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
