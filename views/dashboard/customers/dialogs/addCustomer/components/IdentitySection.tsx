import React from 'react';
import AvatarUpload from '../../../../../../components/common/AvatarUpload';
import CountryPhoneInput from '../../../../../../components/common/CountryPhoneInput';
import { useMerchantLockedPhoneCountry } from '../../../../../../utils/useMerchantCountry';
import PasswordField from '../../../../../../components/common/PasswordField';
import RequiredMark from '../../../../../../components/common/RequiredMark';
import type { CustomerType } from '../../../../../../services/customers';
import { inputClass, inputErrorClass, labelClass, initialForm } from '../constants';

type FormState = typeof initialForm;

interface IdentitySectionProps {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  errors: {
    firstName?: string;
    lastName?: string;
    contact?: string;
    email?: string;
    password?: string;
    passwordConfirm?: string;
  };
  touchedName: { firstName: boolean; lastName: boolean };
  setTouchedName: React.Dispatch<React.SetStateAction<{ firstName: boolean; lastName: boolean }>>;
  touchedPassword: { password: boolean; confirm: boolean };
  setTouchedPassword: React.Dispatch<React.SetStateAction<{ password: boolean; confirm: boolean }>>;
}

export const IdentitySection: React.FC<IdentitySectionProps> = ({
  form,
  setForm,
  errors,
  touchedName,
  setTouchedName,
  touchedPassword,
  setTouchedPassword,
}) => {
  // A merchant's customers use the merchant's dial code, fixed — the same
  // rule as the address country ("set by your store") and AddDriverModal.
  const merchantPhoneCountry = useMerchantLockedPhoneCountry();
  // Email is checked once the merchant leaves the field, like the names:
  // flagging it on every keystroke would call a half-typed address wrong.
  const [touchedEmail, setTouchedEmail] = React.useState(false);
  // Flag a mismatch while the confirm field is still being typed in, as soon
  // as it can no longer match — not only after it loses focus, which left a
  // wrong confirmation unflagged and Create silently disabled.
  const confirmDiverged = form.passwordConfirm.length > 0 && !form.password.startsWith(form.passwordConfirm);
  // Two residual silent cases the divergence check misses: a confirm that
  // is a complete-but-wrong attempt (at least as long as the password —
  // typing more cannot turn it into a match), and a confirm left empty or
  // stale after the merchant has finished with the password field itself.
  // In both, Create just sat disabled with no explanation.
  const confirmComplete = form.passwordConfirm.length > 0
    && form.passwordConfirm.length >= form.password.length
    && form.password !== form.passwordConfirm;
  const showConfirmError = touchedPassword.confirm
    || confirmDiverged
    || confirmComplete
    || (touchedPassword.password && form.password !== form.passwordConfirm);

  return (
    <>
      {/* Avatar + name row — first / last split */}
      <div className="flex items-start gap-3">
        <AvatarUpload
          name={`${form.firstName} ${form.lastName}`.trim()}
          avatar={form.avatar}
          // Keep both the preview URL (for the UI) and the File (uploaded after
          // create). Capturing only the URL is what dropped the photo before.
          onAvatarChange={(url, file) => setForm((prev) => ({ ...prev, avatar: url, avatarFile: file ?? null }))}
          size="sm"
        />
        <div className="flex-1 min-w-0 grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>First name<RequiredMark /></label>
            <input
              value={form.firstName}
              onChange={(e) => setForm((prev) => ({ ...prev, firstName: e.target.value }))}
              onBlur={() => setTouchedName((t) => ({ ...t, firstName: true }))}
              placeholder="e.g. John"
              className={touchedName.firstName && errors.firstName ? inputErrorClass : inputClass}
            />
            {touchedName.firstName && errors.firstName && (
              <p className="mt-1 text-[10px] text-red-500">{errors.firstName}</p>
            )}
          </div>
          <div>
            <label className={labelClass}>Last name<RequiredMark /></label>
            <input
              value={form.lastName}
              onChange={(e) => setForm((prev) => ({ ...prev, lastName: e.target.value }))}
              onBlur={() => setTouchedName((t) => ({ ...t, lastName: true }))}
              placeholder="e.g. Smith"
              className={touchedName.lastName && errors.lastName ? inputErrorClass : inputClass}
            />
            {touchedName.lastName && errors.lastName && (
              <p className="mt-1 text-[10px] text-red-500">{errors.lastName}</p>
            )}
          </div>
        </div>
      </div>

      {/* Email + Phone */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>Email</label>
          <input
            inputMode="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            onBlur={() => setTouchedEmail(true)}
            placeholder="e.g. customer@email.com"
            className={touchedEmail && errors.email ? inputErrorClass : inputClass}
          />
          {touchedEmail && errors.email && (
            <p className="mt-1 text-[10px] text-red-500">{errors.email}</p>
          )}
        </div>
        <div>
          <label className={labelClass}>Phone</label>
          <CountryPhoneInput {...merchantPhoneCountry} value={form.phone} onChange={(v) => setForm((prev) => ({ ...prev, phone: v }))} compact />
        </div>
      </div>
      {errors.contact && (
        <p className="text-[11px] text-red-500 -mt-2">{errors.contact}</p>
      )}

      {/* Password + Confirm — OPTIONAL. Leave blank and the customer sets their
          own via the setup link (see the invite checkbox below). Seeding one is
          handy for phone-only customers who can't receive that link. Merchants
          can't change it afterward. */}
      <div className="grid grid-cols-2 gap-3">
        <PasswordField
          label="Password (optional)"
          value={form.password}
          onChange={(v) => setForm((prev) => ({ ...prev, password: v }))}
          onBlur={() => setTouchedPassword((t) => ({ ...t, password: true }))}
          placeholder="Leave blank to let them set it"
          error={touchedPassword.password ? errors.password ?? null : null}
          helperText={
            touchedPassword.password && errors.password
              ? undefined
              : 'Leave blank to let the customer set their own via the setup link'
          }
          labelClass={labelClass}
        />
        <PasswordField
          label="Confirm password"
          value={form.passwordConfirm}
          onChange={(v) => setForm((prev) => ({ ...prev, passwordConfirm: v }))}
          onBlur={() => setTouchedPassword((t) => ({ ...t, confirm: true }))}
          placeholder="Re-enter the password"
          error={showConfirmError ? errors.passwordConfirm ?? null : null}
          labelClass={labelClass}
        />
      </div>

      {/* Customer type */}
      <div>
        <label className={labelClass}>Customer type</label>
        <select
          value={form.type}
          onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value as CustomerType }))}
          className={`${inputClass} appearance-none cursor-pointer`}
        >
          <option value="new">New</option>
          <option value="regular">Regular</option>
          <option value="vip">VIP</option>
        </select>
      </div>
    </>
  );
};
