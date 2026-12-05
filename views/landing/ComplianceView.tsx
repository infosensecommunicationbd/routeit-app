import React from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import { SUPPORT_EMAIL } from '../../data/supportContact';
import { Keep } from './legal/LegalDocument';
import { LEGAL_ADDRESS, LEGAL_COMPANY_NAME, LEGAL_LAST_UPDATED } from './legal/legalCompany';

interface DataArea {
  title: string;
  detail: string;
  link?: { to: string; label: string };
}

const dataAreas: DataArea[] = [
  {
    title: 'Who decides how data is used',
    detail:
      'For the customers and drivers of a store, the store decides why their information is used and Routeit processes it for the store. For merchant accounts and website visitors, Routeit decides.',
    link: { to: '/privacy#who-we-are', label: 'Read the privacy policy' },
  },
  {
    title: 'What we handle',
    detail:
      'Account details, addresses, orders, messages and support tickets, photos, payment records, driver documents and payout details, and driver location while on duty. The privacy policy lists each by type of person.',
    link: { to: '/privacy', label: 'See the full list' },
  },
  {
    title: 'Payments',
    detail:
      'Card payments are processed by Stripe, and Routeit does not store full card numbers. Customers may also pay by wallet or cash on delivery, depending on the store.',
  },
  {
    title: 'Service providers',
    detail:
      'We use Stripe, Google Maps, OpenStreetMap-based services, Firebase Cloud Messaging, an email delivery provider and Google website translation. Telegram and WhatsApp are used only where a store turns them on.',
    link: { to: '/privacy', label: 'See what each receives' },
  },
  {
    title: 'Security',
    detail:
      'We limit access to personal information to people who need it, and we use reasonable measures to protect it. No online service can be completely secure.',
  },
  {
    title: 'Deleting your data',
    detail:
      'Customers, drivers and merchants can delete their account from the apps or the web, or request deletion online if they cannot sign in. The page explains what is removed and what stays with the store.',
    link: { to: '/delete-account', label: 'How to delete your account' },
  },
];

const ComplianceView: React.FC = () => {
  return (
    <div className="pt-24 pb-16 min-h-screen bg-white" data-no-sentence-case="true" data-translate="yes">
      <SEO
        title="Data and trust | Routeit"
        description="How Routeit handles personal information: who decides how it is used, which providers receive it, how payments work, and how to delete your data."
        keywords="routeit data handling, privacy, data deletion, payments"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[15px] border border-green-100 bg-green-50 text-[11px] font-black uppercase tracking-[0.14em] text-[#00C966]">
            Compliance
          </span>
          <h1 className="mt-4 text-3xl lg:text-5xl font-bold text-slate-900 tracking-tight font-['Space_Grotesk']">
            How Routeit handles <span className="text-brand-gradient">your data</span>
          </h1>
          <p className="mt-3 text-base text-slate-500 max-w-3xl mx-auto font-medium leading-relaxed">
            A plain summary of how personal information is handled across Routeit. The privacy policy and terms of service are the
            full documents.
          </p>
          <p className="mt-2 text-xs font-bold text-slate-400">Last updated: {LEGAL_LAST_UPDATED}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {dataAreas.map((item) => (
            <div key={item.title} className="rounded-[24px] border border-slate-100 bg-white p-8 shadow-sm">
              <h2 className="text-2xl font-bold text-slate-900 font-['Space_Grotesk'] mb-3">{item.title}</h2>
              <p className="text-slate-500 font-medium leading-relaxed">{item.detail}</p>
              {item.link && (
                <Link to={item.link.to} className="mt-4 inline-block text-sm font-bold text-[#2548AB] hover:underline">
                  {item.link.label}
                </Link>
              )}
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link to="/privacy" className="rounded-[15px] border border-slate-200 px-6 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
            Privacy policy
          </Link>
          <Link to="/terms" className="rounded-[15px] border border-slate-200 px-6 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
            Terms of service
          </Link>
          <Link to="/delete-account" className="rounded-[15px] border border-slate-200 px-6 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
            Delete account
          </Link>
        </div>

        <p className="mt-10 text-center text-sm text-slate-500 font-medium">
          Routeit is operated by <Keep>{LEGAL_COMPANY_NAME}</Keep>, <Keep>{LEGAL_ADDRESS}</Keep>. Questions can be sent to{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-[#2548AB] hover:underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </div>
    </div>
  );
};

export default ComplianceView;
