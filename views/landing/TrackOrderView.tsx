import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Package } from 'lucide-react';
import RequiredMark from '../../components/common/RequiredMark';
import SEO from '../../components/common/SEO';
import SiteLanguageMenu from '../../components/common/SiteLanguageMenu';
import {
  lookupTrackingToken,
  TrackingThrottledError,
} from '../../services/publicTracking';

/*
 * Public lookup form for customers who don't have the SMS-issued
 * tracking link. The customer types their order number (e.g.
 * `ICAG-1022`) plus the phone OR email used at checkout; we POST to
 * `/track/lookup`, get back the secret tracking token, and navigate
 * to `/track/:token` where the existing `PublicTrackView` renders the
 * live map / status timeline / refund flow. Keeping the lookup view
 * thin (no duplicate order-details rendering) so there's one source
 * of truth for the customer tracking experience.
 *
 * Error handling: we surface a single generic message for every miss
 * (order not found, contact mismatch) so we never leak whether a given
 * order number exists. Throttle (429) gets its own polite copy. A 2 s
 * client-side cooldown after each submit discourages retry storms;
 * the backend `throttle:10,1` middleware is the real defence.
 */

const COOLDOWN_MS = 2000;
const BRAND = '#2548AB';

const TrackOrderView: React.FC = () => {
  const navigate = useNavigate();
  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const orderInput = orderNumber.trim();
    const contactInput = contact.trim();
    if (!orderInput || !contactInput) {
      setError('Enter both your order number and the phone or email you used at checkout.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { tracking_token } = await lookupTrackingToken(orderInput, contactInput);
      navigate(`/track/${tracking_token}`);
    } catch (err) {
      if (err instanceof TrackingThrottledError) {
        setError(err.message);
      } else {
        // Generic message — same copy for every failure so we don't
        // leak whether the order exists vs the contact is wrong.
        setError("We couldn't find an order matching those details. Double-check the order number and the phone or email used at checkout.");
      }
    } finally {
      setTimeout(() => setSubmitting(false), COOLDOWN_MS);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] py-10 lg:py-14">
      <SEO
        title="Track your order | Routeit"
        description="Look up your delivery with your order number and the phone number or email used at checkout."
        keywords="track delivery, order tracking, routeit tracking"
      />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Routeit logo — content-area home affordance even if the
            landing header is scrolled past. */}
        <div className="mb-8 flex items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center group" aria-label="Routeit home">
            <img
              src="/assets/Main_logo.png"
              alt="Routeit"
              className="h-10 transition-transform duration-300 group-hover:scale-105"
            />
          </Link>
          <SiteLanguageMenu />
        </div>

        <section className="overflow-hidden rounded-[28px] border border-slate-100 bg-white shadow-[0_30px_70px_-35px_rgba(15,23,42,0.35)]">
          <div className="grid lg:grid-cols-[1.15fr_1fr]">
            {/* LEFT — illustration video */}
            <div className="relative bg-gradient-to-br from-slate-50 to-white p-6 lg:p-8 min-h-[480px] flex items-center justify-center">
              <video
                ref={(el) => {
                  // Belt-and-suspenders: force muted and call play() once
                  // the element mounts. Some browsers reject the bare
                  // autoPlay attribute, but the imperative play() invoked
                  // right after a muted assignment always succeeds.
                  if (el) {
                    el.muted = true;
                    void el.play().catch(() => { /* swallow */ });
                  }
                }}
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                aria-label="Routeit real-time order tracking illustration"
                className="w-full h-auto max-h-[560px] object-contain"
              >
                <source src="/assets/track-order-video.mp4" type="video/mp4" />
                {/* Fallback for ancient browsers / when JS is off */}
                <img
                  src="/assets/track-order-image.png"
                  alt="Routeit real-time order tracking illustration"
                  className="w-full h-auto max-h-[560px] object-contain"
                />
              </video>
            </div>

            {/* RIGHT — form */}
            <div className="p-8 lg:p-12 flex flex-col justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] self-start" style={{ color: BRAND }}>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Real-time tracking
              </span>

              <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 leading-[1.1] lg:text-[44px]">
                Track your order with full delivery visibility.
              </h1>

              <p className="mt-4 text-[15px] leading-relaxed text-slate-500">
                Enter your order number and the phone or email you used at checkout. We'll take you straight to the live map, driver location, and ETA.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 mb-2">Order number<RequiredMark /></label>
                  <div className="relative">
                    <Package className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" strokeWidth={2} />
                    <input
                      required
                      value={orderNumber}
                      onChange={(e) => setOrderNumber(e.target.value)}
                      placeholder="ABC-1234"
                      autoComplete="off"
                      className="w-full rounded-[14px] border border-slate-200 bg-white pl-10 pr-4 py-3.5 text-[14px] font-medium text-slate-900 outline-none transition focus:border-[#2548AB] focus:ring-2 focus:ring-[#2548AB]/15"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 mb-2">Phone or email<RequiredMark /></label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" strokeWidth={2} />
                    <input
                      required
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="The contact you used at checkout"
                      autoComplete="off"
                      className="w-full rounded-[14px] border border-slate-200 bg-white pl-10 pr-4 py-3.5 text-[14px] font-medium text-slate-900 outline-none transition focus:border-[#2548AB] focus:ring-2 focus:ring-[#2548AB]/15"
                    />
                  </div>
                </div>

                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  className="w-full rounded-[14px] bg-brand-gradient py-3.5 text-[15px] font-bold text-white shadow-lg transition hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? 'Looking up…' : 'Track order'}
                </motion.button>

                {error && (
                  <div role="alert" className="rounded-[12px] border border-red-200 bg-red-50 px-3 py-2.5 text-[12px] font-medium leading-snug text-red-700">
                    {error}
                  </div>
                )}

                <p className="text-[12px] text-slate-500">
                  Need help? Browse the{' '}
                  <Link to="/help-center" className="font-semibold hover:underline" style={{ color: BRAND }}>Help center</Link>
                  {' '}or{' '}
                  <Link to="/contact" className="font-semibold hover:underline" style={{ color: BRAND }}>contact us</Link>.
                </p>
              </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default TrackOrderView;
