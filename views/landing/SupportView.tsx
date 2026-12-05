import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import RequiredMark from '../../components/common/RequiredMark';
import { SUPPORT_EMAIL } from '../../data/supportContact';

const supportChannels = [
  {
    title: 'Live chat support',
    description: 'Connect instantly with our logistics specialists for active delivery and account issues.',
    detail: 'Avg response: under 2 min',
    accent: 'from-blue-50 to-cyan-50 border-blue-100 text-[#2548AB]',
    icon: (
      <path d="M8 10h8M8 14h5m7 6l-3-3H6a2 2 0 01-2-2V6a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    )
  },
  {
    title: 'Partner hotline',
    description: 'Driver-partner emergency and payout line with priority queue routing.',
    detail: '+1 (555) 000-0000',
    accent: 'from-emerald-50 to-green-50 border-emerald-100 text-[#00A65A]',
    icon: (
      <path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.95.68l1.5 4.5a1 1 0 01-.5 1.21l-1.97.98a11.05 11.05 0 005.4 5.4l.99-1.97a1 1 0 011.2-.5l4.5 1.5a1 1 0 01.69.95V19a2 2 0 01-2 2h-1C9.82 21 3 14.18 3 6V5z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    )
  },
  {
    title: 'Merchant desk',
    description: 'Integration, invoices, and dispatch optimization support for business accounts.',
    detail: SUPPORT_EMAIL,
    accent: 'from-cyan-50 to-blue-50 border-cyan-100 text-[#00B7D1]',
    icon: (
      <path d="M3 7h18M6 3h12a1 1 0 011 1v16l-4-2-4 2-4-2-4 2V4a1 1 0 011-1z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    )
  },
  {
    title: 'Safety escalation',
    description: 'Immediate escalation desk for on-trip incidents and suspicious activity reports.',
    detail: '24/7 critical response',
    accent: 'from-slate-50 to-blue-50 border-slate-200 text-slate-700',
    icon: (
      <path d="M12 9v4m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    )
  }
];

const faqItems = [
  {
    q: 'How do I escalate a delayed order?',
    a: 'Open the Track order page, enter your order ID, and use the "Need help" button in the status card. Our dispatch team reviews escalations in real-time.'
  },
  {
    q: 'What is Routeit response SLA for support tickets?',
    a: 'Critical incidents: under 15 minutes. Standard account tickets: under 2 hours. Billing and integration requests: same business day.'
  },
  {
    q: 'Can merchants request a dedicated account manager?',
    a: 'Yes. Businesses with recurring volume can request an account manager and get a dedicated communication line for operations and reporting.'
  },
  {
    q: 'How do I update payout information safely?',
    a: 'Use the support form with category "Billing & payouts". For security, we verify identity through your registered phone and email before changes.'
  }
];

const SupportView: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    category: 'General inquiry',
    priority: 'Normal',
    message: ''
  });

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
  };

  return (
    <div className="min-h-screen bg-white pt-24 pb-16">
      <div className="fixed inset-0 pointer-events-none opacity-25">
        <div className="absolute -top-20 -left-20 h-[420px] w-[420px] rounded-full bg-blue-100/60 blur-[120px]" />
        <div className="absolute right-0 top-[30%] h-[500px] w-[500px] rounded-full bg-cyan-100/40 blur-[130px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <section className="mb-12 grid gap-8 rounded-[20px] border border-slate-100 bg-white p-8 shadow-[0_30px_70px_-35px_rgba(15,23,42,0.35)] lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:p-10">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.15em] text-[#2548AB]">
              <span className="h-2 w-2 rounded-full bg-brand-gradient" />
              Routeit support center
            </span>
            <h1 className="mt-5 text-5xl font-bold tracking-tight text-slate-900 font-['Space_Grotesk'] lg:text-6xl">
              Help that moves at delivery speed.
            </h1>
            <p className="mt-5 max-w-2xl text-lg font-medium leading-relaxed text-slate-500">
              Reach the right team for orders, payout issues, merchant onboarding, and urgent safety cases. Our support system is built around response SLAs and real-time dispatch visibility.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/track-order" className="rounded-[15px] bg-brand-gradient px-6 py-3 font-bold text-white shadow-lg transition hover:shadow-xl">
                Track my order
              </Link>
              <a href="tel:+15550000000" className="rounded-[15px] border border-slate-200 bg-white px-6 py-3 font-bold text-slate-700 transition hover:border-[#00B7D1] hover:text-[#2548AB]">
                Call priority line
              </a>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-[15px] border border-slate-100 bg-slate-50 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">Critical incident SLA</p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">15 Min</p>
              <p className="mt-1 text-sm font-medium text-slate-500">From ticket escalation to specialist response.</p>
            </div>
            <div className="rounded-[15px] border border-slate-100 bg-slate-50 p-4">
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">Support coverage</p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">24/7</p>
              <p className="mt-1 text-sm font-medium text-slate-500">Chat, hotline, and merchant operations desk.</p>
            </div>
          </div>
        </section>

        <section className="mb-12">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {supportChannels.map((channel) => (
              <div key={channel.title} className={`rounded-[15px] border bg-linear-to-br p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${channel.accent}`}>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[12px] bg-white/70">
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {channel.icon}
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-slate-900 font-['Space_Grotesk']">{channel.title}</h3>
                <p className="mt-2 text-sm font-medium leading-relaxed text-slate-600">{channel.description}</p>
                <p className="mt-4 text-[11px] font-black uppercase tracking-widest text-slate-500">{channel.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[20px] border border-slate-100 bg-white p-7 shadow-[0_25px_60px_-40px_rgba(15,23,42,0.5)] lg:p-9">
            <div className="mb-6">
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">Open a ticket</p>
              <h2 className="mt-2 text-3xl font-bold text-slate-900 font-['Space_Grotesk']">Tell us what you need</h2>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-black uppercase tracking-widest text-slate-400">Full name<RequiredMark /></label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                    className="w-full rounded-[12px] border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-xs font-black uppercase tracking-widest text-slate-400">Email<RequiredMark /></label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    className="w-full rounded-[12px] border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                    placeholder="name@company.com"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-black uppercase tracking-widest text-slate-400">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full rounded-[12px] border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                  >
                    <option>General inquiry</option>
                    <option>Order tracking</option>
                    <option>Billing & payouts</option>
                    <option>Merchant integration</option>
                    <option>Safety escalation</option>
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-xs font-black uppercase tracking-widest text-slate-400">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
                    className="w-full rounded-[12px] border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                  >
                    <option>Normal</option>
                    <option>High</option>
                    <option>Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-black uppercase tracking-widest text-slate-400">Message<RequiredMark /></label>
                <textarea
                  rows={5}
                  required
                  value={form.message}
                  onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                  className="w-full resize-none rounded-[12px] border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-800 outline-none transition focus:border-[#00B7D1]"
                  placeholder="Please share order ID, issue details, and best contact method."
                />
              </div>

              <button
                type="submit"
                disabled
                aria-disabled="true"
                className="w-full rounded-[12px] bg-brand-gradient py-3.5 text-base font-black text-white shadow-lg transition disabled:cursor-not-allowed disabled:opacity-60"
              >
                Submit support ticket
              </button>
              <p className="text-center text-xs font-medium text-slate-500">
                Contact form coming soon. Please email{' '}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-[#2548AB] underline underline-offset-2 hover:text-[#00B7D1]">
                  {SUPPORT_EMAIL}
                </a>{' '}
                for now.
              </p>
            </form>
          </div>

          <div className="space-y-5">
            <div className="rounded-[20px] border border-slate-100 bg-slate-900 p-7 text-white shadow-[0_25px_60px_-35px_rgba(15,23,42,0.8)] lg:p-9">
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-cyan-300">Service reliability</p>
              <h3 className="mt-3 text-3xl font-bold tracking-tight font-['Space_Grotesk']">Support SLA matrix</h3>
              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between rounded-[12px] border border-white/10 bg-white/5 px-4 py-3">
                  <span className="text-sm font-bold text-slate-100">Order issues</span>
                  <span className="text-xs font-black uppercase tracking-widest text-[#00C966]">Under 20 min</span>
                </div>
                <div className="flex items-center justify-between rounded-[12px] border border-white/10 bg-white/5 px-4 py-3">
                  <span className="text-sm font-bold text-slate-100">Billing cases</span>
                  <span className="text-xs font-black uppercase tracking-widest text-[#00C966]">Under 2 hours</span>
                </div>
                <div className="flex items-center justify-between rounded-[12px] border border-white/10 bg-white/5 px-4 py-3">
                  <span className="text-sm font-bold text-slate-100">Safety escalations</span>
                  <span className="text-xs font-black uppercase tracking-widest text-[#00C966]">Under 15 min</span>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-100 bg-white p-6 shadow-sm lg:p-8">
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">Knowledge base</p>
              <h3 className="mt-2 text-2xl font-bold text-slate-900 font-['Space_Grotesk']">Frequently asked questions</h3>
              <div className="mt-5 divide-y divide-slate-100">
                {faqItems.map((item, index) => (
                  <div key={item.q} className="py-3">
                    <button
                      onClick={() => setOpenFaq(openFaq === index ? null : index)}
                      className="flex w-full items-center justify-between gap-4 text-left"
                    >
                      <span className="font-bold text-slate-800">{item.q}</span>
                      <span className={`text-xl font-bold transition ${openFaq === index ? 'text-[#2548AB]' : 'text-slate-400'}`}>
                        {openFaq === index ? '-' : '+'}
                      </span>
                    </button>
                    {openFaq === index && (
                      <p className="mt-3 text-sm font-medium leading-relaxed text-slate-500">{item.a}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SupportView;
