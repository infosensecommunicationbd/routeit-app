import { emptyAddressInputValue } from '../../../../components/common/AddressInput';
import type { ApiCustomer, ApiCustomerAddress } from '../../../../services/customers';
import { KNOWN_LABELS } from './constants';
import type { AddressDraft, AddressLabel } from './types';

export const apiAddressToDraft = (a: ApiCustomerAddress): AddressDraft => {
  const isKnown = (KNOWN_LABELS as readonly string[]).includes(a.label);
  return {
    key: `srv-${a.id}`,
    id: a.id,
    label: isKnown ? (a.label as AddressLabel) : 'Custom',
    customLabel: isKnown ? '' : a.label,
    value: {
      street: a.street || '',
      city: a.city || '',
      state: a.state || '',
      postalCode: a.postal_code || '',
      country: a.country || '',
      country_id: a.country_id ?? null,
      state_id: a.state_id ?? null,
      city_id: a.city_id ?? null,
      latitude: a.latitude,
      longitude: a.longitude,
    },
    phone: a.phone || '',
    email: a.email || '',
    isDefault: a.is_default,
    isBilling: !!a.is_billing,
    dirty: false,
  };
};

export const newAddressDraft = (isDefault = false): AddressDraft => ({
  key: `new-${Math.random().toString(36).slice(2)}`,
  id: null,
  label: 'Home',
  customLabel: '',
  value: emptyAddressInputValue(),
  phone: '',
  email: '',
  isDefault,
  isBilling: false,
  dirty: true,
});

export const resolveLabelText = (a: AddressDraft): string =>
  a.label === 'Custom' ? (a.customLabel.trim() || 'Address') : a.label;

export const fullName = (c: ApiCustomer): string => {
  const parts = [c.first_name, c.last_name].filter(Boolean) as string[];
  return parts.join(' ') || c.name || 'Customer';
};
