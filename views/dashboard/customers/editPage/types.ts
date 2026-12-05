import type { AddressInputValue } from '../../../../components/common/AddressInput';

export type AddressLabel = 'Home' | 'Work' | 'Other' | 'Custom';

export interface AddressDraft {
  /** Local key for unsaved rows; once persisted, mirrors the server id. */
  key: string;
  id: number | null;
  label: AddressLabel;
  customLabel: string;
  /** Address payload owned end-to-end by the shared `<AddressInput>`. */
  value: AddressInputValue;
  /** Contact phone/email on the address — same fields the customer edits on
   *  their own "My addresses" page, so the two modules stay in sync. */
  phone: string;
  email: string;
  isDefault: boolean;
  /** Billing-address flag (customer_addresses.is_billing). */
  isBilling: boolean;
  /** Tracks whether this row's controls match what the server has so we can
   *  enable/disable "Save" buttons. New rows are always dirty. */
  dirty: boolean;
}
