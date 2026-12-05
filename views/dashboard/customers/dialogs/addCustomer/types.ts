import type { AddressInputValue } from '../../../../../components/common/AddressInput';
import type { ApiCustomer } from '../../../../../services/customers';

export interface AddCustomerModalProps {
  showAddModal: boolean;
  setShowAddModal: (v: boolean) => void;
  onCustomerCreated?: (customer: ApiCustomer) => void;
}

export type AddressLabel = 'Home' | 'Work' | 'Other' | 'Custom';

export interface DraftAddress {
  /** uuid-ish key, stable across re-renders so React can track the row. */
  key: string;
  label: AddressLabel;
  /** Free-text label, used when `label === 'Custom'`. */
  customLabel: string;
  /** Address payload (street/city/state/postal/country/FK ids/lat/lng).
   *  Owned end-to-end by the shared `<AddressInput>` so the search-as-you-
   *  type, pin-on-map, and structured-field UX is identical to every other
   *  address surface in the app. */
  value: AddressInputValue;
  isDefault: boolean;
}
