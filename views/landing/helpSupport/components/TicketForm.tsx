import React, { useState } from 'react';
import RequiredMark from '../../../../components/common/RequiredMark';
import ImageAttachField from '../../../../components/common/ImageAttachField';
import { createPlatformTicket, type PlatformTicket, type PlatformTicketCategory } from '../../../../services/platformSupport';
import { CATEGORY_OPTIONS } from '../constants';
import { isValidEmail } from '../../../../utils/validation';

const inputClass =
  'w-full rounded-[15px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm placeholder:text-slate-400 focus:border-[#00B7D1] focus:outline-none focus:ring-2 focus:ring-[#00B7D1]/20';

const MESSAGE_MAX = 5000;

/**
 * The shared new-request form. Logged-in merchants get their identity
 * pre-filled and locked; guests type name + email. A visually hidden
 * honeypot field ("website") silently discards bot submissions
 * server-side.
 */
const TicketForm: React.FC<{
  initialName?: string;
  initialEmail?: string;
  lockIdentity?: boolean;
  onSubmitted: (ticket: PlatformTicket | null, email: string) => void;
  onCancel?: () => void;
}> = ({ initialName = '', initialEmail = '', lockIdentity = false, onSubmitted, onCancel }) => {
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [category, setCategory] = useState<PlatformTicketCategory>('question');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const canSubmit = !busy
    && subject.trim().length > 0
    && message.trim().length > 0
    && (lockIdentity || (name.trim().length > 0 && email.trim().length > 0));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    if (!lockIdentity && !isValidEmail(email.trim())) {
      setEmailError('Enter a valid email address.');
      document.getElementById('support-email')?.focus();
      return;
    }
    setEmailError(null);
    setBusy(true);
    setError(null);
    try {
      const ticket = await createPlatformTicket({
        ...(lockIdentity ? {} : { name: name.trim(), email: email.trim() }),
        subject: subject.trim(),
        category,
        message: message.trim(),
        website,
        images,
      });
      onSubmitted(ticket, lockIdentity ? initialEmail : email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send your request');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {/* Honeypot — hidden from real users, tempting for bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="support-name" className="mb-1.5 block text-[13px] font-bold text-slate-700">
            Your name{!lockIdentity && <RequiredMark />}
          </label>
          <input
            id="support-name"
            type="text"
            className={`${inputClass} ${lockIdentity ? 'bg-slate-50 text-slate-500' : ''}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            readOnly={lockIdentity}
            required={!lockIdentity}
            maxLength={120}
            placeholder="Your full name"
          />
        </div>
        <div>
          <label htmlFor="support-email" className="mb-1.5 block text-[13px] font-bold text-slate-700">
            Email address{!lockIdentity && <RequiredMark />}
          </label>
          <input
            id="support-email"
            type="email"
            className={`${inputClass} ${lockIdentity ? 'bg-slate-50 text-slate-500' : ''}`}
            value={email}
            onChange={(e) => { setEmail(e.target.value); setEmailError(null); }}
            aria-invalid={!!emailError}
            readOnly={lockIdentity}
            required={!lockIdentity}
            maxLength={255}
            placeholder="you@example.com"
          />
          {emailError && <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">{emailError}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="support-category" className="mb-1.5 block text-[13px] font-bold text-slate-700">
          What can we help with?<RequiredMark />
        </label>
        <select
          id="support-category"
          className={inputClass}
          value={category}
          onChange={(e) => setCategory(e.target.value as PlatformTicketCategory)}
          required
        >
          {CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-[11px] font-medium text-slate-400">
          {CATEGORY_OPTIONS.find((option) => option.value === category)?.description}
        </p>
      </div>

      <div>
        <label htmlFor="support-subject" className="mb-1.5 block text-[13px] font-bold text-slate-700">
          Subject<RequiredMark />
        </label>
        <input
          id="support-subject"
          type="text"
          className={inputClass}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
          maxLength={200}
          placeholder="A short summary of your request"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="support-message" className="block text-[13px] font-bold text-slate-700">
            Message<RequiredMark />
          </label>
          <span className="text-[11px] font-medium text-slate-400">
            {message.length}/{MESSAGE_MAX}
          </span>
        </div>
        <textarea
          id="support-message"
          className={`${inputClass} min-h-[140px] resize-y`}
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, MESSAGE_MAX))}
          required
          placeholder="Tell us what happened, what you expected, and any details that could help."
        />
      </div>

      <div>
        <span className="mb-1.5 block text-[13px] font-bold text-slate-700">Screenshots (optional)</span>
        <ImageAttachField images={images} onChange={setImages} disabled={busy} />
      </div>

      {error && (
        <div className="rounded-[15px] border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-[15px] border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={!canSubmit}
          className="rounded-[15px] bg-brand-gradient px-6 py-2.5 text-sm font-bold text-white shadow-lg transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Sending…' : 'Send request'}
        </button>
      </div>
    </form>
  );
};

export default TicketForm;
