import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ProfileAvatar from '../../../components/common/ProfileAvatar';
import { resolveDriverAvatarUrl } from '../../../services/drivers';
import { fetchCustomerDriverProfile, type CustomerDriverProfile } from '../../../services/orders';
import { getVehicleIcon, getVehicleLabel } from '../../dashboard/drivers/components/DriverHelpers';
import { formatInMerchantTz } from '../../../utils/date';

/* ── Small presentational helpers ─────────────────────────────────── */

const STAR_PATH =
  'M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z';

const StarRow: React.FC<{ rating: number; className?: string }> = ({ rating, className = 'h-4 w-4' }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((n) => (
      <svg
        key={n}
        className={`${className} ${n <= Math.round(rating) ? 'text-amber-400' : 'text-gray-200 dark:text-slate-700'}`}
        fill="currentColor"
        viewBox="0 0 20 20"
      >
        <path d={STAR_PATH} />
      </svg>
    ))}
  </div>
);

const StatTile: React.FC<{ label: string; value: React.ReactNode; tone: string; icon: React.ReactNode }> = ({
  label,
  value,
  tone,
  icon,
}) => (
  <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
    <div className="flex items-center gap-1.5">
      <span className={tone}>{icon}</span>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">{label}</p>
    </div>
    <p className="mt-1 text-[18px] font-bold text-gray-900 dark:text-slate-100">{value}</p>
  </div>
);

const TagChip: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-600 dark:bg-slate-800 dark:text-slate-300">
    {children}
  </span>
);

const prettyTag = (t: string) => t.replace(/_/g, ' ').replace(/^\s*./, (c) => c.toUpperCase());

const monthYear = (iso: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return formatInMerchantTz(d, { month: 'long', year: 'numeric' });
};

const reviewDate = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return formatInMerchantTz(d, { month: 'short', day: 'numeric', year: 'numeric' });
};

/* ── Page ─────────────────────────────────────────────────────────── */

const CustomerDriverProfileView: React.FC = () => {
  const navigate = useNavigate();
  const { driverId } = useParams<{ driverId: string }>();
  const [profile, setProfile] = useState<CustomerDriverProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!driverId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchCustomerDriverProfile(driverId)
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load driver');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [driverId, refreshKey]);

  const goBack = () => navigate(-1);

  if (loading && !profile) {
    return (
      <div className="dashboard-page min-h-screen flex items-center justify-center">
        <div className="text-center">
          <svg className="mx-auto h-8 w-8 animate-spin text-[#2548AB]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
          <p className="mt-3 text-[12px] text-gray-500 dark:text-slate-400">Loading driver…</p>
        </div>
      </div>
    );
  }

  if ((error && !profile) || !profile) {
    return (
      <div className="dashboard-page min-h-screen">
        <div className="mx-auto max-w-3xl rounded-2xl border border-gray-100 bg-white p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <p className="text-[14px] font-semibold text-gray-900 dark:text-slate-100">Couldn't load this driver</p>
          <p className="mt-1 text-[12px] text-gray-500 dark:text-slate-400">
            {error ?? 'This driver isn’t available.'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Go back
            </button>
            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { driver, reviews } = profile;
  const avatar = resolveDriverAvatarUrl(driver.avatar_url);
  // An unrated driver carries 0 (or null) — that is "no ratings", not "0.0".
  const ratingText = driver.rating != null && driver.rating > 0 ? driver.rating.toFixed(1) : null;
  const total = reviews.summary.total;
  const vehicleType = driver.vehicle.type;
  const plate = driver.vehicle.plate;
  const vehicleDetails = [
    driver.vehicle.color,
    driver.vehicle.make,
    driver.vehicle.model,
    driver.vehicle.year ? String(driver.vehicle.year) : null,
  ].filter(Boolean);

  return (
    <div className="dashboard-page min-h-screen">
      <div className="mx-auto w-full max-w-5xl space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            className="rounded-lg p-1.5 text-gray-400 transition-all hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Go back"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <h1 className="text-[15px] font-semibold text-gray-900 dark:text-slate-100">Driver profile</h1>
        </div>

        {/* Hero */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 lg:p-6">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <ProfileAvatar name={driver.name} avatar={avatar} size="xl" className="rounded-2xl shadow-sm" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[20px] font-bold text-gray-900 dark:text-slate-100">{driver.name}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {ratingText ? (
                  <span className="inline-flex items-center gap-1.5">
                    <StarRow rating={driver.rating ?? 0} className="h-4 w-4" />
                    <span className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">{ratingText}</span>
                    <span className="text-[12px] text-gray-400 dark:text-slate-500">
                      ({total} review{total === 1 ? '' : 's'})
                    </span>
                  </span>
                ) : (
                  <span className="text-[12px] font-medium text-gray-500 dark:text-slate-400">No ratings yet</span>
                )}
                {vehicleType && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-700 dark:bg-slate-800 dark:text-slate-200">
                    <span className="text-gray-500 dark:text-slate-400">{getVehicleIcon(vehicleType, 'w-3.5 h-3.5')}</span>
                    {getVehicleLabel(vehicleType)}
                    {plate && <span className="font-mono font-normal text-gray-400 dark:text-slate-500">· {plate}</span>}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[11px] text-gray-400 dark:text-slate-500">Member since {monthYear(driver.joined_date)}</p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            label="Rating"
            tone="text-amber-500"
            value={ratingText ?? '—'}
            icon={<svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20"><path d={STAR_PATH} /></svg>}
          />
          <StatTile
            label="Deliveries"
            tone="text-blue-500"
            value={driver.completed_deliveries.toLocaleString()}
            icon={
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM20 17a2 2 0 11-4 0 2 2 0 014 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V5a1 1 0 00-1-1H4a1 1 0 00-1 1v11a1 1 0 001 1h1m8-1h3m-3 0a2 2 0 104 0m-7 0H9m4-9h3.586a1 1 0 01.707.293l2.414 2.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1" />
              </svg>
            }
          />
          <StatTile
            label="On-time"
            tone="text-emerald-500"
            value={driver.on_time_rate != null ? `${driver.on_time_rate}%` : '—'}
            icon={
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
          <StatTile
            label="Acceptance"
            tone="text-violet-500"
            value={driver.acceptance_rate != null ? `${driver.acceptance_rate}%` : '—'}
            icon={
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
        </div>

        {/* Ratings breakdown + reviews */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          {/* Breakdown */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">Ratings</h3>
            {total > 0 ? (
              <>
                <div className="mt-3 flex items-end gap-2">
                  <span className="text-[28px] font-bold leading-none text-gray-900 dark:text-slate-100">
                    {(reviews.summary.average || driver.rating || 0).toFixed(1)}
                  </span>
                  <div className="pb-0.5">
                    <StarRow rating={reviews.summary.average || driver.rating || 0} className="h-3.5 w-3.5" />
                    <p className="mt-0.5 text-[11px] text-gray-400 dark:text-slate-500">
                      {total} review{total === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <div className="mt-4 space-y-1.5">
                  {[5, 4, 3, 2, 1].map((n) => {
                    const count = reviews.summary.distribution[String(n)] ?? 0;
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                    return (
                      <div key={n} className="flex items-center gap-2 text-[11px]">
                        <span className="w-3 text-gray-500 dark:text-slate-400">{n}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-800">
                          <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-8 text-right text-gray-400 dark:text-slate-500">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="mt-3 text-[12px] text-gray-500 dark:text-slate-400">No ratings yet.</p>
            )}
          </div>

          {/* Recent reviews */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">What customers said</h3>
            {reviews.recent.length > 0 ? (
              <ul className="mt-3 space-y-4">
                {reviews.recent.map((r) => (
                  <li key={r.id} className="border-b border-gray-100 pb-4 last:border-0 last:pb-0 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <StarRow rating={r.rating} className="h-3.5 w-3.5" />
                        <span className="text-[12px] font-semibold text-gray-800 dark:text-slate-200">{r.reviewer_name}</span>
                      </div>
                      <span className="text-[11px] text-gray-400 dark:text-slate-500">{reviewDate(r.created_at)}</span>
                    </div>
                    {r.comment && (
                      <p className="mt-1.5 text-[12px] leading-relaxed text-gray-600 dark:text-slate-300">{r.comment}</p>
                    )}
                    {r.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {r.tags.map((t) => (
                          <TagChip key={t}>{prettyTag(t)}</TagChip>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[12px] text-gray-500 dark:text-slate-400">
                No written reviews yet — be the first to rate this driver after your next delivery.
              </p>
            )}
          </div>
        </div>

        {/* Vehicle details */}
        {(vehicleType || vehicleDetails.length > 0 || plate) && (
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">Vehicle</h3>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-500 dark:bg-slate-800 dark:text-slate-400">
                {getVehicleIcon(vehicleType ?? 'car', 'w-5 h-5')}
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">
                  {vehicleType ? getVehicleLabel(vehicleType) : 'Vehicle'}
                </p>
                <p className="text-[12px] text-gray-500 dark:text-slate-400">
                  {vehicleDetails.length > 0 ? vehicleDetails.join(' · ') : 'No details on file'}
                  {plate && <span className="font-mono"> · {plate}</span>}
                </p>
              </div>
            </div>
          </div>
        )}

        <p className="px-1 pb-2 text-center text-[11px] text-gray-400 dark:text-slate-500">
          Driver details are shared so you know who's handling your delivery. Contact info stays private.
        </p>
      </div>
    </div>
  );
};

export default CustomerDriverProfileView;
