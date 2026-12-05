import React, { useEffect, useRef, useState } from 'react';
import SEO from '../../components/common/SEO';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { verifyEmail, markLocalUserEmailVerified, type VerifiedAccountType } from '../../services/auth';

interface VerifyEmailViewProps {
  tenantDomain?: string;
}

/** How long the "Email verified" confirmation stays up before moving on —
 *  long enough to read it, counted down on screen. */
const REDIRECT_SECONDS = 6;

const VerifyEmailView: React.FC<VerifyEmailViewProps> = ({ tenantDomain }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const query = new URLSearchParams(location.search);
  const token = query.get('token') || '';
  const userId = query.get('user_id') || '';

  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [errorMessage, setErrorMessage] = useState('');
  const [verifiedType, setVerifiedType] = useState<VerifiedAccountType>(null);

  // A customer goes to the customer sign-in, a driver to the driver one, a
  // team member to the dashboard one — never the generic chooser when the
  // account is known. The API's answer wins (it read the account, so even a
  // link sent before links carried `as` routes correctly); the link's `as`
  // covers a failed link. On the apex, '/login' is the merchant sign-in.
  const linkType = query.get('as');
  const accountType = tenantDomain
    ? verifiedType ?? (linkType === 'driver' || linkType === 'customer' ? linkType : null)
    : null;
  const loginPath = !tenantDomain
    ? '/login'
    : accountType === 'driver'
      ? '/driver/login'
      : accountType === 'customer'
        ? '/customer/login'
        : accountType === 'merchant'
          ? '/login'
          : '/';
  const signInName = accountType === 'driver' ? 'driver sign-in' : accountType === 'customer' ? 'customer sign-in' : 'sign-in';
  // Most drivers and customers sign up in the mobile apps and only open this
  // page from the email, so point them back to the app they came from.
  const appName = accountType === 'driver' ? 'Routeit Driver' : accountType === 'customer' ? 'Routeit Go' : null;
  // The API marks links for sign-ups made in the apps with `src=app`. Those
  // people belong back in the app, so the page says so and stays put; the
  // web sign-in is only a secondary way on.
  const fromApp = query.get('src') === 'app';

  // Signed up on the web: once verified, move on to their own sign-in page by
  // itself — only when that page is known (the generic chooser is never a
  // destination worth a redirect) — after a visible countdown.
  const redirects = status === 'success' && !fromApp && loginPath !== '/';
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);
  useEffect(() => {
    if (!redirects) return;
    setSecondsLeft(REDIRECT_SECONDS);
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const left = REDIRECT_SECONDS - Math.floor((Date.now() - startedAt) / 1000);
      if (left <= 0) {
        window.clearInterval(timer);
        navigate(loginPath, { replace: true });
        return;
      }
      setSecondsLeft(left);
    }, 250);
    return () => window.clearInterval(timer);
  }, [redirects, loginPath, navigate]);

  // The token is single-use. React StrictMode runs this effect twice in
  // development, and the second call reported a link that had just worked
  // as invalid — so send it once per page load.
  const verifyStarted = useRef(false);

  useEffect(() => {
    if (!token || !userId) {
      setStatus('error');
      setErrorMessage('Invalid verification link.');
      return;
    }
    if (verifyStarted.current) return;
    verifyStarted.current = true;

    const verify = async () => {
      try {
        const { accountType: verified } = await verifyEmail({
          userId: parseInt(userId, 10),
          token,
          tenantDomain,
        });

        markLocalUserEmailVerified(parseInt(userId, 10));
        setVerifiedType(verified);
        setStatus('success');
      } catch (err) {
        setStatus('error');
        setErrorMessage(err instanceof Error ? err.message : 'Verification failed.');
      }
    };

    verify();
  }, [token, userId, tenantDomain]);

  return (
    <div className="min-h-screen mesh-gradient flex items-center justify-center px-4 py-6">
      <SEO title="Verify your email | Routeit" />
      <div className="w-full max-w-md">
        <div className="relative overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_30px_60px_-35px_rgba(15,23,42,0.45)]">
          <div className="p-6 sm:p-8 text-center">
            <Link to="/" className="mb-6 inline-flex items-center rounded-[12px] p-2 transition hover:bg-slate-50">
              <img src="/assets/Main_logo.png" alt="Routeit logo" className="h-14 sm:h-16" />
            </Link>

            {status === 'verifying' && (
              <>
                <h1 className="text-3xl font-bold text-slate-900">Verifying email...</h1>
                <div className="mt-6 flex justify-center">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-300 border-t-[#00B7D1]" />
                </div>
                <p className="mt-4 text-sm font-medium text-slate-500">Please wait while we verify your email address.</p>
              </>
            )}

            {status === 'success' && (
              <>
                <h1 className="text-3xl font-bold text-slate-900">Email verified!</h1>
                <div className="mt-6 space-y-4">
                  <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                    <div className="flex items-center justify-center gap-2">
                      <svg className="h-5 w-5 text-[#00C966]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm font-bold text-green-700">Your email has been verified successfully!</p>
                    </div>
                  </div>
                  {fromApp ? (
                    <>
                      <p className="text-base font-bold text-slate-900">
                        {appName
                          ? `Go back to the ${appName} app and sign in there.`
                          : 'Go back to the app you signed up in and sign in there.'}
                      </p>
                      <Link
                        to={loginPath}
                        className="inline-block text-sm font-bold text-[#2548AB] transition hover:text-[#00B7D1]"
                      >
                        Or sign in on the web
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link
                        to={loginPath}
                        className="block w-full rounded-xl bg-brand-gradient py-3.5 text-center text-base font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
                      >
                        Continue to sign in
                      </Link>
                      {redirects && (
                        <p className="text-sm font-medium text-slate-500">
                          <span className="sr-only" role="status">Taking you to the {signInName} shortly.</span>
                          <span aria-hidden="true">
                            Taking you to the {signInName} in {secondsLeft} second{secondsLeft === 1 ? '' : 's'}…
                          </span>
                        </p>
                      )}
                      {/* Links sent before they carried `src` still reach
                          people who signed up in an app. */}
                      {appName && (
                        <p className="text-sm font-medium text-slate-500">
                          Signed up in the {appName} app? Head back to it and carry on.
                        </p>
                      )}
                    </>
                  )}
                </div>
              </>
            )}

            {status === 'error' && (
              <>
                <h1 className="text-3xl font-bold text-slate-900">Verification failed</h1>
                <div className="mt-6 space-y-4">
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                    <div className="flex items-center justify-center gap-2">
                      <svg className="h-5 w-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                      <p className="text-sm font-bold text-red-700">{errorMessage || 'Invalid or expired verification link.'}</p>
                    </div>
                  </div>
                  <Link
                    to={loginPath}
                    className="block w-full rounded-xl bg-brand-gradient py-3.5 text-center text-base font-black text-white shadow-lg transition hover:shadow-[0_20px_40px_-20px_rgba(0,183,209,0.6)]"
                  >
                    Go to sign in
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmailView;
