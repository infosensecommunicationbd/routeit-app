import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import RequiredMark from '../../components/common/RequiredMark';
import { isValidEmail } from '../../utils/validation';
import { sanitizePhone } from '../../utils/phoneValidation';
import { SUPPORT_EMAIL } from '../../data/supportContact';
import { LEGAL_ADDRESS } from './legal/legalCompany';

interface ContactViewProps {
  onBack: () => void;
}

const contactMethods = [
  {
    label: 'Call us',
    value: '+1 (555) 000-0000',
    href: 'tel:+15550000000',
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
      </svg>
    ),
  },
  {
    label: 'Email sales',
    value: SUPPORT_EMAIL,
    href: `mailto:${SUPPORT_EMAIL}`,
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
  },
];

const offices = [
  {
    title: 'Headquarters',
    value: LEGAL_ADDRESS,
  },
];

const ContactView: React.FC<ContactViewProps> = ({ onBack }) => {
  const meetingLink = 'https://calendar.app.google/55jJvWdLj1E1pd4q9';
  const [formData, setFormData] = useState({
    fullName: '',
    company: '',
    email: '',
    phone: '',
    message: '',
  });

  const { pathname } = useLocation();
  const isSales = pathname.startsWith('/contact-sales');
  const pageLabel = isSales ? 'Contact sales' : 'Contact us';
  const [errors, setErrors] = useState<{ fullName?: string; email?: string; message?: string }>({});

  const validate = () => {
    const next: typeof errors = {};
    if (!formData.fullName.trim()) next.fullName = 'Enter your full name.';
    if (!formData.email.trim()) next.email = 'Enter your email address.';
    else if (!isValidEmail(formData.email.trim())) next.email = 'Enter a valid email address.';
    if (!formData.message.trim()) next.message = 'Tell us how we can help.';
    return next;
  };

  const buildMailtoHref = () => {
    const subject = isSales
      ? `Sales inquiry from ${formData.fullName.trim()}`
      : `Message from ${formData.fullName.trim()}`;
    const lines = [
      `Name: ${formData.fullName.trim()}`,
      `Email: ${formData.email.trim()}`,
      formData.phone ? `Phone: ${formData.phone}` : '',
      formData.company ? `Company: ${formData.company}` : '',
      '',
      formData.message.trim(),
    ].filter((line, index, all) => index === 0 || all[index - 1] !== '' || line !== '');
    const body = lines.join('\n');
    return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    const firstInvalid = (['fullName', 'email', 'message'] as const).find((key) => next[key]);
    if (firstInvalid) {
      const field = event.currentTarget.elements.namedItem(firstInvalid);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    window.location.href = buildMailtoHref();
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name in errors) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  return (
    <div className="min-h-screen pb-16 pt-24 mesh-gradient">
      <SEO
        title="Contact | Routeit delivery management"
        description="Contact the Routeit team about delivery dispatch, live tracking, and route optimization for your business."
        keywords="contact routeit, delivery software contact, dispatch software sales"
      />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 inline-flex items-center gap-2 rounded-[12px] border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:text-[#2548AB]"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </button>

        <div className="grid grid-cols-1 gap-8 rounded-[24px] border border-slate-100 bg-white p-6 shadow-[0_30px_70px_-45px_rgba(15,23,42,0.4)] lg:grid-cols-[1.1fr_0.9fr] lg:p-8">
          <div>
            <span className="inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-[#2548AB]">
              {isSales ? 'Sales team' : 'Support team'}
            </span>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-slate-900 font-['Space_Grotesk'] lg:text-5xl">
              {pageLabel}
            </h1>
            <h2 className="mt-3 text-2xl font-bold leading-snug text-slate-800 font-['Space_Grotesk']">
              How can we help your team?
            </h2>
            <p className="mt-4 max-w-2xl text-lg font-medium leading-relaxed text-slate-500">
              Share your goals and we will recommend the right setup for dispatch, customer communication, and operational growth.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-[14px] border border-slate-100 bg-slate-50 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Typical response time</p>
                <p className="mt-2 text-sm font-bold text-slate-800">Within one business day</p>
              </div>
              <div className="rounded-[14px] border border-slate-100 bg-slate-50 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Support coverage</p>
                <p className="mt-2 text-sm font-bold text-slate-800">Phone, email, and live chat</p>
              </div>
            </div>
          </div>

          <div className="rounded-[20px] bg-slate-900 p-6 shadow-2xl lg:p-7">
            <h2 className="text-3xl font-bold tracking-tight text-white font-['Space_Grotesk']">Schedule a meeting</h2>
            <p className="mt-3 text-sm font-medium leading-relaxed text-slate-300">
              Book a 1:1 strategy session with our logistics experts and get tailored recommendations for your workflow.
            </p>
            <a
              href={meetingLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ui btn-ui-lg mt-6 w-full rounded-[15px] bg-brand-gradient px-6 text-base font-black text-white shadow-xl transition hover:shadow-[0_25px_40px_-20px_rgba(0,183,209,0.7)]"
            >
              Book demo session
            </a>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <aside className="rounded-[20px] border border-slate-100 bg-white p-6 shadow-[0_30px_70px_-50px_rgba(15,23,42,0.35)]">
            <h3 className="text-3xl font-bold tracking-tight text-slate-900 font-['Space_Grotesk']">Let's get in contact</h3>
            <p className="mt-3 text-sm font-medium leading-relaxed text-slate-500">
              Reach the team directly, or write your message in the form and send it from your email app.
            </p>

            <div className="mt-6 space-y-3">
              {contactMethods.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className="flex items-center gap-3 rounded-[14px] border border-slate-100 bg-slate-50 px-4 py-3 transition hover:border-[#00B7D1]/40 hover:bg-cyan-50"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#00B7D1] border border-slate-200">
                    {item.icon}
                  </span>
                  <span>
                    <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">{item.label}</p>
                    <p className="text-sm font-bold text-slate-800">{item.value}</p>
                  </span>
                </a>
              ))}
            </div>

            <div className="mt-6 space-y-3">
              {offices.map((office) => (
                <div key={office.title} className="rounded-[14px] border border-slate-100 bg-slate-50 px-4 py-3">
                  <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">{office.title}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-700" data-no-sentence-case="true">{office.value}</p>
                </div>
              ))}
            </div>
          </aside>

          <section className="rounded-[20px] border border-slate-100 bg-white p-6 shadow-[0_30px_70px_-50px_rgba(15,23,42,0.35)] lg:p-7">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#2548AB]">Email our team</p>
                <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 font-['Space_Grotesk']">Tell us about your needs</h3>
              </div>
              <span className="hidden rounded-full border border-green-100 bg-green-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-[#00A65A] sm:inline-flex">
                Sales support
              </span>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Full name<RequiredMark /></span>
                  <input
                    type="text"
                    name="fullName"
                    required
                    aria-invalid={!!errors.fullName}
                    value={formData.fullName}
                    onChange={handleChange}
                    className="w-full rounded-[12px] border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                    placeholder="Your name"
                  />
                  {errors.fullName && <span role="alert" className="mt-1 block text-xs font-semibold text-destructive">{errors.fullName}</span>}
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Work email<RequiredMark /></span>
                  <input
                    type="email"
                    name="email"
                    required
                    aria-invalid={!!errors.email}
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full rounded-[12px] border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                    placeholder="name@company.com"
                  />
                  {errors.email && <span role="alert" className="mt-1 block text-xs font-semibold text-destructive">{errors.email}</span>}
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Phone number</span>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={(e) => { setFormData(prev => ({ ...prev, phone: sanitizePhone(e.target.value) })); }}
                    maxLength={17}
                    className="w-full rounded-[12px] border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                    placeholder="+1 555 000 0000"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Company (optional)</span>
                  <input
                    type="text"
                    name="company"
                    value={formData.company}
                    onChange={handleChange}
                    className="w-full rounded-[12px] border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                    placeholder="Company or website"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Message<RequiredMark /></span>
                <textarea
                  rows={5}
                  name="message"
                  required
                  aria-invalid={!!errors.message}
                  value={formData.message}
                  onChange={handleChange}
                  className="w-full resize-none rounded-[12px] border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                  placeholder="How can we help?"
                />
                {errors.message && <span role="alert" className="mt-1 block text-xs font-semibold text-destructive">{errors.message}</span>}
              </label>

              <p className="text-xs font-medium text-slate-500">
                Your message opens in your email app addressed to {SUPPORT_EMAIL}. We only use your details to respond.
              </p>

              <button
                type="submit"
                className="btn-ui btn-ui-lg w-full rounded-[12px] bg-brand-gradient px-6 text-base font-black text-white shadow-xl transition hover:shadow-[0_25px_40px_-20px_rgba(0,183,209,0.7)]"
              >
                Email our team
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};

export default ContactView;
