import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  createDriverBankAccount,
  deleteDriverBankAccount,
  fetchDriverBankAccounts,
  setDefaultDriverBankAccount,
  updateDriverBankAccount,
  type DriverBankAccount,
  type DriverPayoutDestinationType,
} from '../../../../services/driverApp';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import RequiredMark from '../../../../components/common/RequiredMark';
import { INPUT_CLASS, LABEL_CLASS } from './constants';
import { useMerchantIsUnitedStates, validateAccountNumber, validateRoutingNumber } from './payoutValidation';
import { useDriverOnboarding } from '../system/DriverOnboardingContext';

/* ------------------------------------------------------------------ */
/*  Constants                                                           */
/* ------------------------------------------------------------------ */

const TYPE_OPTIONS: Array<{ value: DriverPayoutDestinationType; label: string }> = [
  { value: 'bank',           label: 'Bank transfer' },
  { value: 'paypal',         label: 'PayPal' },
  { value: 'card',           label: 'Debit / credit card' },
  { value: 'digital_wallet', label: 'Digital wallet' },
  { value: 'other',          label: 'Other app' },
];

/** Spelled-out kind shown after the method name ("Chase · Bank transfer"). */
const TYPE_KIND_LABEL: Record<string, string> = {
  bank:           'Bank transfer',
  paypal:         'PayPal',
  card:           'Card',
  digital_wallet: 'Digital wallet',
  other:          'Other app',
};

const FieldError: React.FC<{ message?: string }> = ({ message }) =>
  message ? <p role="alert" className="mt-1 text-[11px] font-medium text-rose-600">{message}</p> : null;

interface WalletOption { value: string; group: string }
const WALLET_OPTIONS: WalletOption[] = [
  { value: 'Venmo',       group: 'US wallets' },
  { value: 'Cash App',    group: 'US wallets' },
  { value: 'Zelle',       group: 'US wallets' },
  { value: 'Wise',        group: 'US wallets' },
  { value: 'Apple Pay',   group: 'US wallets' },
  { value: 'Google Pay',  group: 'US wallets' },
  { value: 'Wing Money',  group: 'Cambodia' },
  { value: 'Bakong',      group: 'Cambodia' },
  { value: 'True Money',  group: 'Cambodia' },
  { value: 'Pi Pay',      group: 'Cambodia' },
  { value: 'ABA Pay',     group: 'Cambodia' },
  { value: 'ACLEDA Pay',  group: 'Cambodia' },
];

interface CardNetwork { value: string; label: string }
const CARD_NETWORKS: CardNetwork[] = [
  { value: 'visa',       label: 'Visa' },
  { value: 'mastercard', label: 'Mastercard' },
  { value: 'amex',       label: 'American Express' },
  { value: 'discover',   label: 'Discover' },
  { value: 'unionpay',   label: 'UnionPay' },
  { value: 'jcb',        label: 'JCB' },
];

const WALLET_GROUPS = [...new Set(WALLET_OPTIONS.map((w) => w.group))];

/* ------------------------------------------------------------------ */
/*  Shared styles                                                       */
/* ------------------------------------------------------------------ */

// INPUT_CLASS + LABEL_CLASS are the shared settings-form primitives (see
// ./constants); SELECT_CLASS is local because it adds `appearance-none` for
// the native <select> chevron overlay and isn't shared elsewhere yet.
const SELECT_CLASS =
  'w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[12px] text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] focus:bg-white transition-all appearance-none';

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

const cardNetworkLabel = (key: string | null | undefined): string =>
  CARD_NETWORKS.find((n) => n.value === key)?.label ?? key ?? '';

/** Sub-line shown under bank_name in the account row display. */
const accountSubline = (account: DriverBankAccount): string => {
  const parts: string[] = [account.holder_name, account.account_number_masked];
  if (account.type === 'bank' && account.routing_number) parts.push(`Routing ${account.routing_number}`);
  if (account.type === 'card' && account.routing_number) parts.push(`Exp ${account.routing_number}`);
  return parts.join(' · ');
};

/* ------------------------------------------------------------------ */
/*  AccountRow                                                          */
/* ------------------------------------------------------------------ */

interface AccountRowProps {
  account: DriverBankAccount;
  editing: boolean;
  onEdit: (id: number) => void;
  onCancelEdit: () => void;
  onSave: (id: number, patch: Record<string, string>) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onSetDefault: (id: number) => Promise<void>;
  busy: boolean;
}

const AccountRow: React.FC<AccountRowProps> = ({
  account, editing, onEdit, onCancelEdit, onSave, onDelete, onSetDefault, busy,
}) => {
  const isCard   = account.type === 'card';
  const isBank   = account.type === 'bank';
  const isWallet = account.type === 'digital_wallet';

  const [form, setForm] = useState({
    holderName:    account.holder_name,
    bankName:      account.bank_name,
    accountNumber: '',
    routingNumber: account.routing_number || '',
    address:       account.address || '',
    cardType:      account.card_type || '',
  });
  const [rowError, setRowError] = useState<string | null>(null);
  // Delete is destructive (the method can no longer receive payouts), so the
  // row button opens the shared ConfirmDialog instead of firing directly.
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    setForm({
      holderName:    account.holder_name,
      bankName:      account.bank_name,
      accountNumber: '',
      routingNumber: account.routing_number || '',
      address:       account.address || '',
      cardType:      account.card_type || '',
    });
    setRowError(null);
  }, [editing, account.holder_name, account.bank_name, account.routing_number, account.address, account.card_type]);

  const merchantIsUs = useMerchantIsUnitedStates();

  const handleSave = async () => {
    if (!form.holderName.trim() || !form.bankName.trim()) {
      setRowError('Holder name and method name are required.');
      return;
    }
    // A new account number is optional here (blank keeps the saved one), but a
    // typed one — and the routing number — must still look right.
    if (isBank) {
      const accountErr = form.accountNumber.trim() ? validateAccountNumber(form.accountNumber) : null;
      const routingErr = validateRoutingNumber(form.routingNumber, merchantIsUs);
      if (accountErr || routingErr) {
        setRowError(accountErr ?? routingErr);
        return;
      }
    }
    setRowError(null);
    try {
      const patch: Record<string, string> = {
        holder_name: form.holderName.trim(),
        bank_name:   form.bankName.trim(),
      };
      if (form.accountNumber.trim()) {
        patch.account_number = isBank ? form.accountNumber.replace(/[\s-]/g, '') : form.accountNumber.trim();
      }
      if (isBank) patch.routing_number = form.routingNumber.replace(/[\s-]/g, '');
      else if (isCard) patch.routing_number = form.routingNumber.trim();
      if (isBank)  patch.address   = form.address.trim();
      if (isCard)  patch.card_type = form.cardType.trim();
      await onSave(account.id, patch);
    } catch (err) {
      setRowError(err instanceof Error ? err.message : 'Failed to save.');
    }
  };

  const handleDelete = async () => {
    setRowError(null);
    try { await onDelete(account.id); }
    catch (err) { setRowError(err instanceof Error ? err.message : 'Cannot delete this account.'); }
  };

  if (editing) {
    return (
      <div className="rounded-lg border border-[#2548AB]/30 bg-[#2548AB]/5 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Account holder name<RequiredMark /></label>
            <input type="text" value={form.holderName}
              onChange={(e) => setForm((f) => ({ ...f, holderName: e.target.value }))}
              className={INPUT_CLASS} />
          </div>

          {/* Bank name / app name - always shown, but label varies */}
          {!isWallet && (
            <div>
              <label className={LABEL_CLASS}>
                {isCard ? 'Card network' : isBank ? 'Bank name' : 'App / service name'}<RequiredMark />
              </label>
              {isCard ? (
                <div className="relative">
                  <select value={form.cardType}
                    onChange={(e) => {
                      const net = CARD_NETWORKS.find((n) => n.value === e.target.value);
                      setForm((f) => ({ ...f, cardType: e.target.value, bankName: net?.label ?? f.bankName }));
                    }}
                    className={SELECT_CLASS}>
                    <option value="">Select network</option>
                    {CARD_NETWORKS.map((n) => (
                      <option key={n.value} value={n.value}>{n.label}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <input type="text" value={form.bankName}
                  onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
                  className={INPUT_CLASS}
                  placeholder={isBank ? 'e.g. Chase' : 'e.g. Venmo'} />
              )}
            </div>
          )}

          {isWallet && (
            <div>
              <label className={LABEL_CLASS}>Wallet name<RequiredMark /></label>
              <input type="text" value={form.bankName}
                onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
                className={INPUT_CLASS}
                placeholder="e.g. Venmo" />
            </div>
          )}

          <div>
            <label className={LABEL_CLASS}>
              {isCard ? 'Card number' : isBank ? 'Account number' : 'Email / handle / phone'}
            </label>
            <input type="text" value={form.accountNumber}
              onChange={(e) => setForm((f) => ({ ...f, accountNumber: e.target.value }))}
              placeholder={`Leave blank to keep ${account.account_number_masked}`}
              className={INPUT_CLASS} />
            <p className="text-[10px] text-gray-500 mt-1">
              For security, the saved value is never echoed back. Type a new one to replace it.
            </p>
          </div>

          {isBank && (
            <div>
              <label className={LABEL_CLASS}>Routing number<RequiredMark /></label>
              <input type="text" inputMode="numeric" value={form.routingNumber}
                onChange={(e) => setForm((f) => ({ ...f, routingNumber: e.target.value }))}
                className={INPUT_CLASS} placeholder="021000021" />
            </div>
          )}

          {isCard && (
            <div>
              <label className={LABEL_CLASS}>Expiry (MM/YY)</label>
              <input type="text" value={form.routingNumber}
                onChange={(e) => setForm((f) => ({ ...f, routingNumber: e.target.value }))}
                className={INPUT_CLASS} placeholder="12/27" maxLength={5} />
            </div>
          )}

          {(isBank || isCard) && (
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>
                {isCard ? 'Billing address' : 'Bank address'}
              </label>
              <input type="text" value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                className={INPUT_CLASS}
                placeholder="e.g. 123 Main St, New York, NY 10001" />
            </div>
          )}
        </div>

        {rowError && <p className="mt-2 text-[11px] font-medium text-rose-600">{rowError}</p>}
        <div className="flex items-center gap-2 mt-4">
          <button onClick={() => void handleSave()} disabled={busy}
            className="px-4 py-1.5 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:opacity-60">
            {busy ? 'Saving…' : 'Save changes'}
          </button>
          <button onClick={onCancelEdit} disabled={busy}
            className="px-4 py-1.5 text-[12px] font-medium text-gray-700 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50">
            Cancel
          </button>
        </div>
      </div>
    );
  }

  // Display label for the delete confirm - mirrors the row title, plus the
  // masked digits so the driver knows exactly which method goes away.
  const rowTitle = account.type === 'card' && account.card_type
    ? `${cardNetworkLabel(account.card_type)} ****${account.account_number_last4}`
    : account.bank_name;
  const rowKind = TYPE_KIND_LABEL[account.type] ?? 'Other';
  const methodLabel = account.type === 'card' && account.card_type
    ? `${cardNetworkLabel(account.card_type)} ****${account.account_number_last4}`
    : `${account.bank_name} ${account.account_number_masked}`;

  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 hover:border-gray-300 transition-colors">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-lg bg-[#2548AB]/10 flex items-center justify-center shrink-0">
          <svg className="h-5 w-5 text-[#2548AB]" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {/* "Chase · Bank transfer" — one line, the kind spelled out. The
                suffix is dropped when it only repeats the name (PayPal). */}
            <p className="text-[13px] font-semibold text-gray-900">
              {rowTitle}
              {rowKind && rowKind.toLowerCase() !== rowTitle.toLowerCase() && (
                <span className="font-normal text-gray-500"> · {rowKind}</span>
              )}
            </p>
            {account.is_default && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                Default
              </span>
            )}
            {/* Both states are badged, matching the merchant's payout-methods
                review card — an unverified destination flags every payout
                request to it, so the driver should see that before asking. */}
            {account.is_verified ? (
              <span
                className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
                title={`Verified by your merchant${account.verified_by ? ` (${account.verified_by})` : ''}`}
              >
                Verified
              </span>
            ) : (
              <span
                className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700"
                title="Your merchant hasn't verified this method yet — payouts to it are held for review until they do"
              >
                Not verified
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">{accountSubline(account)}</p>
          {account.address && (
            <p className="text-[11px] text-gray-400 mt-0.5 truncate">{account.address}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!account.is_default && (
            <button onClick={() => void onSetDefault(account.id)} disabled={busy}
              className="px-2.5 py-1.5 text-[11px] font-semibold text-gray-700 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors disabled:opacity-50">
              Set default
            </button>
          )}
          <button onClick={() => onEdit(account.id)} disabled={busy}
            className="px-2.5 py-1.5 text-[11px] font-semibold text-gray-700 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors disabled:opacity-50">
            Edit
          </button>
          <button onClick={() => setConfirmingDelete(true)} disabled={busy}
            className="px-2.5 py-1.5 text-[11px] font-semibold text-red-700 rounded-lg border border-red-200 hover:bg-red-50 transition-colors disabled:opacity-50">
            Delete
          </button>
        </div>
      </div>
      {rowError && <p className="mt-2 ml-14 text-[11px] font-medium text-rose-600">{rowError}</p>}
      <ConfirmDialog
        open={confirmingDelete}
        title="Delete this payout method?"
        message={<><span className="font-semibold">{methodLabel}</span> is removed and can no longer receive payouts.</>}
        confirmLabel="Delete method"
        variant="danger"
        onConfirm={() => { setConfirmingDelete(false); void handleDelete(); }}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  AddAccountForm                                                      */
/* ------------------------------------------------------------------ */

interface AddFormState {
  type: DriverPayoutDestinationType;
  holderName: string;
  bankName: string;
  accountNumber: string;
  routingNumber: string;
  address: string;
  cardType: string;
  walletProvider: string;
  customWalletName: string;
  setDefault: boolean;
}

const emptyForm: AddFormState = {
  type:             'bank',
  holderName:       '',
  bankName:         '',
  accountNumber:    '',
  routingNumber:    '',
  address:          '',
  cardType:         '',
  walletProvider:   '',
  customWalletName: '',
  setDefault:       false,
};

interface AddAccountFormProps {
  hasAccounts: boolean;
  onAdd: (input: {
    type: DriverPayoutDestinationType;
    holder_name: string;
    bank_name: string;
    account_number: string;
    routing_number: string;
    address: string;
    card_type: string;
    is_default: boolean;
  }) => Promise<void>;
  busy: boolean;
}

const AddAccountForm: React.FC<AddAccountFormProps> = ({ hasAccounts, onAdd, busy }) => {
  const [form, setForm] = useState<AddFormState>(emptyForm);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Inline errors by field, filled when "Add payout method" is pressed. */
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const merchantIsUs = useMerchantIsUnitedStates();

  const isBank   = form.type === 'bank';
  const isPaypal = form.type === 'paypal';
  const isCard   = form.type === 'card';
  const isWallet = form.type === 'digital_wallet';

  const resolvedBankName = (): string => {
    if (isPaypal) return 'PayPal';
    if (isCard)   return CARD_NETWORKS.find((n) => n.value === form.cardType)?.label ?? '';
    if (isWallet) return form.walletProvider === '__custom__' ? form.customWalletName : form.walletProvider;
    return form.bankName;
  };

  /** Every problem with the form as it stands, by field. Empty = good to send. */
  const validate = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (!form.holderName.trim()) errs.holderName = 'Enter the account holder name.';
    if (isBank) {
      if (!form.bankName.trim()) errs.bankName = 'Enter the bank name.';
      const accountErr = validateAccountNumber(form.accountNumber);
      if (accountErr) errs.accountNumber = accountErr;
      const routingErr = validateRoutingNumber(form.routingNumber, merchantIsUs);
      if (routingErr) errs.routingNumber = routingErr;
    } else {
      if (!form.accountNumber.trim()) {
        errs.accountNumber = isCard ? 'Enter the card number.' : isPaypal ? 'Enter the PayPal email.' : 'Enter the phone, email or handle.';
      }
      if (isCard && !form.cardType) errs.cardType = 'Select the card network.';
      if (isWallet && !form.walletProvider) errs.walletProvider = 'Select a wallet.';
      if (isWallet && form.walletProvider === '__custom__' && !form.customWalletName.trim()) errs.customWalletName = 'Enter the app name.';
      if (!isPaypal && !isCard && !isWallet && !form.bankName.trim()) errs.bankName = 'Enter the app or service name.';
    }
    return errs;
  };

  const clearFieldError = (key: string) =>
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });

  const changeType = (type: DriverPayoutDestinationType) => {
    setFieldErrors({});
    setForm({ ...emptyForm, type, setDefault: form.setDefault });
  };

  const handleAdd = async () => {
    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setError(null);
    try {
      await onAdd({
        type:           form.type,
        holder_name:    form.holderName.trim(),
        bank_name:      resolvedBankName(),
        // Bank numbers are sent as plain digits (spaces / hyphens dropped).
        account_number: isBank ? form.accountNumber.replace(/[\s-]/g, '') : form.accountNumber.trim(),
        routing_number: isBank ? form.routingNumber.replace(/[\s-]/g, '') : isCard ? form.routingNumber.trim() : '',
        address:        (isBank || isCard) ? form.address.trim() : '',
        card_type:      isCard ? form.cardType : '',
        is_default:     form.setDefault || !hasAccounts,
      });
      setForm(emptyForm);
      setFeedback('Payout method added');
      setTimeout(() => setFeedback(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add payout method.');
    }
  };

  return (
    <div>
      {/* Type selector */}
      <div className="mb-5">
        <label className={LABEL_CLASS}>Method type</label>
        <div className="relative">
          <select
            value={form.type}
            onChange={(e) => changeType(e.target.value as DriverPayoutDestinationType)}
            className={`${SELECT_CLASS} pr-8`}
          >
            {TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Holder name - always shown */}
        <div>
          <label className={LABEL_CLASS}>Account holder name<RequiredMark /></label>
          <input type="text" value={form.holderName}
            onChange={(e) => { setForm((f) => ({ ...f, holderName: e.target.value })); clearFieldError('holderName'); }}
            placeholder="e.g. Jane Doe"
            className={INPUT_CLASS} />
          <FieldError message={fieldErrors.holderName} />
        </div>

        {/* ---- BANK ---- */}
        {isBank && (
          <div>
            <label className={LABEL_CLASS}>Bank name<RequiredMark /></label>
            <input type="text" value={form.bankName}
              onChange={(e) => { setForm((f) => ({ ...f, bankName: e.target.value })); clearFieldError('bankName'); }}
              placeholder="e.g. Chase, Wells Fargo, ACLEDA"
              className={INPUT_CLASS} />
            <FieldError message={fieldErrors.bankName} />
          </div>
        )}
        {isBank && (
          <div>
            <label className={LABEL_CLASS}>Account number<RequiredMark /></label>
            <input type="text" inputMode="numeric" value={form.accountNumber}
              onChange={(e) => { setForm((f) => ({ ...f, accountNumber: e.target.value })); clearFieldError('accountNumber'); }}
              placeholder="0123456789"
              className={INPUT_CLASS} />
            <FieldError message={fieldErrors.accountNumber} />
          </div>
        )}
        {isBank && (
          <div>
            <label className={LABEL_CLASS}>Routing number<RequiredMark /></label>
            <input type="text" inputMode="numeric" value={form.routingNumber}
              onChange={(e) => { setForm((f) => ({ ...f, routingNumber: e.target.value })); clearFieldError('routingNumber'); }}
              placeholder="021000021"
              className={INPUT_CLASS} />
            <FieldError message={fieldErrors.routingNumber} />
          </div>
        )}
        {isBank && (
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Bank address <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="e.g. 123 Main St, New York, NY 10001"
              className={INPUT_CLASS} />
          </div>
        )}

        {/* ---- PAYPAL ---- */}
        {isPaypal && (
          <div>
            <label className={LABEL_CLASS}>PayPal email<RequiredMark /></label>
            <input type="email" value={form.accountNumber}
              onChange={(e) => { setForm((f) => ({ ...f, accountNumber: e.target.value })); clearFieldError('accountNumber'); }}
              placeholder="name@email.com"
              className={INPUT_CLASS} />
            <FieldError message={fieldErrors.accountNumber} />
          </div>
        )}

        {/* ---- CARD ---- */}
        {isCard && (
          <div>
            <label className={LABEL_CLASS}>Card network<RequiredMark /></label>
            <div className="relative">
              <select value={form.cardType}
                onChange={(e) => { setForm((f) => ({ ...f, cardType: e.target.value })); clearFieldError('cardType'); }}
                className={`${SELECT_CLASS} pr-8`}>
                <option value="">Select network</option>
                {CARD_NETWORKS.map((n) => (
                  <option key={n.value} value={n.value}>{n.label}</option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            </div>
            <FieldError message={fieldErrors.cardType} />
          </div>
        )}
        {isCard && (
          <div>
            <label className={LABEL_CLASS}>Card number<RequiredMark /></label>
            <input type="text" inputMode="numeric" value={form.accountNumber}
              onChange={(e) => { setForm((f) => ({ ...f, accountNumber: e.target.value.replace(/\D/g, '') })); clearFieldError('accountNumber'); }}
              placeholder="1234 5678 9012 3456" maxLength={19}
              className={INPUT_CLASS} />
            <FieldError message={fieldErrors.accountNumber} />
          </div>
        )}
        {isCard && (
          <div>
            <label className={LABEL_CLASS}>Expiry (MM/YY)</label>
            <input type="text" value={form.routingNumber}
              onChange={(e) => setForm((f) => ({ ...f, routingNumber: e.target.value }))}
              placeholder="12/27" maxLength={5}
              className={INPUT_CLASS} />
          </div>
        )}
        {isCard && (
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Billing address <span className="font-normal text-gray-400">(optional)</span></label>
            <input type="text" value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="e.g. 123 Main St, New York, NY 10001"
              className={INPUT_CLASS} />
          </div>
        )}

        {/* ---- DIGITAL WALLET ---- */}
        {isWallet && (
          <div>
            <label className={LABEL_CLASS}>Wallet<RequiredMark /></label>
            <div className="relative">
              <select value={form.walletProvider}
                onChange={(e) => { setForm((f) => ({ ...f, walletProvider: e.target.value, customWalletName: '' })); clearFieldError('walletProvider'); }}
                className={`${SELECT_CLASS} pr-8`}>
                <option value="">Select wallet</option>
                {WALLET_GROUPS.map((group) => (
                  <optgroup key={group} label={group}>
                    {WALLET_OPTIONS.filter((w) => w.group === group).map((w) => (
                      <option key={w.value} value={w.value}>{w.value}</option>
                    ))}
                  </optgroup>
                ))}
                <option value="__custom__">Other (custom)</option>
              </select>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            </div>
            <FieldError message={fieldErrors.walletProvider} />
          </div>
        )}
        {isWallet && form.walletProvider === '__custom__' && (
          <div>
            <label className={LABEL_CLASS}>App name<RequiredMark /></label>
            <input type="text" value={form.customWalletName}
              onChange={(e) => { setForm((f) => ({ ...f, customWalletName: e.target.value })); clearFieldError('customWalletName'); }}
              placeholder="App name"
              className={INPUT_CLASS} />
            <FieldError message={fieldErrors.customWalletName} />
          </div>
        )}
        {isWallet && (
          <div>
            <label className={LABEL_CLASS}>Phone / email / handle<RequiredMark /></label>
            <input type="text" value={form.accountNumber}
              onChange={(e) => { setForm((f) => ({ ...f, accountNumber: e.target.value })); clearFieldError('accountNumber'); }}
              placeholder="e.g. @handle or name@email.com"
              className={INPUT_CLASS} />
            <FieldError message={fieldErrors.accountNumber} />
          </div>
        )}

        {/* ---- OTHER ---- */}
        {!isBank && !isPaypal && !isCard && !isWallet && (
          <div>
            <label className={LABEL_CLASS}>App / service name<RequiredMark /></label>
            <input type="text" value={form.bankName}
              onChange={(e) => { setForm((f) => ({ ...f, bankName: e.target.value })); clearFieldError('bankName'); }}
              placeholder="App name"
              className={INPUT_CLASS} />
            <FieldError message={fieldErrors.bankName} />
          </div>
        )}
        {!isBank && !isPaypal && !isCard && !isWallet && (
          <div>
            <label className={LABEL_CLASS}>Email / handle / phone<RequiredMark /></label>
            <input type="text" value={form.accountNumber}
              onChange={(e) => { setForm((f) => ({ ...f, accountNumber: e.target.value })); clearFieldError('accountNumber'); }}
              placeholder="e.g. @handle or name@email.com"
              className={INPUT_CLASS} />
            <FieldError message={fieldErrors.accountNumber} />
          </div>
        )}
      </div>

      <label className="flex items-center gap-2 mt-4 cursor-pointer select-none">
        <input type="checkbox" checked={form.setDefault}
          onChange={(e) => setForm((f) => ({ ...f, setDefault: e.target.checked }))}
          className="h-4 w-4 rounded border-gray-300 text-[#2548AB] focus:ring-[#2548AB]/20" />
        <span className="text-[12px] text-gray-700">Set as default method</span>
      </label>

      {error && <p className="mt-3 text-[11px] font-medium text-rose-600">{error}</p>}

      <div className="flex items-center gap-3 mt-5">
        <button
          onClick={() => void handleAdd()}
          disabled={busy}
          className="px-6 py-2 bg-[#2548AB] text-white text-[12px] font-medium rounded-lg hover:bg-[#1a3278] transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? 'Adding…' : 'Add payout method'}
        </button>
        {feedback && (
          <span className="text-[12px] font-medium text-emerald-700">{feedback}</span>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  BankAccountsTab                                                     */
/* ------------------------------------------------------------------ */

const BankAccountsTab: React.FC = () => {
  const [accounts, setAccounts]   = useState<DriverBankAccount[]>([]);
  const [loading, setLoading]     = useState(true);
  const [busy, setBusy]           = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  // "A payout account" is an onboarding requirement, and adding or removing
  // one here is not a settings save — so nothing else re-reads `/driver/me`.
  // Re-evaluate after every change so the checklist (and the verification
  // flow's step list) tick over without a reload.
  const { refresh: refreshOnboarding } = useDriverOnboarding();
  const accountsSignature = accounts.map((a) => a.id).join('|');
  const accountsSyncedOnce = useRef(false);
  useEffect(() => {
    // Skip the initial load — the provider's own fetch just evaluated the gate.
    if (!accountsSyncedOnce.current) { accountsSyncedOnce.current = true; return; }
    void refreshOnboarding();
  }, [accountsSignature, refreshOnboarding]);

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchDriverBankAccounts();
      setAccounts(list);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load payout methods.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const handleAdd = useCallback(async (input: {
    type: DriverPayoutDestinationType;
    holder_name: string;
    bank_name: string;
    account_number: string;
    routing_number: string;
    address: string;
    card_type: string;
    is_default: boolean;
  }) => {
    setBusy(true);
    try {
      await createDriverBankAccount({
        type:           input.type,
        holder_name:    input.holder_name,
        bank_name:      input.bank_name,
        account_number: input.account_number,
        routing_number: input.routing_number || undefined,
        address:        input.address || undefined,
        card_type:      input.card_type || undefined,
        is_default:     input.is_default,
      });
      await reload();
    } finally {
      setBusy(false);
    }
  }, [reload]);

  const handleSave = useCallback(async (id: number, patch: Record<string, string>) => {
    setBusy(true);
    try {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(patch)) {
        if (k === 'account_number' && !v) continue;
        cleaned[k] = v;
      }
      await updateDriverBankAccount(id, cleaned);
      setEditingId(null);
      await reload();
    } finally {
      setBusy(false);
    }
  }, [reload]);

  const handleDelete = useCallback(async (id: number) => {
    setBusy(true);
    try { await deleteDriverBankAccount(id); await reload(); }
    finally { setBusy(false); }
  }, [reload]);

  const handleSetDefault = useCallback(async (id: number) => {
    setBusy(true);
    try { await setDefaultDriverBankAccount(id); await reload(); }
    finally { setBusy(false); }
  }, [reload]);

  return (
    <div className="space-y-6">
      {/* Saved methods */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-[13px] font-semibold text-gray-900">Payout methods</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Bank accounts, cards, or digital wallets used to receive your payouts.
            Your merchant reviews and verifies each method — editing a verified one clears its verification until they re-approve it.
          </p>
        </div>
        <div className="p-6">
          {loading ? (
            <p className="text-[12px] text-gray-500 italic">Loading...</p>
          ) : loadError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-medium text-red-700">
              {loadError}
            </div>
          ) : accounts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-6 py-10 text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-white border border-gray-200 flex items-center justify-center mb-3">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              <p className="text-[12px] font-semibold text-gray-700">No payout methods yet</p>
              <p className="text-[11px] text-gray-500 mt-0.5">Add one below to request payouts.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {accounts.map((account) => (
                <AccountRow
                  key={account.id}
                  account={account}
                  editing={editingId === account.id}
                  onEdit={setEditingId}
                  onCancelEdit={() => setEditingId(null)}
                  onSave={handleSave}
                  onDelete={handleDelete}
                  onSetDefault={handleSetDefault}
                  busy={busy}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-[13px] font-semibold text-gray-900">Add payout method</h3>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Bank transfer, PayPal, debit / credit card, digital wallet (<span data-no-sentence-case="true">Venmo, Cash App, Wing Money, Bakong…</span>), or any other app.
          </p>
        </div>
        <div className="p-6">
          <AddAccountForm hasAccounts={accounts.length > 0} onAdd={handleAdd} busy={busy} />
        </div>
      </div>
    </div>
  );
};

export default BankAccountsTab;
