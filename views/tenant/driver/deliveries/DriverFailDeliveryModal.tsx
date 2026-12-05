import React from 'react';
import { useTranslator } from '../../../../services/i18n';
import DriverReasonDialog from './DriverReasonDialog';
import {
  DRIVER_FAIL_REASONS,
  DRIVER_FAIL_OTHER_KEY,
  DRIVER_FAIL_NOTES_MAX,
  type DriverFailReasonKey,
} from './failReasons';

interface DriverFailDeliveryModalProps {
  orderNumber: string;
  reasonKey: DriverFailReasonKey | null;
  notes: string;
  submitting?: boolean;
  onReasonKeyChange: (key: DriverFailReasonKey | null) => void;
  onNotesChange: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}

/** "Mark failed" dialog: a required reason (chips; "Other" needs text) and
 *  optional notes, built on the same shell as the cancel dialog. */
export const DriverFailDeliveryModal: React.FC<DriverFailDeliveryModalProps> = ({
  orderNumber,
  reasonKey,
  notes,
  submitting = false,
  onReasonKeyChange,
  onNotesChange,
  onConfirm,
  onClose,
}) => {
  const { t } = useTranslator();
  const options = DRIVER_FAIL_REASONS.map((r) => ({ key: r.key, label: t(`driver.fail.reason.${r.key}`) }));
  return (
  <DriverReasonDialog
    title={t('driver.fail.title')}
    subtitle={orderNumber}
    description={t('driver.fail.description')}
    options={options}
    selectedKey={reasonKey}
    onSelect={(key) => onReasonKeyChange(key as DriverFailReasonKey | null)}
    textRequiredKey={DRIVER_FAIL_OTHER_KEY}
    text={notes}
    onTextChange={onNotesChange}
    maxLength={DRIVER_FAIL_NOTES_MAX}
    requiredPlaceholder={t('driver.reason.required')}
    optionalPlaceholder={t('driver.fail.optional')}
    dismissLabel={t('driver.reason.keep')}
    confirmLabel={t('driver.fail.confirm')}
    submittingLabel={t('driver.fail.submitting')}
    submitting={submitting}
    onConfirm={onConfirm}
    onClose={onClose}
  />
  );
};

export default DriverFailDeliveryModal;
