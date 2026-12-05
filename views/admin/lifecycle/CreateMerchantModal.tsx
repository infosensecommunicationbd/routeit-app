import React, { useEffect, useState } from 'react';
import ModalShell from '../../../components/common/ModalShell';
import RequiredMark from '../../../components/common/RequiredMark';
import { isValidEmail } from '../../../utils/validation';
import { createMerchant, type MerchantLifecycleRecord } from '../../../services/merchantLifecycle';

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15';

const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500';

/**
 * Create a merchant from the console.
 *
 * Until now merchants could only arrive by self-signup, which made sales-led
 * onboarding a database task. This provisions the same things signup does —
 * tenant, subdomain, owner membership — with one difference: no password is
 * set here. The owner is emailed a link, so a merchant created and never
 * claimed never becomes a usable account.
 */
const CreateMerchantModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onCreated: (merchant: MerchantLifecycleRecord, message?: string) => void;
}> = ({ open, onClose, onCreated }) => {
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [timezone, setTimezone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBusinessName('');
    setOwnerName('');
    setOwnerEmail('');
    setContactPhone('');
    setCurrency('USD');
    // Default to the admin's own zone — it is far more often right than a
    // hardcoded one, and the merchant can change it in settings.
    setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
    setError('');
    setBusy(false);
  }, [open]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!businessName.trim()) {
      setError('Enter the business name.');
      return;
    }
    if (!ownerName.trim()) {
      setError("Enter the owner's name.");
      return;
    }
    if (!isValidEmail(ownerEmail.trim())) {
      setError('Enter a valid owner email address.');
      return;
    }
    if (contactPhone.trim() && !/^\+[0-9]{7,16}$/.test(contactPhone.trim())) {
      setError('Phone number must start with + and include the country code.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const merchant = await createMerchant({
        business_name: businessName.trim(),
        owner_name: ownerName.trim(),
        owner_email: ownerEmail.trim(),
        contact_phone: contactPhone.trim() || null,
        currency: currency.trim().toUpperCase() || null,
        timezone: timezone.trim() || null,
      });
      onCreated(merchant, `${merchant.name} created at ${merchant.domain}. The owner has been emailed.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the merchant.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={open}
      title="Create a merchant"
      subtitle="Provisions the workspace and emails the owner a link to set their password."
      maxWidthClass="max-w-xl"
      isBusy={busy}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:border-slate-400 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-merchant-form"
            disabled={busy}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-slate-700 disabled:opacity-50"
          >
            {busy ? 'Creating…' : 'Create merchant'}
          </button>
        </div>
      }
    >
      <form id="create-merchant-form" onSubmit={submit} className="space-y-4">
        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
            {error}
          </p>
        )}

        <div>
          <label htmlFor="merchant-business" className={labelClass}>
            Business name<RequiredMark />
          </label>
          <input
            id="merchant-business"
            type="text"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Alpha Express"
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-slate-400">
            The merchant code and subdomain are derived from this.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="merchant-owner-name" className={labelClass}>
              Owner name<RequiredMark />
            </label>
            <input
              id="merchant-owner-name"
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Maria Garcia"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="merchant-owner-email" className={labelClass}>
              Owner email<RequiredMark />
            </label>
            <input
              id="merchant-owner-email"
              type="email"
              required
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="maria@alphaexpress.com"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="merchant-phone" className={labelClass}>
              Contact phone
            </label>
            <input
              id="merchant-phone"
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+15551234567"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="merchant-currency" className={labelClass}>
              Currency
            </label>
            <input
              id="merchant-currency"
              type="text"
              maxLength={3}
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              placeholder="USD"
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="merchant-timezone" className={labelClass}>
              Timezone
            </label>
            <input
              id="merchant-timezone"
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="America/New_York"
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-slate-400">
              The clock every order date is rendered in. The merchant can change it later.
            </p>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

export default CreateMerchantModal;
