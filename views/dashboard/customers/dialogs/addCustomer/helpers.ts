import { emptyAddressInputValue } from '../../../../../components/common/AddressInput';
import type { DraftAddress } from './types';

export const newAddress = (isDefault = false): DraftAddress => ({
  key: Math.random().toString(36).slice(2),
  label: 'Home',
  customLabel: '',
  value: emptyAddressInputValue(),
  isDefault,
});

export const resolveLabel = (a: DraftAddress): string => {
  if (a.label === 'Custom') return a.customLabel.trim() || 'Address';
  return a.label;
};
