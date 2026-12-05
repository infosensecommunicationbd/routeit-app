import { isValidEmail } from '../../../utils/validation';

export interface DeletionFormValues {
  fullName: string;
  email: string;
  phone: string;
  appType: '' | 'customer' | 'driver' | 'merchant';
  store: string;
  scope: 'all_data' | 'specific_data';
  details: string;
  confirm: boolean;
}

export type DeletionFormErrors = Partial<Record<'fullName' | 'email' | 'appType' | 'confirm', string>>;

export interface DeletionErrorCopy {
  errorName: string;
  errorEmailRequired: string;
  errorEmailInvalid: string;
  errorAppType: string;
  errorConfirm: string;
}

/** Same required fields the API enforces, so most mistakes never cost a request. */
export function validateDeletionForm(values: DeletionFormValues, copy: DeletionErrorCopy): DeletionFormErrors {
  const errors: DeletionFormErrors = {};
  if (!values.fullName.trim()) errors.fullName = copy.errorName;
  if (!values.email.trim()) errors.email = copy.errorEmailRequired;
  else if (!isValidEmail(values.email.trim())) errors.email = copy.errorEmailInvalid;
  if (!values.appType) errors.appType = copy.errorAppType;
  if (!values.confirm) errors.confirm = copy.errorConfirm;
  return errors;
}
