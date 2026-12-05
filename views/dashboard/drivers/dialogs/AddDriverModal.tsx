import React, { useState } from 'react';
import type { Driver } from '../../../../data/mockDashboardData';
import CountryPhoneInput from '../../../../components/common/CountryPhoneInput';
import { useMerchantLockedPhoneCountry } from '../../../../utils/useMerchantCountry';
import AddressInput, { emptyAddressInputValue, type AddressInputValue } from '../../../../components/common/AddressInput';
import PasswordField from '../../../../components/common/PasswordField';
import TemporaryPasswordPanel from '../../../../components/common/TemporaryPasswordPanel';
import AvatarUpload from '../../../../components/common/AvatarUpload';
import RequiredMark from '../../../../components/common/RequiredMark';
import ModalOverlay from '../../../../components/common/ModalOverlay';
import VehicleTypePicker from './addDriver/VehicleTypePicker';
import { useActiveBranch } from '../../../../components/common/ActiveBranchProvider';
import { isValidEmail } from '../../../../utils/validation';

export interface AddDriverPayload {
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  // Optional: blank means "no merchant-set password" - the API then emails
  // a brand-new driver a temporary one, and attaches an existing Routeit
  // account as-is (a supplied password for a claimed account is refused).
  password?: string;
  password_confirmation?: string;
  vehicle_type: Driver['vehicle']['type'];
  vehicle_model?: string;
  vehicle_plate?: string;
  location_id?: number | null;
  home_address?: string;
  home_latitude?: number | null;
  home_longitude?: number | null;
  photoFile?: File | null;
  referral_code?: string;
}

/** What the create flow hands back when the API issued a temporary
 *  password for the new driver. The modal swaps to the show-once panel
 *  instead of closing, so the merchant can hand the password over. */
export interface AddDriverResult {
  temporaryPassword?: string;
  tempPasswordExpiresAt?: string | null;
}

interface AddDriverModalProps {
  onClose: () => void;
  onAddDriver: (payload: AddDriverPayload) => void | AddDriverResult | Promise<void | AddDriverResult>;
  isSubmitting?: boolean;
  submitError?: string | null;
}

const isValidPassword = (value: string): boolean =>
  value.length >= 8 && /[A-Za-z]/.test(value) && /[0-9]/.test(value) && !/\s/.test(value);

// Mirrors the customer modal's shared inputClass/labelClass (addCustomer/constants.ts)
// so both create dialogs render identically in light and dark mode.
const inputCls = (errored = false) =>
  `w-full min-w-0 box-border px-3 py-2 bg-white border rounded-xl text-[12px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 transition-all overflow-hidden dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 ${
    errored
      ? 'border-red-300 focus:ring-red-200 focus:border-red-400 dark:border-rose-400/60'
      : 'border-gray-200 focus:ring-[#2548AB]/20 focus:border-[#2548AB]/40 dark:border-slate-600'
  }`;
const labelCls = 'block text-[11px] font-medium text-gray-700 mb-1 uppercase tracking-wide dark:text-slate-300';
const helperCls = 'mt-1 text-[10px] text-gray-500 dark:text-slate-400';

export const AddDriverModal: React.FC<AddDriverModalProps> = ({
  onClose,
  onAddDriver,
  isSubmitting = false,
  submitError = null,
}) => {
  // The driver's dial code IS the merchant's — a merchant's drivers work in the
  // merchant's country — so the picker is locked to it, exactly as the driver
  // sign-up page locks it. It used to be a free picker that merely defaulted
  // here, so staff could file a driver under any country's code. Legacy
  // tenants with no country keep a free picker.
  const merchantPhoneCountry = useMerchantLockedPhoneCountry();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [vehicleType, setVehicleType] = useState<Driver['vehicle']['type']>('car');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  // Branch assignment. Defaults to the active branch so a driver added
  // while viewing a branch lands in it; the merchant can change it here.
  const { locations, activeLocationId } = useActiveBranch();
  const [locationId, setLocationId] = useState<number | null>(activeLocationId);
  const [referralCode, setReferralCode] = useState('');
  const [homeAddressValue, setHomeAddressValue] = useState<AddressInputValue>(emptyAddressInputValue());
  // `photoPreviewUrl` is the local blob: preview that drives the avatar UI;
  // `photoFile` is the compressed File AvatarUpload hands back, uploaded with
  // the create payload. AvatarUpload owns the blob lifecycle (compress, revoke).
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  // Set when the create response carried a temporary password: the modal
  // swaps the form for the show-once panel instead of closing.
  const [issuedTemp, setIssuedTemp] = useState<{ password: string; expiresAt: string | null } | null>(null);

  const composedName = `${firstName.trim()} ${lastName.trim()}`.trim();

  const validation = {
    firstName: firstName.trim().length > 0,
    lastName: lastName.trim().length > 0,
    email: !email.trim() || isValidEmail(email.trim()),
    phone: phone.trim().length > 0,
    vehicleType: !!vehicleType,
    password: password === '' || isValidPassword(password),
    passwordConfirm: password === passwordConfirm,
  };
  const canSubmit = Object.values(validation).every(Boolean);

  const showFieldError = (field: keyof typeof validation) => touched[field] && !validation[field];

  const handleSubmit = async () => {
    setTouched({
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      vehicleType: true,
      password: true,
      passwordConfirm: true,
    });
    if (!canSubmit || isSubmitting) return;
    const result = await onAddDriver({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim() || undefined,
      phone: phone.trim(),
      password: password || undefined,
      password_confirmation: password ? passwordConfirm : undefined,
      vehicle_type: vehicleType,
      vehicle_model: vehicleModel.trim() || undefined,
      vehicle_plate: vehiclePlate.trim() || undefined,
      location_id: locationId,
      home_address: homeAddressValue.street.trim() || undefined,
      home_latitude: homeAddressValue.latitude,
      home_longitude: homeAddressValue.longitude,
      photoFile,
      referral_code: referralCode.trim() || undefined,
    });
    // `onAddDriver` may resolve with nothing (the caller closed the modal
    // itself), so check for a result before reading the password off it.
    if (result && result.temporaryPassword) {
      setIssuedTemp({
        password: result.temporaryPassword,
        expiresAt: result.tempPasswordExpiresAt ?? null,
      });
    }
  };

  return (
    // Escape stays blocked while the one-time temporary password is on screen.
    <ModalOverlay title="Add driver" onClose={onClose} busy={isSubmitting || !!issuedTemp}>
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden dark:bg-slate-800" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-gray-100 px-5 py-3 flex items-center justify-between dark:border-slate-700">
          <div>
            <h2 className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">Add driver</h2>
            <p className="text-[11px] text-gray-400 dark:text-slate-500">Add a new driver to your fleet</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors dark:text-slate-500 dark:hover:text-slate-300 dark:hover:bg-slate-700">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {issuedTemp ? (
          <div className="p-5">
            <p className="mb-3 text-[12px] text-gray-600 dark:text-slate-300">
              Driver added. The password was also emailed to them, but email can fail — hand it over now so they can sign in.
            </p>
            <TemporaryPasswordPanel password={issuedTemp.password} expiresAt={issuedTemp.expiresAt} onDone={onClose} />
          </div>
        ) : (
          <>
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Avatar + name row — first / last split (matches AddCustomerModal). */}
          <div className="flex items-start gap-3">
            <AvatarUpload
              name={composedName}
              avatar={photoPreviewUrl}
              onAvatarChange={(url, file) => {
                setPhotoPreviewUrl(url);
                setPhotoFile(file ?? null);
              }}
              size="sm"
            />
            <div className="flex-1 min-w-0 grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>First name<RequiredMark /></label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, firstName: true }))}
                  placeholder="e.g. John"
                  className={inputCls(showFieldError('firstName'))}
                />
                {showFieldError('firstName') && <p className="mt-1 text-[10px] text-red-500">First name is required.</p>}
              </div>
              <div>
                <label className={labelCls}>Last name<RequiredMark /></label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, lastName: true }))}
                  placeholder="e.g. Smith"
                  className={inputCls(showFieldError('lastName'))}
                />
                {showFieldError('lastName') && <p className="mt-1 text-[10px] text-red-500">Last name is required.</p>}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                placeholder="e.g. email@example.com"
                className={inputCls(showFieldError('email'))}
              />
              {showFieldError('email') && <p className="mt-1 text-[10px] text-red-500">Enter a valid email.</p>}
            </div>
            <div>
              <label className={labelCls}>Phone<RequiredMark /></label>
              <CountryPhoneInput
                value={phone}
                onChange={setPhone}
                {...merchantPhoneCountry}
                compact
                required
              />
              {showFieldError('phone') && <p className="mt-1 text-[10px] text-red-500">Phone number is required.</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <PasswordField
              label="Password"
              value={password}
              onChange={setPassword}
              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              placeholder="Min. 8 chars, letter + number"
              error={showFieldError('password') ? 'Password must be at least 8 characters and include a letter and a number.' : null}
              helperText={!showFieldError('password') ? (password ? 'Driver will use this password to log in to the driver portal' : 'Optional. Leave blank and we email them a temporary password — or, if they already have a Routeit account, they keep their existing password.') : undefined}
              labelClass={labelCls}
            />
            <PasswordField
              label="Confirm password"
              value={passwordConfirm}
              onChange={setPasswordConfirm}
              onBlur={() => setTouched((t) => ({ ...t, passwordConfirm: true }))}
              placeholder="Re-enter the password"
              error={showFieldError('passwordConfirm') ? 'Passwords do not match.' : null}
              labelClass={labelCls}
            />
          </div>

          <VehicleTypePicker value={vehicleType} onChange={setVehicleType} />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Vehicle model</label>
              <input type="text" value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} placeholder="e.g. Toyota Corolla" className={inputCls()} />
            </div>
            <div>
              <label className={labelCls}>License plate</label>
              <input type="text" value={vehiclePlate} onChange={(e) => setVehiclePlate(e.target.value)} placeholder="e.g. ABC-1234" className={inputCls()} />
            </div>
          </div>

          {locations.length > 0 && (
            <div>
              <label className={labelCls}>Branch</label>
              <select
                value={locationId ?? ''}
                onChange={(e) => setLocationId(e.target.value ? Number(e.target.value) : null)}
                className={`${inputCls()} appearance-none cursor-pointer`}
              >
                <option value="">No branch (all)</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>{loc.name}</option>
                ))}
              </select>
              <p className={helperCls}>The branch this driver works out of.</p>
            </div>
          )}

          <div>
            <label className={labelCls}>Referral code</label>
            <input
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
              placeholder="Optional — code of the driver who referred them"
              className={inputCls()}
            />
            <p className={helperCls}>If this driver was referred, enter the referrer's code to credit them once this driver completes their first delivery.</p>
          </div>

          {/* Home address is optional here — nothing enforces it (not this
              form's validation, not the API), so it must not wear the
              required mark. The driver's own onboarding collects their home
              location, with map coordinates, before they can work. */}
          <AddressInput value={homeAddressValue} onChange={setHomeAddressValue} pinType="pickup" />
          <p className={helperCls}>
            Optional. Used as the driver's starting position on the map when GPS is unavailable.
          </p>

          {/* No document statuses here. Documents are evidence the driver
              uploads from their app; the merchant reviews them on the
              driver's detail page. Letting this form mark them "Verified"
              with nothing on file wrote a status no surface ever read back —
              the driver stayed unverified while the merchant believed
              otherwise. */}
          <div className="rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[11px] text-gray-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <p className="font-semibold text-gray-800 dark:text-slate-200">Documents come from the driver</p>
            <p className="mt-0.5">License, insurance, vehicle registration and vehicle photos are uploaded by the driver from their app. You review and verify them on the driver's detail page once they're in.</p>
          </div>
        </div>

        {submitError && (
          <div className="px-5 pb-3">
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[12px] font-medium text-red-700 flex items-center gap-2 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <span>{submitError}</span>
            </div>
          </div>
        )}

        <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-end gap-2 dark:border-slate-700">
          <button onClick={onClose} disabled={isSubmitting} className="px-4 py-2 text-[12px] font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all disabled:opacity-50 dark:text-slate-300 dark:border-slate-600 dark:hover:bg-slate-700">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || !canSubmit}
            className="px-4 py-2 text-[12px] font-semibold text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f] transition-all shadow-sm disabled:opacity-60 flex items-center gap-1.5"
          >
            {isSubmitting && (
              <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
            )}
            {isSubmitting ? 'Adding…' : 'Add driver'}
          </button>
        </div>
          </>
        )}
      </div>
    </ModalOverlay>
  );
};
