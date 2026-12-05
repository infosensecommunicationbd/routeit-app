import React from 'react';
import type { DriverCancelReasonCode } from '../../../../services/driverApp';
import { useTranslator } from '../../../../services/i18n';
import DriverReasonDialog from './DriverReasonDialog';

interface DriverCancelOrderModalProps {
  orderNumber: string;
  reasonCode: DriverCancelReasonCode | null;
  reason: string;
  submitting: boolean;
  onReasonCodeChange: (code: DriverCancelReasonCode | null) => void;
  onReasonChange: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}

const PRESET_ORDER: DriverCancelReasonCode[] = [
  'customer_unreachable',
  'address_inaccessible',
  'vehicle_issue',
  'personal_emergency',
  'safety_concern',
  'other',
];

// The labels shown are looked up per language at render time (driver.cancel.reason.*);
// the English wording in DRIVER_CANCEL_REASON_LABELS is still what the merchant is sent.

/**
 * Driver-side cancel confirmation. Mirrors the customer
 * CancelOrderModal - preset chip row + free-form text below - but
 * uses the driver-specific reason set and surfaces the order number
 * up top so the driver doesn't second-guess which delivery they're
 * about to walk away from. Only ever shown when the order is in
 * `assigned` (the backend rejects cancels past that point). The
 * dialog itself is the shared DriverReasonDialog.
 */
export const DriverCancelOrderModal: React.FC<DriverCancelOrderModalProps> = ({
  orderNumber,
  reasonCode,
  reason,
  submitting,
  onReasonCodeChange,
  onReasonChange,
  onConfirm,
  onClose,
}) => {
  const { t } = useTranslator();
  const options = PRESET_ORDER.map((code) => ({ key: code, label: t(`driver.cancel.reason.${code}`) }));
  return (
  <DriverReasonDialog
    title={t('driver.cancel.title', { number: orderNumber })}
    description={t('driver.cancel.description')}
    options={options}
    selectedKey={reasonCode}
    onSelect={(key) => onReasonCodeChange(key as DriverCancelReasonCode | null)}
    textRequiredKey="other"
    text={reason}
    onTextChange={onReasonChange}
    maxLength={300}
    requiredPlaceholder={t('driver.reason.required')}
    optionalPlaceholder={t('driver.cancel.optional')}
    dismissLabel={t('driver.reason.keep')}
    confirmLabel={t('driver.cancel.confirm')}
    submittingLabel={t('driver.cancel.submitting')}
    submitting={submitting}
    onConfirm={onConfirm}
    onClose={onClose}
  />
  );
};

export default DriverCancelOrderModal;
