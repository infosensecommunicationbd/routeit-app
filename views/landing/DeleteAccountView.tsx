import React from 'react';
import { Link } from 'react-router-dom';
import SEO from '../../components/common/SEO';
import { DELETE_ACCOUNT_WARNING } from '../../components/common/deleteAccountCopy';
import { SUPPORT_EMAIL } from '../../data/supportContact';
import { translations } from '../../translations';
import DeletionRequestForm from './deleteAccount/DeletionRequestForm';
import { LEGAL_LAST_UPDATED } from './legal/legalCompany';

const deleteForm = translations.en.deleteAccountForm as Record<string, string>;

/**
 * Public, unauthenticated account-deletion page (`/delete-account`).
 *
 * Google Play's Data safety section and Apple's account-deletion rule both
 * require a URL that anyone can open — without installing the app and without
 * signing in — that explains how to delete the account and what data is
 * removed. Keep this page reachable without any auth guard, and keep the
 * "what is removed" list in step with `DELETE_ACCOUNT_WARNING` and the
 * backend purge scope.
 */

/** Literal token the confirmation field expects. Wrapped in <code> so the
 *  global sentence-case normalizer leaves the capitals alone. */
const TypedToken: React.FC = () => (
  <code className="mx-0.5 rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-[0.85em] font-bold tracking-wide text-white">
    DELETE
  </code>
);

interface StepGuide {
  id: string;
  app: string;
  audience: string;
  accent: string;
  badge: string;
  icon: React.ReactNode;
  steps: React.ReactNode[];
}

const appGuides: StepGuide[] = [
  {
    id: 'go',
    app: 'Routeit Go',
    audience: 'For customers',
    accent: 'text-[#2548AB]',
    badge: 'border-blue-100 bg-blue-50 text-[#2548AB]',
    icon: (
      <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <rect x="6" y="2.5" width="12" height="19" rx="3" />
        <path strokeLinecap="round" d="M10.5 18.5h3" />
      </svg>
    ),
    steps: [
      <>Open Routeit Go and sign in to the account you want to remove.</>,
      <>Tap <span className="font-bold text-slate-900">Profile</span>, then <span className="font-bold text-slate-900">Account</span>, then <span className="font-bold text-slate-900">Delete account</span>. The same option sits under the <span className="font-bold text-slate-900">More</span> tab.</>,
      <>Enter your password and type <TypedToken /> to confirm you mean it.</>,
      <>Tap <span className="font-bold text-slate-900">Delete account</span>. Your account and personal data are removed straight away and you are signed out.</>,
    ],
  },
  {
    id: 'driver',
    app: 'Routeit Driver',
    audience: 'For drivers',
    accent: 'text-[#00B7D1]',
    badge: 'border-cyan-100 bg-cyan-50 text-[#00B7D1]',
    icon: (
      <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.5l1.8-5.1A2.5 2.5 0 017.15 6.7h9.7a2.5 2.5 0 012.35 1.7L21 13.5v4.75a1 1 0 01-1 1h-1.5a1 1 0 01-1-1V17.5h-11v0.75a1 1 0 01-1 1H4a1 1 0 01-1-1V13.5z" />
        <path strokeLinecap="round" d="M6.5 14.5h1M16.5 14.5h1" />
      </svg>
    ),
    steps: [
      <>Open Routeit Driver and sign in to the account you want to remove.</>,
      <>Tap <span className="font-bold text-slate-900">More</span>, then <span className="font-bold text-slate-900">Account</span>, then <span className="font-bold text-slate-900">Delete account</span>. You can also reach it from <span className="font-bold text-slate-900">Settings</span>, then <span className="font-bold text-slate-900">Security</span>.</>,
      <>Enter your password and type <TypedToken /> to confirm you mean it.</>,
      <>Tap <span className="font-bold text-slate-900">Delete account</span>. Your account and personal data are removed straight away and you are signed out.</>,
    ],
  },
];

const webGuides = [
  {
    id: 'web-customer',
    role: 'Customers',
    path: ['Profile', 'Danger zone', 'Delete account'],
  },
  {
    id: 'web-driver',
    role: 'Drivers',
    path: ['Settings', 'Security', 'Delete account'],
  },
  {
    id: 'web-merchant',
    role: 'Merchants',
    path: ['Profile', 'Danger zone', 'Delete account'],
  },
];

const removedData = [
  {
    title: 'Profile details',
    detail: 'Your name, email address, phone number and profile photo.',
  },
  {
    title: 'Saved addresses',
    detail: 'Every pickup and drop-off address stored on your account.',
  },
  {
    title: 'Payment methods',
    detail: 'Cards and other payment details saved for faster checkout.',
  },
  {
    title: 'Documents and photos',
    detail: 'Identity documents, licences, vehicle photos and any images you uploaded.',
  },
  {
    title: 'Payout and bank details',
    detail: 'For drivers: bank accounts, payout methods and their verification records.',
  },
  {
    title: 'Location history',
    detail: 'The tracking points recorded while you were on a delivery.',
  },
  {
    title: 'Notification devices',
    detail: 'The device registrations we use to send you push notifications.',
  },
  {
    title: 'Sign-in sessions',
    detail: 'Every signed-in device is signed out and its session is revoked.',
  },
  {
    title: 'The sign-in itself',
    detail: 'The account is closed — the email address and password no longer work.',
  },
];

const DeleteAccountView: React.FC = () => {
  return (
    <div className="min-h-screen bg-white pt-24 pb-20">
      <SEO
        title="Delete your account | Routeit"
        description="How to delete your Routeit account from the Routeit Go and Routeit Driver apps or on the web, what personal data is removed, what is kept, and how to request deletion by email."
        keywords="delete Routeit account, account deletion, remove my data, delete delivery account, data deletion request"
        canonicalUrl="https://routeit-5ad6e.web.app/delete-account"
      />

      {/* Background soft gradients — matches the other legal/landing surfaces */}
      <div className="pointer-events-none fixed inset-0 opacity-30">
        <div className="absolute left-0 top-0 h-[600px] w-[600px] rounded-full bg-red-100/30 blur-[150px]"></div>
        <div className="absolute bottom-0 right-0 h-[600px] w-[600px] rounded-full bg-blue-100/30 blur-[150px]"></div>
      </div>

      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* ── Hero ── */}
        <header className="mb-12">
          <span className="inline-flex items-center gap-2 rounded-[15px] border border-red-100 bg-red-50 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-red-600">
            Account deletion
          </span>
          <h1 className="mt-5 font-['Space_Grotesk'] text-3xl font-bold leading-tight tracking-tighter text-slate-900 lg:text-5xl">
            Delete your <span className="text-brand-gradient">Routeit account.</span>
          </h1>
          <p className="mt-4 max-w-3xl text-lg font-medium leading-relaxed text-slate-500">
            You can close your Routeit account yourself, at any time, from the app or the web — no support ticket needed. This page explains where to find the option, exactly what we remove, and what stays behind.
          </p>

          <p className="mt-4 text-xs font-bold text-slate-400">Last updated: {LEGAL_LAST_UPDATED}</p>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#in-the-app"
              className="btn-ui bg-brand-gradient rounded-[15px] px-7 font-black text-white shadow-lg transition-all hover:scale-105 active:scale-95"
            >
              Delete in the app
            </a>
            <a
              href="#request-by-email"
              className="btn-ui rounded-[15px] border border-slate-200 bg-white px-7 font-black text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50"
            >
              Can't sign in?
            </a>
          </div>
        </header>

        {/* ── Irreversibility callout ── */}
        <div className="mb-16 flex flex-col gap-5 rounded-[30px] border border-red-100 bg-red-50/70 p-8 sm:flex-row sm:items-start">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] bg-white text-red-600 shadow-sm">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 3.5h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          </div>
          <div>
            <h2 className="font-['Space_Grotesk'] text-xl font-bold text-slate-900">Deletion is immediate and can't be undone</h2>
            <p className="mt-2 font-medium leading-relaxed text-slate-600">
              There is no grace period and no recovery window. Once you confirm, the account is gone and we can't restore it or its data — you would have to sign up again from scratch. Any remaining wallet balance and any loyalty points you have earned are forfeited, so spend or withdraw them first if you want to keep their value.
            </p>
          </div>
        </div>

        {/* ── In the app ── */}
        <section id="in-the-app" className="mb-16 scroll-mt-28">
          <h2 className="font-['Space_Grotesk'] text-3xl font-bold text-slate-900">Delete from the app</h2>
          <p className="mt-3 max-w-3xl font-medium leading-relaxed text-slate-500">
            Both of our apps carry the same self-service option. You need your password, so sign in first.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {appGuides.map((guide) => (
              <div key={guide.id} className="rounded-[30px] border border-slate-100 bg-white p-8 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] bg-slate-50 ${guide.accent}`}>
                    {guide.icon}
                  </div>
                  <div>
                    <h3 className="font-['Space_Grotesk'] text-xl font-bold text-slate-900">{guide.app}</h3>
                    <span className={`mt-1 inline-flex rounded-[10px] border px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] ${guide.badge}`}>
                      {guide.audience}
                    </span>
                  </div>
                </div>

                <ol className="mt-7 space-y-5">
                  {guide.steps.map((step, index) => (
                    <li key={index} className="flex gap-4">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[12px] font-black text-white">
                        {index + 1}
                      </span>
                      <p className="pt-0.5 font-medium leading-relaxed text-slate-600">{step}</p>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        {/* ── On the web ── */}
        <section id="on-the-web" className="mb-16 scroll-mt-28 rounded-[40px] border border-slate-100 bg-slate-50 p-8 sm:p-10">
          <h2 className="font-['Space_Grotesk'] text-3xl font-bold text-slate-900">Delete on the web</h2>
          <p className="mt-3 max-w-3xl font-medium leading-relaxed text-slate-500">
            Prefer a browser? Sign in to your store's Routeit portal and follow the path for your account type. As in the apps, you confirm with your password and by typing <TypedToken /> before the button unlocks.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {webGuides.map((guide) => (
              <div key={guide.id} className="rounded-[24px] border border-slate-100 bg-white p-7 shadow-sm">
                <h3 className="font-['Space_Grotesk'] text-lg font-bold text-slate-900">{guide.role}</h3>
                <ol className="mt-4 space-y-2">
                  {guide.path.map((crumb, index) => (
                    <li key={crumb} className="flex items-center gap-3 text-sm font-bold text-slate-600">
                      <span className="w-4 shrink-0 text-center text-[11px] font-black text-slate-300">{index + 1}</span>
                      {crumb}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        {/* ── What gets deleted ── */}
        <section id="what-is-deleted" className="mb-16 scroll-mt-28">
          <h2 className="font-['Space_Grotesk'] text-3xl font-bold text-slate-900">What gets deleted</h2>
          <p className="mt-3 max-w-3xl font-medium leading-relaxed text-slate-500">
            Deleting your account removes your personal data from every store workspace you used it in — not just the one you were signed in to.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2">
            {removedData.map((item) => (
              <div key={item.title} className="flex gap-4">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </span>
                <div>
                  <h3 className="font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-sm font-medium leading-relaxed text-slate-500">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── What is kept ── */}
        <section id="what-is-kept" className="relative mb-16 scroll-mt-28 overflow-hidden rounded-[40px] bg-slate-900 p-8 text-white shadow-2xl sm:p-10">
          <div className="bg-brand-gradient absolute right-0 top-0 h-40 w-40 rounded-full opacity-10 blur-[50px]"></div>
          <h2 className="font-['Space_Grotesk'] text-3xl font-bold">What is kept, and why</h2>
          <div className="mt-6 space-y-5 font-medium leading-relaxed text-slate-300">
            <p>
              Completed order and delivery records stay with the store you ordered from, or delivered for. The store is the business that took your order, and it needs those records for its own business, tax and accounting purposes — the same way a shop keeps its till receipts.
            </p>
            <p>
              Your account is detached from those records when it is deleted, so they are no longer linked to a sign-in or a profile. The records themselves can still contain the details that were entered for that order, such as the delivery address, the recipient's name and phone number, notes, and the proof-of-delivery photo. If you want those removed too, say so when you contact us and we will pass the request to the store.
            </p>
            <p>
              Chat messages and support tickets stay with the store or with us, but your name on them is replaced with "Deleted user". Invoices that we issued to merchants are kept for accounting and tax purposes.
            </p>
            <p className="rounded-[20px] border border-white/10 bg-white/5 p-6 text-slate-200">
              {DELETE_ACCOUNT_WARNING}
            </p>
          </div>
        </section>

        {/* ── Request by email ── */}
        <section id="request-by-email" className="mb-16 scroll-mt-28 rounded-[40px] border border-slate-100 bg-white p-8 shadow-sm sm:p-10">
          <h2 className="font-['Space_Grotesk'] text-3xl font-bold text-slate-900">Can't sign in?</h2>
          <p className="mt-3 max-w-3xl font-medium leading-relaxed text-slate-500">
            If you have lost access to your account, or you have already removed the app, you can ask us to delete it for you.
          </p>

          <ul className="mt-7 space-y-4">
            {[
              <>Email <a href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20account`} className="font-bold text-[#2548AB] underline decoration-blue-200 underline-offset-4 hover:decoration-[#2548AB]">{SUPPORT_EMAIL}</a> from the email address on the account — that is how we confirm the request is really yours.</>,
              <>Use the subject line <span className="font-bold text-slate-900">Delete my account</span>, and tell us which app you used: Routeit Go, Routeit Driver, or the merchant dashboard.</>,
              <>If you know the store you ordered from or delivered for, mention it — it helps us find the right account faster.</>,
              <>We may ask one or two questions to verify the account before we delete it. We will never ask for your password.</>,
              <>We respond within 30 days of receiving your request.</>,
            ].map((line, index) => (
              <li key={index} className="flex gap-4">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300"></span>
                <p className="font-medium leading-relaxed text-slate-600">{line}</p>
              </li>
            ))}
          </ul>

          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20account`}
            className="btn-ui bg-brand-gradient mt-9 inline-flex rounded-[15px] px-10 font-black text-white shadow-xl transition-all hover:scale-105 active:scale-95"
          >
            Email a deletion request
          </a>
        </section>

        {/* ── Request online (no sign-in needed) ── */}
        <section id="request-online" className="mb-16 scroll-mt-28 rounded-[40px] border border-slate-100 bg-white p-8 shadow-sm sm:p-10">
          <h2 className="font-['Space_Grotesk'] text-3xl font-bold text-slate-900">{deleteForm.title}</h2>
          <p className="mt-3 max-w-3xl font-medium leading-relaxed text-slate-500">{deleteForm.intro}</p>
          <DeletionRequestForm />
        </section>

        {/* ── Related policies ── */}
        <div className="flex flex-col items-center gap-4 border-t border-slate-100 pt-12 text-center">
          <p className="font-medium text-slate-500">
            Want the full picture of what we collect and how long we hold it?
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/privacy"
              className="rounded-[15px] border border-slate-200 px-6 py-2.5 text-sm font-bold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50"
            >
              Privacy policy
            </Link>
            <Link
              to="/compliance"
              className="rounded-[15px] border border-slate-200 px-6 py-2.5 text-sm font-bold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50"
            >
              Data and trust
            </Link>
            <Link
              to="/terms"
              className="rounded-[15px] border border-slate-200 px-6 py-2.5 text-sm font-bold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50"
            >
              Terms of service
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeleteAccountView;
