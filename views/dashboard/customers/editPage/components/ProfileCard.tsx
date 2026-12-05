import React from 'react';
import type { ApiCustomer, CustomerStatus, CustomerType } from '../../../../../services/customers';
import IdentitySection from './IdentitySection';
import OptionalDetailsSection from './OptionalDetailsSection';
import PasswordResetSection from './PasswordResetSection';

interface ProfileCardProps {
  customer: ApiCustomer;
  displayName: string;
  avatarUrl: string | undefined;

  firstName: string;
  setFirstName: (v: string) => void;
  lastName: string;
  setLastName: (v: string) => void;
  email: string;
  phone: string;
  type: CustomerType;
  setType: (v: CustomerType) => void;
  status: CustomerStatus;
  setStatus: (v: CustomerStatus) => void;
  verified: boolean;
  setVerified: (v: boolean) => void;
  deliveryInstructions: string;
  setDeliveryInstructions: (v: string) => void;
  defaultDropoffWorkflow: string;
  setDefaultDropoffWorkflow: (v: string) => void;
  defaultProofRequired: boolean;
  setDefaultProofRequired: (v: boolean) => void;

  onAvatarChange: (url: string | null, file?: File) => void;
  isUploadingAvatar: boolean;

  isSendingResetEmail: boolean;
  resetEmailFeedback: string | null;
  onSendResetEmail: () => void;

  showOptionalDetails: boolean;
  setShowOptionalDetails: (updater: (v: boolean) => boolean) => void;
  dateOfBirth: string;
  setDateOfBirth: (v: string) => void;
  marketingOptIn: boolean;
  setMarketingOptIn: (v: boolean) => void;
  freeDelivery: boolean;
  setFreeDelivery: (v: boolean) => void;
  deliveryDiscountPercent: number;
  setDeliveryDiscountPercent: (v: number) => void;
  tagsRaw: string;
  setTagsRaw: (v: string) => void;
  internalNotes: string;
  setInternalNotes: (v: string) => void;
}

const ProfileCard: React.FC<ProfileCardProps> = (props) => (
  <div className="lg:col-span-1">
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h2 className="text-[13px] font-semibold text-gray-900">Profile</h2>
        <p className="text-[11px] text-gray-500 mt-0.5">Photo, name, contact, and status.</p>
      </div>
      <div className="p-5 space-y-4">
        <IdentitySection
          firstName={props.firstName}
          setFirstName={props.setFirstName}
          lastName={props.lastName}
          setLastName={props.setLastName}
          email={props.email}
          phone={props.phone}
          type={props.type}
          setType={props.setType}
          status={props.status}
          setStatus={props.setStatus}
          verified={props.verified}
          setVerified={props.setVerified}
          deliveryInstructions={props.deliveryInstructions}
          setDeliveryInstructions={props.setDeliveryInstructions}
          defaultDropoffWorkflow={props.defaultDropoffWorkflow}
          setDefaultDropoffWorkflow={props.setDefaultDropoffWorkflow}
          defaultProofRequired={props.defaultProofRequired}
          setDefaultProofRequired={props.setDefaultProofRequired}
          displayName={props.displayName}
          avatarUrl={props.avatarUrl}
          onAvatarChange={props.onAvatarChange}
          isUploadingAvatar={props.isUploadingAvatar}
          // Verified only while the input still matches the saved, verified
          // value — the moment the merchant edits it, the new value is unverified.
          emailVerified={!!props.customer.email_verified_at && props.email.trim() === (props.customer.email ?? '').trim()}
          phoneVerified={!!props.customer.phone_verified_at && props.phone.trim() === (props.customer.phone ?? '').trim()}
        />

        {/* Account access — merchants can't set or change a customer's
            password; they can only email the customer a link to set their
            own. The customer owns their credential. */}
        <PasswordResetSection
          isSendingResetEmail={props.isSendingResetEmail}
          resetEmailFeedback={props.resetEmailFeedback}
          customerEmail={props.customer.email}
          onSendResetEmail={props.onSendResetEmail}
        />

        {/* Optional profile details — collapsed by default to
            keep the most-used fields above the fold. Same
            structure as the Add Customer modal so the merchant
            sees identical inputs whether they're creating or
            editing. None of the fields are required. */}
        <OptionalDetailsSection
          showOptionalDetails={props.showOptionalDetails}
          setShowOptionalDetails={props.setShowOptionalDetails}
          dateOfBirth={props.dateOfBirth}
          setDateOfBirth={props.setDateOfBirth}
          tagsRaw={props.tagsRaw}
          setTagsRaw={props.setTagsRaw}
        />
      </div>
    </div>
  </div>
);

export default ProfileCard;
