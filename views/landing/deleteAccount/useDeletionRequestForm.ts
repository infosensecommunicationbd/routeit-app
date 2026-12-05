import { useState } from 'react';
import { translations } from '../../../translations';
import {
  DeletionRequestError,
  submitDeletionRequest,
} from '../../../services/deletionRequest';
import {
  validateDeletionForm,
  type DeletionFormErrors,
  type DeletionFormValues,
} from './validation';

const copy = translations.en.deleteAccountForm as Record<string, string>;

const EMPTY: DeletionFormValues = {
  fullName: '',
  email: '',
  phone: '',
  appType: '',
  store: '',
  scope: 'all_data',
  details: '',
  confirm: false,
};

// The API names fields differently from the form; map them back so a server
// error lands under the right input.
const SERVER_FIELD_TO_FORM: Record<string, keyof DeletionFormErrors> = {
  full_name: 'fullName',
  email: 'email',
  app_type: 'appType',
  confirm: 'confirm',
};

/** State and submit logic for the public deletion request form. */
export function useDeletionRequestForm() {
  const [values, setValues] = useState<DeletionFormValues>(EMPTY);
  // Hidden honeypot value; a person never sees or fills it.
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState<DeletionFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ email: string; reference: string } | null>(null);

  const setField = <K extends keyof DeletionFormValues>(key: K, value: DeletionFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (key in errors) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  /** Returns the first invalid field name so the caller can focus it. */
  const submit = async (): Promise<keyof DeletionFormErrors | null> => {
    if (submitting) return null;
    const found = validateDeletionForm(values, copy as never);
    setErrors(found);
    setFailure(null);
    const first = (['fullName', 'email', 'appType', 'confirm'] as const).find((k) => found[k]);
    if (first) return first;

    setSubmitting(true);
    try {
      const email = values.email.trim();
      const result = await submitDeletionRequest({
        full_name: values.fullName.trim(),
        email,
        phone: values.phone.trim(),
        app_type: values.appType as 'customer' | 'driver' | 'merchant',
        store: values.store.trim(),
        scope: values.scope,
        details: values.details.trim(),
        confirm: values.confirm,
        website,
      });
      setReceipt({ email, reference: result.reference });
    } catch (error) {
      if (error instanceof DeletionRequestError) {
        const mapped: DeletionFormErrors = {};
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          const key = SERVER_FIELD_TO_FORM[field];
          if (key) mapped[key] = message;
        }
        setErrors(mapped);
        setFailure(error.message || copy.errorFallback);
      } else {
        setFailure(copy.errorFallback);
      }
    } finally {
      setSubmitting(false);
    }
    return null;
  };

  return { values, setField, website, setWebsite, errors, submitting, failure, receipt, submit };
}
