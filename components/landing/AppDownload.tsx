
import React from 'react';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

// Stable download URLs — the backend serves whichever APK build was
// published last, so these links never need touching on a new release.
const CUSTOMER_APK_URL = `${API_BASE_URL}/app/releases/customer/download`;
const DRIVER_APK_URL = `${API_BASE_URL}/app/releases/driver/download`;

const AppDownload: React.FC = () => {
  return (
    <div className="w-full bg-white py-8 lg:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <section className="relative overflow-hidden rounded-[32px] border border-slate-800/80 bg-[#070C1A] shadow-[0_60px_120px_-60px_rgba(0,0,0,0.95)]">
          <div className="absolute -top-32 -right-20 h-72 w-72 rounded-full bg-[#2548AB]/30 blur-3xl" />
          <div className="absolute -bottom-36 -left-16 h-80 w-80 rounded-full bg-[#00C966]/20 blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.04),transparent_38%,rgba(0,183,209,0.09)_100%)]" />

          <div className="relative z-10 p-6 sm:p-8 lg:p-12">
            <div className="mb-8 flex flex-col gap-4 lg:mb-10 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.28em] text-[#00B7D1]">
                  <span className="h-2 w-2 rounded-full bg-[#00C966] animate-pulse"></span>
                  Available now
                </span>
                <h1 className="mt-4 text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-5xl font-['Space_Grotesk']">
                  Get the right app in seconds.
                </h1>
                <p className="mt-3 text-base font-medium leading-relaxed text-slate-300 sm:text-lg">
                  Two focused downloads, one clear choice. Use the customer app for rides and deliveries or install the partner app to start earning.
                </p>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <article className="rounded-[24px] border border-white/10 bg-white/[0.04] p-5 sm:p-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-white/10 bg-slate-900 text-white">
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white font-['Space_Grotesk']">User app</h3>
                    <p className="text-[11px] font-black uppercase tracking-[0.24em] text-slate-400">For customers</p>
                  </div>
                </div>

                <p className="mb-4 text-sm font-medium leading-relaxed text-slate-300">
                  Book rides, track parcels, and order food in one streamlined interface.
                </p>

                <ul className="mb-5 space-y-2 text-sm text-slate-300">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00B7D1]"></span>
                    Live tracking and ETA updates
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00B7D1]"></span>
                    Fast checkout and saved addresses
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00B7D1]"></span>
                    In-app support
                  </li>
                </ul>

                <div>
                  <a href={CUSTOMER_APK_URL} aria-label="Download for Android" className="flex items-center justify-center gap-2 rounded-[12px] border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/10 active:scale-[0.98]">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m0 0l-4-4m4 4l4-4" /></svg>
                    Download for Android
                  </a>
                </div>
              </article>

              <article className="rounded-[24px] border border-[#00C966]/30 bg-linear-to-br from-[#00C966]/10 to-white/[0.03] p-5 sm:p-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-[15px] border border-[#00C966]/40 bg-[#00C966]/15 text-[#00C966]">
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white font-['Space_Grotesk']">Partner app</h3>
                    <p className="text-[11px] font-black uppercase tracking-[0.24em] text-[#00C966]">For driver partners</p>
                  </div>
                </div>

                <p className="mb-6 text-sm font-medium leading-relaxed text-slate-300">
                  Accept trips, optimize routes, and monitor payouts from a single partner dashboard.
                </p>

                <a href={DRIVER_APK_URL} className="btn-ui btn-ui-md flex w-full items-center justify-center rounded-[15px] bg-brand-gradient px-4 text-base font-black text-white shadow-lg shadow-[#00B7D1]/25 transition-all hover:-translate-y-0.5 active:scale-[0.98]">
                  Download APK
                </a>
              </article>
            </div>

            <div className="mt-5 rounded-[18px] border border-white/10 bg-slate-900/50 px-4 py-3 text-sm text-slate-300">
              Need help choosing? Customers use <span className="font-bold text-white">user app</span>. Drivers and couriers use <span className="font-bold text-white">partner app</span>.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AppDownload;
