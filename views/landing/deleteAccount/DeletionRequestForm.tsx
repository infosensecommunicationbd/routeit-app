import React from 'react';
import RequiredMark from '../../../components/common/RequiredMark';
import { sanitizePhone } from '../../../utils/phoneValidation';
import { translations } from '../../../translations';
import { useDeletionRequestForm } from './useDeletionRequestForm';

const t = translations.en.deleteAccountForm as Record<string, string>;

const labelClass = 'mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500';
const inputClass =
  'w-full rounded-[12px] border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]';
const hintClass = 'mt-1 block text-xs font-medium text-slate-500';
const errorClass = 'mt-1 block text-xs font-semibold text-destructive';

/** Fills `{token}` placeholders; the values are user input and stay literal. */
const fill = (template: string, values: Record<string, React.ReactNode>): React.ReactNode[] =>
  template.split(/(\{\w+\})/).map((part, index) => {
    const match = part.match(/^\{(\w+)\}$/);
    return match ? <React.Fragment key={index}>{values[match[1]]}</React.Fragment> : part;
  });

/**
 * Public form to request account and data deletion without signing in.
 * It only records the request; an admin verifies ownership before deleting.
 */
const DeletionRequestForm: React.FC = () => {
  const { values, setField, website, setWebsite, errors, submitting, failure, receipt, submit } =
    useDeletionRequestForm();

  if (receipt) {
    return (
      <div role="status" className="rounded-[24px] border border-green-100 bg-green-50 p-7">
        <h3 className="font-['Space_Grotesk'] text-xl font-bold text-slate-900">{t.successTitle}</h3>
        <p className="mt-3 font-medium leading-relaxed text-slate-600">
          {fill(t.successBody, {
            email: <strong data-no-sentence-case="true" className="text-slate-900">{receipt.email}</strong>,
          })}
        </p>
        <p className="mt-3 text-sm font-medium text-slate-600">
          {fill(t.successReference, {
            reference: <code data-no-sentence-case="true" className="font-mono font-bold text-slate-900">{receipt.reference}</code>,
          })}
        </p>
      </div>
    );
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const firstInvalid = await submit();
    if (firstInvalid) {
      const field = form.elements.namedItem(firstInvalid);
      if (field instanceof HTMLElement) field.focus();
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>{t.fullName}<RequiredMark /></span>
          <input
            type="text"
            name="fullName"
            required
            maxLength={120}
            autoComplete="name"
            aria-invalid={!!errors.fullName}
            value={values.fullName}
            onChange={(e) => setField('fullName', e.target.value)}
            className={inputClass}
          />
          {errors.fullName && <span role="alert" className={errorClass}>{errors.fullName}</span>}
        </label>

        <label className="block">
          <span className={labelClass}>{t.email}<RequiredMark /></span>
          <input
            type="email"
            name="email"
            required
            maxLength={191}
            autoComplete="email"
            aria-invalid={!!errors.email}
            value={values.email}
            onChange={(e) => setField('email', e.target.value)}
            className={inputClass}
          />
          {errors.email
            ? <span role="alert" className={errorClass}>{errors.email}</span>
            : <span className={hintClass}>{t.emailHint}</span>}
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}>{t.phone}</span>
          <input
            type="tel"
            name="phone"
            maxLength={17}
            autoComplete="tel"
            value={values.phone}
            onChange={(e) => setField('phone', sanitizePhone(e.target.value))}
            className={inputClass}
            placeholder="+1 555 000 0000"
          />
        </label>

        <label className="block">
          <span className={labelClass}>{t.appType}<RequiredMark /></span>
          <select
            name="appType"
            required
            aria-invalid={!!errors.appType}
            value={values.appType}
            onChange={(e) => setField('appType', e.target.value as typeof values.appType)}
            className={inputClass}
          >
            <option value="">{t.appTypePlaceholder}</option>
            <option value="customer">{t.appCustomer}</option>
            <option value="driver">{t.appDriver}</option>
            <option value="merchant">{t.appMerchant}</option>
          </select>
          {errors.appType && <span role="alert" className={errorClass}>{errors.appType}</span>}
        </label>
      </div>

      <label className="block">
        <span className={labelClass}>{t.store}</span>
        <input
          type="text"
          name="store"
          maxLength={191}
          value={values.store}
          onChange={(e) => setField('store', e.target.value)}
          className={inputClass}
        />
        <span className={hintClass}>{t.storeHint}</span>
      </label>

      <fieldset>
        <legend className={labelClass}>{t.scope}</legend>
        <div className="space-y-2">
          {([['all_data', t.scopeAll], ['specific_data', t.scopeSpecific]] as const).map(([value, label]) => (
            <label key={value} className="flex items-center gap-3 text-sm font-semibold text-slate-700">
              <input
                type="radio"
                name="scope"
                value={value}
                checked={values.scope === value}
                onChange={() => setField('scope', value)}
                className="h-4 w-4"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className={labelClass}>{t.details}</span>
        <textarea
          rows={4}
          name="details"
          maxLength={2000}
          value={values.details}
          onChange={(e) => setField('details', e.target.value)}
          className={`${inputClass} resize-none`}
        />
        <span className={hintClass}>{t.detailsHint}</span>
      </label>

      {/* Honeypot: off-screen and skipped by keyboards and screen readers. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
      </div>

      <div>
        <label className="flex items-start gap-3 text-sm font-semibold leading-relaxed text-slate-700">
          <input
            type="checkbox"
            name="confirm"
            required
            aria-invalid={!!errors.confirm}
            checked={values.confirm}
            onChange={(e) => setField('confirm', e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0"
          />
          <span>{t.confirm}<RequiredMark /></span>
        </label>
        {errors.confirm && <span role="alert" className={errorClass}>{errors.confirm}</span>}
      </div>

      {failure && (
        <p role="alert" className="rounded-[12px] border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {failure}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn-ui btn-ui-lg w-full rounded-[12px] bg-brand-gradient px-6 text-base font-black text-white shadow-xl transition hover:shadow-[0_25px_40px_-20px_rgba(0,183,209,0.7)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? t.submitting : t.submit}
      </button>
    </form>
  );
};

export default DeletionRequestForm;
