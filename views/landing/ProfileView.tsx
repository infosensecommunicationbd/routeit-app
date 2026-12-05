import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAdminMerchants, MerchantSummary } from '../../services/auth';
import EmailVerificationBanner from '../../components/common/EmailVerificationBanner';
import SplashLoader from '../../components/common/SplashLoader';

interface StoredTenant {
  id: string;
  name: string;
  domain: string;
  role?: string;
}

interface StoredUser {
  id: number;
  name: string;
  email?: string | null;
  phone?: string | null;
}

const ProfileView: React.FC = () => {
  const token = localStorage.getItem('routeit_auth_token');
  const actorType = localStorage.getItem('routeit_auth_actor_type');
  const [merchants, setMerchants] = useState<MerchantSummary[]>([]);
  const [isMerchantsLoading, setIsMerchantsLoading] = useState(false);
  const [merchantsError, setMerchantsError] = useState('');

  const user = useMemo(() => {
    const raw = localStorage.getItem('routeit_auth_user');
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as StoredUser;
    } catch {
      return null;
    }
  }, []);

  const tenant = useMemo(() => {
    const raw = localStorage.getItem('routeit_auth_tenant');
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as StoredTenant;
    } catch {
      return null;
    }
  }, []);

  const isLoggedIn = Boolean(token && user);
  const isPlatformAdmin = actorType === 'platform_admin';
  const merchantPortalUrl = tenant?.domain
    ? `${window.location.protocol}//${tenant.domain}/dashboard`
    : null;
  // Merchant owners have no reason to dwell on /profile — the page's
  // only merchant-facing action is "Visit my dashboard". Skip the dead
  // hop and send them straight to the tenant subdomain. Platform admins
  // and unprovisioned-domain merchants fall through to the regular UI.
  const shouldAutoRedirectToDashboard = isLoggedIn && !isPlatformAdmin && !!merchantPortalUrl;

  useEffect(() => {
    if (shouldAutoRedirectToDashboard && merchantPortalUrl) {
      window.location.assign(merchantPortalUrl);
    }
  }, [shouldAutoRedirectToDashboard, merchantPortalUrl]);

  useEffect(() => {
    if (!isPlatformAdmin || !token) {
      return;
    }

    setIsMerchantsLoading(true);
    setMerchantsError('');

    fetchAdminMerchants(token)
      .then((data) => setMerchants(data))
      .catch((error) => {
        const message = error instanceof Error ? error.message : 'Failed to load merchants';
        setMerchantsError(message);
      })
      .finally(() => setIsMerchantsLoading(false));
  }, [isPlatformAdmin, token]);

  const logout = () => {
    localStorage.removeItem('routeit_auth_token');
    localStorage.removeItem('routeit_auth_user');
    localStorage.removeItem('routeit_auth_actor_type');
    localStorage.removeItem('routeit_auth_tenant');
    window.location.assign('/');
  };

  if (shouldAutoRedirectToDashboard) {
    return <SplashLoader />;
  }

  if (!isLoggedIn) {
    return (
      <section className="mt-24 mesh-gradient px-4 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl rounded-[24px] border border-slate-200 bg-white p-8 text-center shadow-[0_30px_60px_-35px_rgba(15,23,42,0.45)] sm:p-10">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">Routeit profile</p>
          <h1 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">You are not logged in</h1>
          <p className="mt-4 text-sm font-medium text-slate-600 sm:text-base">
            Sign in to view your account profile and tenant information.
          </p>
          <Link
            to="/login"
            className="mx-auto mt-8 inline-flex rounded-xl bg-brand-gradient px-6 py-3 text-sm font-black text-white transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
          >
            Go to sign in
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-24 mesh-gradient px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-6xl">
        <EmailVerificationBanner context="platform" wrapperClassName="mb-4 overflow-hidden rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-[0_30px_60px_-35px_rgba(15,23,42,0.45)] sm:p-8">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">Profile</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">Welcome, {user?.name}</h1>
            <p className="mt-3 text-sm font-medium text-slate-600">
              This is your base account page. You can now continue with dashboard features from here.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">User ID</p>
                <p className="mt-2 text-base font-bold text-slate-900">{user?.id}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Email</p>
                <p className="mt-2 text-base font-bold text-slate-900">{user?.email || 'N/A'}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Phone</p>
                <p className="mt-2 text-base font-bold text-slate-900">{user?.phone || 'N/A'}</p>
              </div>
            </div>
          </article>

          <aside className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-[0_30px_60px_-35px_rgba(15,23,42,0.45)] sm:p-8">
            {!isPlatformAdmin ? (
              <>
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">Your workspace</p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">{tenant?.name || 'Organization'}</h2>
                {tenant?.domain && (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500">Subdomain</p>
                    <p className="mt-2 break-all font-mono text-lg font-bold text-slate-900">{tenant.domain}</p>
                  </div>
                )}
                {tenant?.role && (
                  <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                    Role: <span className="font-bold text-slate-800">{tenant.role}</span>
                  </p>
                )}
                {merchantPortalUrl ? (
                  <button
                    type="button"
                    onClick={() => window.location.assign(merchantPortalUrl)}
                    className="mt-5 w-full rounded-xl bg-brand-gradient py-3.5 text-sm font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
                  >
                    Visit my dashboard →
                  </button>
                ) : (
                  <p className="mt-4 text-xs font-semibold text-amber-600">
                    Your workspace subdomain is being provisioned. Please refresh in a moment.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">SaaS admin</p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">Registered merchants</h2>
                <div className="mt-6 max-h-[420px] space-y-3 overflow-auto rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  {isMerchantsLoading && (
                    <p className="text-sm font-semibold text-slate-600">Loading merchants...</p>
                  )}
                  {merchantsError && (
                    <p className="text-sm font-semibold text-red-600">{merchantsError}</p>
                  )}
                  {!isMerchantsLoading && !merchantsError && merchants.length === 0 && (
                    <p className="text-sm font-semibold text-slate-600">No merchants found.</p>
                  )}
                  {!isMerchantsLoading && !merchantsError && merchants.map((merchant) => (
                    <article key={merchant.id} className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="text-sm font-bold text-slate-900">{merchant.name}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-500">{merchant.domain}</p>
                      <p className="mt-2 text-xs font-semibold text-slate-700">
                        Owner: {merchant.owners[0]?.name || 'N/A'} ({merchant.owners[0]?.email || merchant.owners[0]?.phone || 'N/A'})
                      </p>
                    </article>
                  ))}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={logout}
              className="mt-8 w-full rounded-xl border border-slate-300 bg-white py-3 text-sm font-black text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
            >
              Sign out
            </button>
          </aside>
        </div>
      </div>
    </section>
  );
};

export default ProfileView;
