import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Copy,
  Info,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  Printer,
  ShieldCheck,
  Star,
  Store,
  Truck,
  UserRound,
} from 'lucide-react';
import SplashLoader from '../../components/common/SplashLoader';
import DriverRating from '../../components/common/DriverRating';
import {
  fetchPublicDriverPosition,
  fetchPublicReceipt,
  fetchPublicTracking,
  isPublicStorePickup,
  submitPublicDriverRating,
  submitPublicMerchantRating,
  submitPublicRefundRequest,
  TrackingTokenInvalidError,
  type PublicReceipt,
  type PublicTrackingPayload,
} from '../../services/publicTracking';
import DeliveryMap, { type DeliveryMapProps, type DeliveryMapStatus } from '../../components/common/DeliveryMap';
import type { MapProviderSlug } from '../../components/common/MapContainer';
// `isTerminalStatus` is aliased — a local boolean of the same name already
// lives inside the component (the history-timeline guard).
import {
  ORDER_STATUS_LABELS,
  STORE_PICKUP_TRACKING_STEPS,
  isTerminalStatus as isTerminalOrderStatus,
  orderStatusLabelFor,
  proofOfHandoverLabel,
  storePickupStepIndex,
} from '../../services/orderStatus';
import TrackingHeader from '../../components/common/TrackingHeader';
import { type MapPolygon } from '../../components/common/MapShell';
import { useServiceAreaPolygons } from '../../services/serviceArea';
import type { DriverVehicleType } from '../../services/drivers';
import { useTranslator } from '../../services/i18n';
import CallAndChatActions from '../tenant/chat/CallAndChatActions';
import { getAuthSession } from '../../services/auth';
import { formatMoney } from '../../utils/money';
import { formatInMerchantTz, formatOrderStamp } from '../../utils/date';
import OrderSummaryCard from './OrderSummaryCard';
import RequiredMark from '../../components/common/RequiredMark';
import { refundReasonLabel } from '../tenant/customer/orderDetails/constants';
import { isUsableCoordinate } from '../../utils/coordinates';
import SiteLanguageMenu from '../../components/common/SiteLanguageMenu';
import { stripStorePickupMarker } from '../dashboard/orders/fulfillment';

/*
 * Audit — Public no-login tracking page
 *   Rendered at /track/:token with no auth session. Polls the driver-position
 *   endpoint every 5s while the order is out for delivery. Falls back to a
 *   static address view when the user enables low-data mode (stored in
 *   localStorage) so slow-connection customers aren't hammering map tiles.
 */

type StepKey = 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered';

// Labels come from the shared status vocabulary so the public tracker reads
// identically to the customer, driver, and merchant surfaces. Only the per-step
// icon is public-page-specific.
const STATUS_STEPS: Array<{ key: StepKey; label: string; Icon: React.FC<React.SVGProps<SVGSVGElement>> }> = [
  { key: 'pending', label: ORDER_STATUS_LABELS.pending, Icon: ClipboardCheck },
  { key: 'assigned', label: ORDER_STATUS_LABELS.assigned, Icon: UserRound },
  { key: 'picked_up', label: ORDER_STATUS_LABELS.picked_up, Icon: PackageCheck },
  { key: 'in_transit', label: ORDER_STATUS_LABELS.in_transit, Icon: Truck },
  { key: 'delivered', label: ORDER_STATUS_LABELS.delivered, Icon: CheckCircle2 },
];

// A store pickup has a shorter lifecycle with no driver in it — Preparing →
// Ready for pickup → Collected — worded once in the shared status vocabulary.
// Each stage keeps the icon its status has in the delivery stepper above.
const STORE_PICKUP_STATUS_STEPS: typeof STATUS_STEPS = STORE_PICKUP_TRACKING_STEPS.map((step) => ({
  key: step.key as StepKey,
  label: step.label,
  Icon: STATUS_STEPS.find((s) => s.key === step.key)?.Icon ?? ClipboardCheck,
}));

const PUBLIC_API_HOST = (
  (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api') as string
).replace(/\/+$/, '').replace(/\/api\/?$/, '');

/** The Routeit blue, and the fallback whenever a merchant is not white-labelled. */
const ROUTEIT_BLUE = '#2548AB';

const VALID_MAP_PROVIDERS: ReadonlySet<MapProviderSlug> = new Set([
  'google_maps',
  'mapbox',
  'openstreetmap',
  'here_maps',
  'baidu_maps',
]);

/** Coerce the tenant's `map_provider` (from the public payload) to a known
 *  slug. Unknown / missing values fall back to OpenStreetMap — the only
 *  provider that needs no API key, so the unauthenticated map always renders. */
function resolveMapProvider(raw: string | null | undefined): MapProviderSlug {
  return raw && VALID_MAP_PROVIDERS.has(raw as MapProviderSlug)
    ? (raw as MapProviderSlug)
    : 'openstreetmap';
}

/** Resolve a `/storage/...` relative path to an absolute URL the
 *  unauthenticated tracking page can drop into an <img src>. The SPA
 *  may be served from a different origin than the API, so prefixing
 *  the API host (without `/api`) is required. Already-absolute URLs
 *  pass through. */
function absolutePodUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${PUBLIC_API_HOST}${path.startsWith('/') ? '' : '/'}${path}`;
}

/** Map a driver's vehicle string ("Honda CB350 (Motorbike)") into the
 *  five icon families used by the shared driver pin. Same heuristic the
 *  customer-side tracker uses. */
function vehicleFamily(raw: string | null | undefined): DriverVehicleType {
  const v = (raw ?? '').toLowerCase();
  if (v.includes('bicycle') || v.includes('cycle')) return 'bicycle';
  if (v.includes('motor') || v.includes('bike') || v.includes('scooter')) return 'bike';
  if (v.includes('van')) return 'van';
  if (v.includes('truck')) return 'truck';
  return 'car';
}

/** Two-letter initials for the driver avatar placeholder. */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

const StarRow: React.FC<{ rating: number; interactive?: boolean; onChange?: (n: number) => void }> = ({ rating, interactive, onChange }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        disabled={!interactive}
        aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
        aria-pressed={n <= rating}
        onClick={() => interactive && onChange?.(n)}
        className={`${interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default'} transition-transform`}
      >
        <Star
          className={`w-5 h-5 ${n <= rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200 fill-slate-200'}`}
          strokeWidth={1.5}
        />
      </button>
    ))}
  </div>
);

const PublicTrackView: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { t, locale, setLocale } = useTranslator();
  const [data, setData] = useState<PublicTrackingPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [receipt, setReceipt] = useState<PublicReceipt | null>(null);
  const [driverRating, setDriverRating] = useState(0);
  const [merchantRating, setMerchantRating] = useState(0);
  const [driverComment, setDriverComment] = useState('');
  const [merchantComment, setMerchantComment] = useState('');
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundNotes, setRefundNotes] = useState('');
  const [refundError, setRefundError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);

  // Auto-expand the map only when the order is actively in transit —
  // that's when the live driver position is most useful. For pending /
  // assigned / picked_up / delivered, keep the map collapsed behind a
  // toggle so the page stays compact.
  useEffect(() => {
    if (data?.order.status === 'in_transit') {
      setMapExpanded(true);
    }
  }, [data?.order.status]);

  const load = useCallback(async () => {
    if (!token) {
      setError('Missing tracking token');
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const payload = await fetchPublicTracking(token);
      setData(payload);
      // Auto-switch language if the merchant's default_language is something we support.
      if (payload.merchant.default_language === 'km' || payload.merchant.default_language === 'en') {
        try {
          if (!localStorage.getItem('routeit_locale')) setLocale(payload.merchant.default_language as 'en' | 'km');
        } catch { /* ignore */ }
      }
      if (payload.order.status === 'delivered') {
        try {
          const r = await fetchPublicReceipt(token);
          setReceipt(r);
        } catch { /* receipt not ready yet */ }
      }
    } catch (err) {
      if (err instanceof TrackingTokenInvalidError) {
        setExpired(true);
      } else {
        // Surface to the console too — the visible error card can be
        // missed when a wrapper screen styles to white background, and
        // the user-facing message strips technical details. Keeping
        // both paths so dev tooling shows the underlying failure
        // while the UI stays customer-friendly.
        // eslint-disable-next-line no-console
        console.error('[PublicTrackView] tracking load failed', err);
        setError(err instanceof Error ? err.message : 'Could not load tracking.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [token, setLocale]);

  useEffect(() => { void load(); }, [load]);

  // Poll the driver position every 5 seconds while the order is still moving.
  useEffect(() => {
    if (!token || !data || expired) return;
    // A store pickup has no driver to follow ("picked_up" is its ready stage).
    if (isPublicStorePickup(data.order)) return;
    if (!['assigned', 'picked_up', 'in_transit'].includes(data.order.status)) return;
    const tick = async () => {
      try {
        const pos = await fetchPublicDriverPosition(token);
        setData((prev) => {
          if (!prev || !prev.driver) return prev;
          return {
            ...prev,
            driver: {
              ...prev.driver,
              current_latitude: pos.latitude,
              current_longitude: pos.longitude,
              current_heading: pos.heading,
              current_speed_mps: pos.speed,
              last_location_at: pos.last_location_at,
            },
          };
        });
      } catch { /* swallow — UI already shows stale position */ }
    };
    const interval = window.setInterval(() => { void tick(); }, 5000);
    return () => window.clearInterval(interval);
  }, [token, data, expired]);

  // Silently re-fetch the whole tracking payload every 30 s while the order
  // is still moving, so the status stepper / badge / timeline advance without
  // a manual reload — the 5 s loop above only moves the driver pin. Gated on
  // a BOOLEAN (not `data`) because the position tick replaces `data` every
  // 5 s and would otherwise reset this interval before it ever fired. The
  // tick that returns a terminal payload flips the boolean and is therefore
  // the last one; a delivered payload also pulls the receipt, mirroring the
  // initial load().
  const trackingLive = !!data && !expired && !isTerminalOrderStatus(data.order.status);
  useEffect(() => {
    if (!token || !trackingLive) return;
    const refresh = async () => {
      try {
        const payload = await fetchPublicTracking(token);
        setData(payload);
        if (payload.order.status === 'delivered') {
          try { setReceipt(await fetchPublicReceipt(token)); } catch { /* receipt not ready yet */ }
        }
      } catch { /* keep last good payload, retry next tick */ }
    };
    const interval = window.setInterval(() => { void refresh(); }, 30000);
    return () => window.clearInterval(interval);
  }, [token, trackingLive]);

  // Tab title and favicon follow the merchant's brand once their plan
  // includes this surface. The recipient often leaves this page open in a
  // background tab for hours, so the tab strip is the branding they see most.
  //
  // Both are restored on unmount: this is a single-page app, and a tracking
  // link opened from an email can be navigated away from into the rest of the
  // product, which should not keep the merchant's favicon.
  const trackBranding = data?.merchant.branding;
  useEffect(() => {
    if (trackBranding?.applied !== true) return;

    const previousTitle = document.title;
    if (trackBranding.name) {
      document.title = `Track your order · ${trackBranding.name}`;
    }

    const link = trackBranding.favicon_url
      ? document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
      : null;
    const previousIcon = link?.href ?? null;
    if (link && trackBranding.favicon_url) {
      link.href = trackBranding.favicon_url;
    }

    return () => {
      document.title = previousTitle;
      if (link && previousIcon !== null) link.href = previousIcon;
    };
  }, [trackBranding?.applied, trackBranding?.name, trackBranding?.favicon_url]);

  const submitDriver = async () => {
    if (!token || driverRating === 0) return;
    setRatingError(null);
    try {
      await submitPublicDriverRating(token, driverRating, driverComment);
      await load();
    } catch (err) {
      setRatingError(err instanceof Error ? err.message : 'Could not save rating.');
    }
  };

  const submitMerchant = async () => {
    if (!token || merchantRating === 0) return;
    setRatingError(null);
    try {
      await submitPublicMerchantRating(token, merchantRating, merchantComment);
      await load();
    } catch (err) {
      setRatingError(err instanceof Error ? err.message : 'Could not save rating.');
    }
  };

  const submitRefund = async () => {
    if (!token || refundReason.trim().length < 4) return;
    setRefundError(null);
    try {
      await submitPublicRefundRequest(token, refundReason.trim(), refundNotes.trim() || undefined);
      await load();
      setRefundReason('');
      setRefundNotes('');
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : 'Could not submit refund request.');
    }
  };

  // ── Hooks must run on every render ────────────────────────────────────
  // The conditional `return` statements below for expired / loading /
  // error states mean any hook called AFTER them gets skipped on early
  // renders and called on later ones — a Rules-of-Hooks violation that
  // React punishes with a render crash (= blank page). Earlier this
  // surface masked the bug because every order's tracking_token was
  // NULL → every load returned 410 → the view always took the
  // `expired` exit and never reached the hooks below. Now that the
  // backend backfill issues real tokens, the path hits the buggy
  // ordering. Move every hook (`useServiceAreaPolygons` + the two
  // `useMemo`s) UP here so they fire on every render regardless of
  // load state; guard their bodies with explicit null checks against
  // `data` so they produce safe defaults during loading.

  const serviceAreaPolygons = useServiceAreaPolygons();
  const mapPolygons = useMemo<MapPolygon[]>(
    () =>
      serviceAreaPolygons.map((p, idx) => ({
        id: `service-area-${idx}`,
        rings: p.rings,
        color: '#0EA5E9',
        fillOpacity: 0.1,
        weight: 2,
      })),
    [serviceAreaPolygons],
  );

  const podPhotoAbsoluteUrl = data ? absolutePodUrl(data.order.pod_photo_url) : null;

  // Build the props for the shared `DeliveryMap` component (viewerRole=customer).
  // The same status enum drives every map surface — backend returns the
  // canonical pending/assigned/picked_up/in_transit/delivered/failed/cancelled
  // values so we just cast through.
  const deliveryMapProps = useMemo<DeliveryMapProps | null>(() => {
    if (!data) return null;
    const { order, merchant, driver } = data;
    const pickupLat = order.pickup_latitude;
    const pickupLng = order.pickup_longitude;
    const dropLat = order.dropoff_latitude;
    const dropLng = order.dropoff_longitude;
    if (pickupLat == null || pickupLng == null || dropLat == null || dropLng == null) return null;
    const status = order.status as DeliveryMapStatus;

    // Multi-stop pins — the payload ships the raw stops JSON; keep only
    // geocoded entries so the recipient sees every drop-off with the same
    // numbered pins + completion ticks the merchant/driver maps render.
    const stops = (order.stops ?? [])
      .map((s) => {
        const lat = typeof s.lat === 'number' ? s.lat : null;
        const lng = typeof s.lng === 'number' ? s.lng : null;
        if (lat == null || lng == null) return null;
        return {
          lat,
          lng,
          name: typeof s.full_name === 'string' && s.full_name ? s.full_name : undefined,
          address: typeof s.address === 'string' && s.address ? s.address : undefined,
          isCompleted: s.is_completed === true || s.status === 'completed',
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    // Honest pin status: 'online' only while the last GPS ping is fresh
    // (≤3 min old) — previously hardcoded 'online', which could claim a
    // live driver for a stale/offline position.
    const lastSeenMs = driver?.last_location_at ? Date.parse(driver.last_location_at) : NaN;
    const driverIsFresh = Number.isFinite(lastSeenMs) && Date.now() - lastSeenMs <= 3 * 60_000;

    return {
      // Order-scoped routing cache — same key every authenticated surface
      // uses, so the 5 s position poll doesn't re-fetch the polyline. Only
      // for single-stop orders: the order-scoped path routes to the FINAL
      // stop only, so a multi-stop order uses the waypoint-keyed path
      // (omit orderId) that routes through every numbered pin.
      orderId: stops.length > 1 ? undefined : String(order.id),
      orderStatus: status,
      // Render the same provider the merchant configured. The public page is
      // unauthenticated, so it can't read the merchant's hydrated localStorage
      // store — it carries the provider in its payload and passes it explicitly.
      provider: resolveMapProvider(merchant.map_provider),
      warehouseLocation: {
        lat: pickupLat,
        lng: pickupLng,
        name: merchant.name ?? 'Pickup',
        address: null,
        // Company logo on the pickup pin — same imagery as the merchant /
        // customer / driver maps. `/storage/...` paths absolutized for the
        // unauthenticated page.
        avatar: absolutePodUrl(merchant.logo_url),
      },
      customerLocation: {
        lat: dropLat,
        lng: dropLng,
        name: order.customer.name,
        address: order.customer.address ?? null,
        // Customer photo on the dropoff pin (initials fallback when null).
        avatar: absolutePodUrl(order.customer.avatar_url),
      },
      // Multi-stop orders render one numbered pin per stop — first stop
      // carries the customer photo, matching every authenticated surface.
      stops: stops.length > 1
        ? stops.map((s, idx) => ({
            ...s,
            name: s.name ?? (idx === 0 ? order.customer.name : undefined),
            avatar: idx === 0 ? absolutePodUrl(order.customer.avatar_url) : null,
          }))
        : undefined,
      driverLocation: driver && isUsableCoordinate(driver.current_latitude, driver.current_longitude)
        ? {
            lat: driver.current_latitude,
            lng: driver.current_longitude,
            name: driver.name,
            // Customer viewer role renders the driver pin with the photo —
            // the payload has always carried avatar_url; now it's passed.
            avatar: absolutePodUrl(driver.avatar_url),
            vehicleType: vehicleFamily(driver.vehicle_type),
            heading: driver.current_heading,
            // Ring color reflects GPS freshness. We deliberately DON'T set
            // isLive:false for a stale ping — the public payload sends the
            // driver's real last position, not a home-location fallback, so
            // the "showing home location" tooltip that isLive:false triggers
            // would be wrong. Staleness is already surfaced by the ring +
            // the "Last seen" text outside the map.
            driverStatus: driverIsFresh ? 'online' : 'offline',
          }
        : null,
      title: 'Live tracking',
      viewerRole: 'customer',
      // Public tracking can't toggle fullscreen — the screen is the page.
      disableFullscreen: true,
      // GPS "use my location" button — lets the recipient drop a
      // you-are-here dot to see where they are relative to the driver.
      myLocation: true,
      // Hide the Map layers dropdown — in this narrow sidebar map it
      // collides with the Route summary card's "free-flow" time on the
      // right edge. Customers don't need to toggle layers anyway.
      hideLayerToggle: true,
      // Match every other tracking surface — traffic overlay + the
      // merchant's coverage polygons appear here too.
      showTraffic: true,
      polygons: mapPolygons,
      customerName: order.customer.name,
      deliveredAt: order.delivered_at
        ? formatInMerchantTz(
            order.delivered_at,
            { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' },
            merchant.timezone ?? undefined,
          )
        : undefined,
      proofOfDeliveryUrl: podPhotoAbsoluteUrl,
      onViewPod: podPhotoAbsoluteUrl
        ? () => window.open(podPhotoAbsoluteUrl, '_blank', 'noopener')
        : undefined,
    };
  }, [data, mapPolygons, podPhotoAbsoluteUrl]);

  if (expired) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7fb] p-6">
        <div className="max-w-sm w-full bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-8 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
            <AlertCircle className="w-7 h-7 text-slate-400" strokeWidth={1.75} />
          </div>
          <h1 className="mt-4 text-[16px] font-bold text-slate-900">This tracking link isn't valid or has expired</h1>
          <p className="mt-2 text-[12px] text-slate-500 leading-relaxed">Check that the whole link was copied, or contact the merchant if you need more details about this order.</p>
        </div>
      </div>
    );
  }

  if (isLoading && !data) {
    return <SplashLoader />;
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7fb] p-6">
        <div className="max-w-sm w-full bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] border border-rose-100 p-8 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-50 flex items-center justify-center">
            <AlertCircle className="w-7 h-7 text-rose-500" strokeWidth={1.75} />
          </div>
          <p className="mt-4 text-[14px] font-bold text-rose-900">{error ?? t('common.error')}</p>
          <button onClick={() => { void load(); }} className="mt-4 px-4 py-2 text-[12px] font-semibold text-white rounded-full hover:opacity-90 transition-opacity" style={{ backgroundColor: ROUTEIT_BLUE }}>
            {t('common.retry')}
          </button>
        </div>
      </div>
    );
  }

  // Safe to destructure here — the early returns above guaranteed `data`
  // is non-null by the time we reach the main render path. No hooks
  // follow this line; everything below is plain JSX.
  const { order, merchant, driver, refund, reviews } = data;
  // Currency + timezone ride in the public payload so every money cell and
  // timestamp renders in the merchant's configured currency / clock rather
  // than the anonymous visitor's browser locale. `formatMoney` tolerates a
  // null/undefined currency (falls back to USD); `merchantTz` is passed to
  // `formatInMerchantTz`, whose default only kicks in for `undefined`, so
  // coerce null → undefined.
  const currency = merchant.currency;
  const merchantTz = merchant.timezone ?? undefined;
  // The merchant's brand, when their plan includes this surface. The server
  // decides that and sends `applied` — an unentitled merchant's colours never
  // arrive, so there is nothing to filter here. Every accent below reads
  // `BRAND`, which is the merchant's primary colour or the Routeit blue.
  const branding = merchant.branding;
  const isBranded = branding?.applied === true;
  const BRAND = (isBranded && branding?.primary_color) || ROUTEIT_BLUE;
  // Only a white-labelled merchant who has asked for it loses the Routeit
  // marks. Everyone else keeps them, which is what the entitlement is for.
  const hideRouteitMarks = isBranded && branding?.hide_routeit_branding === true;
  const brandName = (isBranded && branding?.name) || merchant.name || 'Routeit';
  const orderTipCents = order.tip_cents ?? 0;
  // Store pickup: the customer collects at the store, so the page drops what
  // belongs to a delivery — the driver steps, the driver card, the route map
  // and the delivery address — and words every stage as a pickup. False when
  // the payload doesn't say (an older API): a delivery, exactly as before.
  const isStorePickup = isPublicStorePickup(order);
  // "Proof of collection" on a pickup — it was collected, not delivered.
  const proofHeading = proofOfHandoverLabel({ storePickup: isStorePickup });
  const steps = isStorePickup ? STORE_PICKUP_STATUS_STEPS : STATUS_STEPS;
  // Where the order is collected. The public payload names the merchant only.
  const storeName = merchant.name ?? 'the store';
  // 0 preparing · 1 ready for pickup · 2 collected · -1 failed / cancelled.
  const pickupStage = storePickupStepIndex(order.status);
  const currentStepIdx = Math.max(0, isStorePickup
    ? pickupStage
    : STATUS_STEPS.findIndex((s) => s.key === order.status));
  const canRate = order.status === 'delivered';
  // Refund requests are accepted on delivered orders only (the backend's rule
  // — no payment is confirmed before delivery), and a REJECTED row lets the
  // recipient try again — only an open-pipeline refund blocks the form.
  const refundEligible = order.status === 'delivered';
  const canRequestPublicRefund =
    refundEligible && (!refund || refund.status === 'rejected');
  const liveStatus = ['assigned', 'picked_up', 'in_transit'].includes(order.status);
  // "Live" is a claim about the driver's position, so it needs a position
  // newer than two minutes. An assigned driver who is offline has none.
  const lastSeenMs = driver?.last_location_at ? Date.parse(driver.last_location_at) : NaN;
  const hasRecentPosition = Number.isFinite(lastSeenMs) && Date.now() - lastSeenMs <= 2 * 60_000;
  // A scheduled order's slot, when the payload carries one.
  const scheduledAt = (order as { scheduled_at?: string | null }).scheduled_at ?? null;
  const hasLeft = !!(order.picked_up_at || order.in_transit_at);
  // Contacting the driver (Call/Message) is authenticated-only — the backend
  // rejects guest sends and the driver phone is never surfaced publicly. Show
  // the actions only to a signed-in viewer (customer, driver, or merchant);
  // anonymous link visitors don't see them at all.
  const isAuthenticated = !!getAuthSession()?.token;

  const stepTimestamp = (key: StepKey): string | null => {
    switch (key) {
      case 'pending': return order.created_at;
      case 'picked_up': return order.picked_up_at;
      case 'in_transit': return order.in_transit_at;
      case 'delivered': return order.delivered_at;
      case 'assigned': return order.assigned_at;
      default: return null;
    }
  };

  // Status pill + banner copy — keyed off the canonical status enum. The pill
  // `label` comes from the shared vocabulary so it matches every other surface;
  // only the colours and the friendly banner copy are public-page-specific.
  const statusMeta: Record<string, { pillClass: string; label: string; bannerClass: string; bannerTitle: string; bannerSubtitle: string }> = {
    pending: {
      pillClass: 'bg-slate-100 text-slate-700',
      label: ORDER_STATUS_LABELS.pending,
      bannerClass: 'bg-blue-50 text-blue-900',
      bannerTitle: "We've received your order",
      bannerSubtitle: scheduledAt
        ? `Scheduled for ${formatOrderStamp(scheduledAt, merchantTz)}. ${brandName} will prepare it for delivery.`
        : `${brandName} is preparing your order for delivery.`,
    },
    assigned: {
      pillClass: 'bg-blue-100 text-blue-800',
      label: ORDER_STATUS_LABELS.assigned,
      bannerClass: 'bg-blue-50 text-blue-900',
      // Only say the driver is moving once there is a recent position to
      // back it up; before that, all we know is that someone has the job.
      bannerTitle: hasRecentPosition ? 'Your driver is on the move' : 'A driver has been assigned',
      bannerSubtitle: hasRecentPosition
        ? 'They will collect the package shortly.'
        : "We'll show their live position here once they set off.",
    },
    picked_up: {
      pillClass: 'bg-indigo-100 text-indigo-800',
      label: ORDER_STATUS_LABELS.picked_up,
      bannerClass: 'bg-indigo-50 text-indigo-900',
      bannerTitle: 'Your order is on the way',
      bannerSubtitle: 'The driver picked up your package.',
    },
    in_transit: {
      pillClass: 'bg-emerald-100 text-emerald-800',
      label: ORDER_STATUS_LABELS.in_transit,
      bannerClass: 'bg-emerald-50 text-emerald-900',
      bannerTitle: 'Your driver is heading to you',
      bannerSubtitle: 'Stay nearby - delivery is in progress.',
    },
    delivered: {
      pillClass: 'bg-emerald-600 text-white',
      label: ORDER_STATUS_LABELS.delivered,
      bannerClass: 'bg-emerald-50 text-emerald-900',
      bannerTitle: 'Your package has been delivered!',
      bannerSubtitle: order.delivered_at ? `It arrived at ${formatInMerchantTz(order.delivered_at, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }, merchantTz)}.` : `Thanks for using ${brandName}.`,
    },
    failed: {
      pillClass: 'bg-rose-100 text-rose-800',
      label: ORDER_STATUS_LABELS.failed,
      bannerClass: 'bg-rose-50 text-rose-900',
      bannerTitle: "Delivery couldn't be completed",
      bannerSubtitle: 'Contact the merchant for next steps.',
    },
    cancelled: {
      pillClass: 'bg-slate-200 text-slate-700',
      label: ORDER_STATUS_LABELS.cancelled,
      bannerClass: 'bg-slate-100 text-slate-700',
      bannerTitle: 'This order was cancelled',
      bannerSubtitle: 'No further updates will arrive.',
    },
  };
  const deliveryMeta = statusMeta[order.status] ?? statusMeta.pending;

  // Store-pickup wording for the same slots. The stage word is the shared
  // pickup label (Preparing / Ready for pickup / Collected), so the pill, the
  // stepper and the customer's own order page all name a stage the same way;
  // only the friendly banner copy is written here, as it is for deliveries.
  // A cancelled pickup keeps the delivery copy — it says nothing of a driver.
  const pickupLabel = orderStatusLabelFor(order.status, { storePickup: true });
  const pickupBanner: { bannerTitle: string; bannerSubtitle: string } | null = (() => {
    if (!isStorePickup) return null;
    if (pickupStage === 0) {
      return { bannerTitle: "We've received your order", bannerSubtitle: `${brandName} is preparing it for you to collect.` };
    }
    if (pickupStage === 1) {
      return { bannerTitle: 'Your order is ready to collect', bannerSubtitle: `Pick it up at ${storeName}.` };
    }
    if (pickupStage === 2) {
      return {
        bannerTitle: 'Your order has been collected',
        bannerSubtitle: order.delivered_at
          ? `It was collected at ${formatInMerchantTz(order.delivered_at, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }, merchantTz)}.`
          : `Thanks for using ${brandName}.`,
      };
    }
    if (order.status === 'failed') {
      return { bannerTitle: "This order couldn't be completed", bannerSubtitle: deliveryMeta.bannerSubtitle };
    }
    return null;
  })();
  const meta = isStorePickup
    ? { ...deliveryMeta, label: pickupLabel, ...(pickupBanner ?? {}) }
    : deliveryMeta;

  const copyOrderNumber = async () => {
    try {
      await navigator.clipboard.writeText(order.order_number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { /* ignore */ }
  };

  // Most addresses end with "city, state zip" or "city, country". Show
  // the last 1-2 comma-separated segments in the hero's From / To row so
  // the visual stays tight while still being meaningful.
  // The same address the Shipment details card shows, shortened to its first
  // two parts — "street, city". (The last two parts used to be shown, which
  // for a US address is "state, postcode": no street and no city.)
  const compactAddress = (full: string | null | undefined): string => {
    if (!full) return '-';
    const parts = full.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return '-';
    return parts.slice(0, 2).join(', ');
  };

  // The hero's headline timestamp is the latest event matching the
  // current status — delivered uses delivered_at, in_transit uses
  // in_transit_at, etc. Fall back to created_at when nothing more
  // recent has fired yet.
  const heroTimestamp =
    order.status === 'delivered' ? order.delivered_at :
    order.status === 'in_transit' ? order.in_transit_at :
    order.status === 'picked_up' ? order.picked_up_at :
    order.created_at;

  // Status-specific sub-line that sits under the hero status label.
  const heroSubtitle: Record<string, string> = {
    pending: 'Order received',
    assigned: 'Driver assigned',
    picked_up: 'Picked up from merchant',
    in_transit: 'On the way to you',
    delivered: 'Delivered to your address',
    failed: 'Delivery failed',
    cancelled: 'Order cancelled',
  };
  // Store pickup: once the order is ready, the stage word plus where it is —
  // "Ready for pickup at <store>", "Collected at <store>" — never a driver's
  // progress or "your address".
  const pickupHeroSubtitle =
    pickupStage > 0 ? `${pickupLabel} at ${storeName}` :
    order.status === 'failed' ? "Order couldn't be completed" :
    order.status === 'cancelled' ? heroSubtitle.cancelled :
    heroSubtitle.pending;
  const heroSubline = isStorePickup
    ? pickupHeroSubtitle
    : heroSubtitle[order.status] ?? heroSubtitle.pending;
  // Instructions shown on the pickup card, minus the internal store-pickup
  // marker should a payload ever carry it in this field.
  const pickupInstructions = stripStorePickupMarker(order.delivery_instructions);

  // Icon shown inside the hero status circle. Color tokens match the
  // status pill so the two read together visually. A pickup order's status is
  // read as the stage it stands for, so a stray driver-stage token can never
  // put a driver or a truck in the circle.
  const heroIconStatus = isStorePickup && pickupStage >= 0 ? steps[pickupStage].key : order.status;
  const heroIconConfig: { Icon: React.FC<React.SVGProps<SVGSVGElement>>; bg: string; fg: string } = (() => {
    switch (heroIconStatus) {
      case 'delivered': return { Icon: CheckCircle2, bg: '#ecfdf5', fg: '#059669' };
      case 'in_transit': return { Icon: Truck, bg: '#eff6ff', fg: BRAND };
      case 'picked_up': return { Icon: PackageCheck, bg: '#eef2ff', fg: '#4f46e5' };
      case 'assigned': return { Icon: UserRound, bg: '#eff6ff', fg: BRAND };
      case 'failed':
      case 'cancelled': return { Icon: AlertCircle, bg: '#fff1f2', fg: '#e11d48' };
      case 'pending':
      default: return { Icon: ClipboardCheck, bg: '#f1f5f9', fg: '#475569' };
    }
  })();

  // Once delivered, completed connectors / nodes turn emerald to mirror
  // the mockup. Otherwise they stay in the brand colour — the merchant's own
  // when their plan white-labels this page, the Routeit blue when it does not.
  const completedColor = order.status === 'delivered' ? '#10b981' : BRAND;

  // Build the activity timeline rows — newest first. Use the real
  // lifecycle timestamps the API exposes, attach human-friendly
  // descriptions and locations where they make sense.
  const isTerminalStatus = order.status === 'delivered' || order.status === 'failed' || order.status === 'cancelled';
  const historyRows = steps
    .map((step, stepIdx) => {
      const ts = stepTimestamp(step.key);
      if (!ts) return null;
      // Clamp against the authoritative status: for an in-progress order never
      // surface a stage AHEAD of its current status even if a stray timestamp
      // is present (guards against stamp/status drift showing e.g. "Picked up"
      // on a still-pending order). Terminal orders keep every reached stamp.
      if (!isTerminalStatus && stepIdx > currentStepIdx) return null;
      let description = '';
      let location: string | null = null;
      switch (step.key) {
        case 'pending':
          description = 'Order placed and confirmed';
          location = merchant.name ?? null;
          break;
        case 'picked_up':
          // On a pickup this stamp is when the order became ready, and the
          // step's own label says so ("Ready for pickup").
          description = isStorePickup
            ? `${step.label} at ${storeName}`
            : `Picked up from ${merchant.name ?? 'the merchant'}`;
          break;
        case 'in_transit':
          description = 'On the way to you';
          break;
        case 'delivered':
          if (isStorePickup) {
            // Collected at the store — there is no customer address to show.
            description = `${step.label} at ${storeName}`;
          } else {
            description = 'Delivered to your address';
            location = order.customer.address ?? null;
          }
          break;
        case 'assigned':
          description = 'Driver assigned';
          break;
      }
      return { step, ts, description, location };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .reverse();

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#f5f7fb] text-slate-900" style={{ fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }}>

        <main className="mx-auto w-full flex-1 px-4 sm:px-8 lg:px-10 xl:px-12 py-6">
          {/* The person following a delivery may not read English: the site
              language menu, top right. */}
          <div className="mb-3 flex justify-end">
            <SiteLanguageMenu />
          </div>
          {/* PAGE TITLE — order number as the page heading ──────────── */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="mb-5"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <h1 translate="no" className="notranslate text-[26px] sm:text-[30px] font-bold text-slate-900 leading-tight tracking-tight">{order.order_number}</h1>
              <button
                onClick={() => { void copyOrderNumber(); }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                title="Copy tracking number"
              >
                <Copy className="w-4 h-4" />
              </button>
              {copied && <span className="text-[12px] font-semibold text-emerald-600">Copied</span>}
            </div>
            <p className="text-[13px] text-slate-500 mt-1">
              {merchant.name ?? '-'} <span className="text-slate-300">·</span> <span className="capitalize">{order.delivery_type.replace(/_/g, ' ')}</span>
            </p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.3fr_1fr] gap-5 lg:gap-6">
            {/* LEFT SIDEBAR — shipment metadata ───────────────────────── */}
            <aside className="order-2 lg:order-none space-y-5 min-w-0">
              {/* SHIPMENT DETAILS */}
              <motion.section
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.05, ease: 'easeOut' }}
                className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-6"
              >
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-[14px] font-bold text-slate-900">Shipment details</h3>
                  <button
                    onClick={() => { void copyOrderNumber(); }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                    title="Copy tracking number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <dl className="space-y-3.5 text-[13px]">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-500 shrink-0">Tracking number</dt>
                    <dd translate="no" className="notranslate font-mono font-semibold text-slate-900 text-right truncate min-w-0">{order.order_number}</dd>
                  </div>
                  {/* Nobody carries a store pickup — the customer collects it —
                      so it names no carrier, and its service is the pickup
                      itself rather than a delivery speed. */}
                  {!isStorePickup && (
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Carrier</dt>
                      <dd className="font-semibold text-slate-900 text-right truncate min-w-0">{brandName}</dd>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-500 shrink-0">Service</dt>
                    {isStorePickup ? (
                      <dd className="font-semibold text-slate-900 text-right truncate min-w-0">Store pickup</dd>
                    ) : (
                      <dd className="font-semibold text-slate-900 text-right capitalize truncate min-w-0">{order.delivery_type.replace(/_/g, ' ')}</dd>
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-500 shrink-0">From</dt>
                    <dd className="font-semibold text-slate-900 text-right max-w-[60%] truncate">{merchant.name ?? '-'}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-500 shrink-0">To</dt>
                    <dd className="text-right max-w-[60%] min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{order.customer.name}</div>
                      {order.customer.address && (
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{order.customer.address}</div>
                      )}
                    </dd>
                  </div>
                  {/* A scheduled order shows its slot; "Shipped on" only once
                      the order has actually left; otherwise the day it was
                      ordered. A pickup never ships. */}
                  {scheduledAt && !hasLeft && order.status !== 'delivered' ? (
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Scheduled for</dt>
                      <dd className="font-semibold text-slate-900 text-right">{formatOrderStamp(scheduledAt, merchantTz)}</dd>
                    </div>
                  ) : (isStorePickup || !hasLeft) ? (
                    order.created_at && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-slate-500 shrink-0">Ordered on</dt>
                        <dd className="font-semibold text-slate-900 text-right">{formatInMerchantTz(order.created_at, { month: 'short', day: 'numeric', year: 'numeric' }, merchantTz)}</dd>
                      </div>
                    )
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Shipped on</dt>
                      <dd className="font-semibold text-slate-900 text-right">{formatInMerchantTz((order.picked_up_at ?? order.in_transit_at) as string, { month: 'short', day: 'numeric', year: 'numeric' }, merchantTz)}</dd>
                    </div>
                  )}
                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Total</dt>
                    <dd className="font-bold font-mono text-slate-900">{formatMoney(order.total + orderTipCents / 100, currency)}</dd>
                  </div>
                </dl>
              </motion.section>
            </aside>

            {/* MAIN COLUMN ───────────────────────────────────────────── */}
            <div className="order-1 lg:order-none space-y-5 min-w-0">
          {/* HERO STATUS ──────────────────────────────────────────────── */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] overflow-hidden"
          >
            <div className="px-5 sm:px-7 pt-6 pb-5">
              <div className="flex items-start justify-between gap-6 flex-wrap">
                {/* Zone 1 — status icon + label + timestamp */}
                <div className="flex items-start gap-4 min-w-0">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: heroIconConfig.bg, color: heroIconConfig.fg }}
                  >
                    <heroIconConfig.Icon className="w-6 h-6" strokeWidth={2.25} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[16px] font-bold text-slate-900 leading-tight">{meta.label}</p>
                    {heroTimestamp && (
                      <p className="text-[12px] text-slate-500 mt-0.5">
                        {formatInMerchantTz(heroTimestamp, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }, merchantTz)}
                      </p>
                    )}
                    <p className="text-[12px] text-slate-400 mt-0.5">{heroSubline}</p>
                  </div>
                </div>

                {/* Zone 2 — From → To. A store pickup goes nowhere, so it
                    names the one place that matters: where to collect. */}
                {isStorePickup ? (
                  <div className="text-left shrink-0">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Collect at</p>
                    <p className="text-[14px] font-bold text-slate-900 mt-0.5 max-w-[220px] break-words line-clamp-2">{storeName}</p>
                  </div>
                ) : (
                <div className="flex items-center gap-5 shrink-0">
                  <div className="text-left">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">From</p>
                    <p className="text-[14px] font-bold text-slate-900 mt-0.5 max-w-[160px] truncate">{merchant.name ?? '-'}</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-slate-300 shrink-0" />
                  <div className="text-left">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">To</p>
                    <p className="text-[14px] font-bold text-slate-900 mt-0.5 max-w-[200px] break-words line-clamp-2" data-no-sentence-case="true">{compactAddress(order.customer.address)}</p>
                  </div>
                </div>
                )}
              </div>
            </div>

            {/* Horizontal progress tracker — flat, mockup-style */}
            <div className="px-3 sm:px-7 py-5 border-t border-slate-100">
              {/* Five steps fit a 390 px screen: no minimum width, smaller
                  two-line labels on mobile. */}
              <ol className="flex items-start justify-between gap-1 sm:gap-2 relative">
                {steps.map((step, idx) => {
                  const done = idx <= currentStepIdx;
                  const active = idx === currentStepIdx;
                  const ts = stepTimestamp(step.key);
                  const Icon = step.Icon;
                  return (
                    <li key={step.key} className="flex-1 flex flex-col items-center relative min-w-0">
                      {/* Connector to the next node */}
                      {idx < steps.length - 1 && (
                        <div className="absolute top-[18px] left-[calc(50%+22px)] right-[calc(-50%+22px)] h-0.5 bg-slate-200 rounded-full overflow-hidden">
                          {idx < currentStepIdx && (
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: '100%' }}
                              transition={{ duration: 0.5, ease: 'easeOut', delay: 0.1 * idx }}
                              className="h-full"
                              style={{ backgroundColor: completedColor }}
                            />
                          )}
                        </div>
                      )}
                      <div
                        className={`relative w-9 h-9 rounded-full flex items-center justify-center border-2 transition-shadow ${
                          done ? 'border-transparent text-white' : 'border-slate-200 bg-white text-slate-300'
                        }`}
                        style={done
                          ? { backgroundColor: completedColor, boxShadow: active ? `0 0 0 4px ${completedColor}1F` : 'none' }
                          : undefined}
                      >
                        <Icon className="w-4 h-4" strokeWidth={2.25} />
                      </div>
                      <p
                        className={`mt-2 text-[10px] leading-tight sm:text-[12px] font-semibold text-center break-words ${
                          active ? '' : done ? 'text-slate-900' : 'text-slate-400'
                        }`}
                        style={active ? { color: completedColor } : undefined}
                      >
                        {step.label}
                      </p>
                      {ts && (
                        <p className="text-[10px] text-slate-400 mt-0.5 text-center">
                          {formatInMerchantTz(ts, { month: 'short', day: 'numeric' }, merchantTz)}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Neutral info banner — matches the mockup's grey notice */}
            <div className="mx-5 sm:mx-7 mb-6 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-start gap-3">
              <Info className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" strokeWidth={2} />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-slate-900 leading-snug">{meta.bannerTitle}</p>
                <p className="text-[12px] mt-0.5 leading-snug text-slate-600">{meta.bannerSubtitle}</p>
              </div>
            </div>
          </motion.section>

          {/* TRACKING TIMELINE — date on left, open dots, expandable ──── */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.18, ease: 'easeOut' }}
            className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[15px] font-bold text-slate-900">Tracking timeline</h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                <Clock className="w-3 h-3" />
                Merchant time
              </span>
            </div>

            {historyRows.length === 0 ? (
              <p className="text-[12px] text-slate-500">No updates yet. Check back soon.</p>
            ) : (
              <>
                <ol className="relative">
                  {(historyExpanded ? historyRows : historyRows.slice(0, 3)).map((row, idx, arr) => {
                    const isLatest = idx === 0;
                    const isLast = idx === arr.length - 1;
                    return (
                      <motion.li
                        key={row.step.key}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: 0.03 * idx, ease: 'easeOut' }}
                        className={`relative grid grid-cols-[110px_24px_1fr] gap-3 ${isLast ? 'pb-0' : 'pb-5'}`}
                      >
                        {/* Date / time stack on the left */}
                        <div className="text-left pt-0.5">
                          <p className="text-[12px] font-semibold text-slate-900">
                            {formatInMerchantTz(row.ts, { month: 'short', day: 'numeric', year: 'numeric' }, merchantTz)}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatInMerchantTz(row.ts, { hour: '2-digit', minute: '2-digit' }, merchantTz)}
                          </p>
                        </div>

                        {/* Dot + connector */}
                        <div className="relative flex justify-center">
                          {!isLast && (
                            <div className="absolute left-1/2 -translate-x-1/2 top-3 bottom-[-1.25rem] w-px bg-slate-200" />
                          )}
                          <div
                            className={`relative mt-1 w-3 h-3 rounded-full border-2 ${isLatest ? 'border-transparent' : 'bg-white'}`}
                            style={isLatest
                              ? { backgroundColor: completedColor, boxShadow: `0 0 0 4px ${completedColor}1A` }
                              : { borderColor: '#cbd5e1' }}
                          />
                        </div>

                        {/* Description + location + status badge */}
                        <div className="min-w-0">
                          <div className="flex items-start gap-2 flex-wrap">
                            <p className="text-[13px] font-semibold text-slate-900">{row.description}</p>
                            {isLatest && (
                              <span
                                className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: `${completedColor}18`, color: completedColor }}
                              >
                                {meta.label}
                              </span>
                            )}
                          </div>
                          {row.location && (
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">{row.location}</p>
                          )}
                        </div>
                      </motion.li>
                    );
                  })}
                </ol>

                {historyRows.length > 3 && (
                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-center">
                    <button
                      onClick={() => setHistoryExpanded((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-600 hover:text-slate-900 transition-colors"
                    >
                      {historyExpanded ? 'Show fewer updates' : 'Show more updates'}
                      <motion.span animate={{ rotate: historyExpanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </motion.span>
                    </button>
                  </div>
                )}
              </>
            )}
          </motion.section>

          {/* POD PHOTO ────────────────────────────────────────────────── */}
          {podPhotoAbsoluteUrl && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.22, ease: 'easeOut' }}
              className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-6"
            >
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${BRAND}14`, color: BRAND }}>
                  <PackageCheck className="w-4 h-4" strokeWidth={2.25} />
                </div>
                <h2 className="text-[14px] font-bold text-slate-900">{proofHeading}</h2>
              </div>
              <img src={podPhotoAbsoluteUrl} alt={proofHeading} className="rounded-xl w-full max-h-96 object-contain bg-slate-50 border border-slate-100" />
              {order.pod_completed_at && (
                <p className="mt-3 text-[11px] text-slate-500">
                  Captured {formatInMerchantTz(order.pod_completed_at, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }, merchantTz)}
                </p>
              )}
            </motion.section>
          )}

          {/* ORDER SUMMARY — items and charges from the moment the order
              exists; the itemised receipt below replaces it once delivered. */}
          {!receipt && (
            <OrderSummaryCard
              items={order.items ?? []}
              total={order.total}
              tipCents={orderTipCents}
              currency={currency}
              hasDriver={!!driver}
              brand={BRAND}
            />
          )}

          {/* RECEIPT ──────────────────────────────────────────────────── */}
          {receipt && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.26, ease: 'easeOut' }}
              className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${BRAND}14`, color: BRAND }}>
                    <Package className="w-4 h-4" strokeWidth={2.25} />
                  </div>
                  <h2 className="text-[14px] font-bold text-slate-900">Receipt</h2>
                </div>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold hover:underline"
                  style={{ color: BRAND }}
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
              </div>
              <div className="text-[13px] space-y-2 text-slate-700">
                {receipt.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{item.quantity}× <span data-no-sentence-case="true">{item.name}</span></span>
                    <span className="font-mono text-slate-900">{formatMoney(item.price * item.quantity, receipt.currency)}</span>
                  </div>
                ))}
                <div className="border-t border-slate-100 pt-3 mt-3 flex justify-between font-semibold">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatMoney(receipt.subtotal, receipt.currency)}</span>
                </div>
                {typeof receipt.delivery_fee === 'number' && receipt.delivery_fee > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery fee</span>
                    <span className="font-mono">{formatMoney(receipt.delivery_fee, receipt.currency)}</span>
                  </div>
                )}
                {receipt.delivery_fee_breakdown && receipt.delivery_fee_breakdown.length > 1 && (
                  <ul className="ml-3 space-y-0.5">
                    {receipt.delivery_fee_breakdown.map((line, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span className="truncate">{line.label}</span>
                        <span className="shrink-0 font-mono">{formatMoney(line.amount, receipt.currency)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {(receipt.discount_amount ?? 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span className="truncate">Coupon{receipt.discount_code ? <span data-no-sentence-case="true"> {receipt.discount_code}</span> : null}</span>
                    <span className="shrink-0 font-mono">−{formatMoney(receipt.discount_amount ?? 0, receipt.currency)}</span>
                  </div>
                )}
                {/* Driver tip — a customer→driver transfer folded back into the
                    tip-INCLUSIVE Total below, mirroring the authenticated
                    OrderSummaryCard so the public receipt foots the same.
                    Plain "Tip" when the order has no driver to name, as on
                    the in-app receipt. */}
                {(receipt.tip_cents ?? 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{driver ? 'Driver tip' : 'Tip'}</span>
                    <span className="shrink-0 font-mono">{formatMoney((receipt.tip_cents ?? 0) / 100, receipt.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[15px] font-bold text-slate-900 pt-2 border-t border-slate-100">
                  <span>Total</span>
                  <span className="font-mono">{formatMoney(receipt.total + (receipt.tip_cents ?? 0) / 100, receipt.currency)}</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-2">
                  Payment method: {receipt.payment_method} · {receipt.delivered_at ? formatInMerchantTz(receipt.delivered_at, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }, merchantTz) : '-'}
                </p>
              </div>
            </motion.section>
          )}

          {/* RATINGS ──────────────────────────────────────────────────── */}
          {canRate && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.3, ease: 'easeOut' }}
              className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-6"
            >
              <div className="flex items-center gap-2.5 mb-5">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-500 bg-amber-50">
                  <Star className="w-4 h-4 fill-current" strokeWidth={1.5} />
                </div>
                <h2 className="text-[14px] font-bold text-slate-900">Your feedback</h2>
              </div>
              {ratingError && <p className="text-[11px] text-rose-600 mb-3">{ratingError}</p>}

              {/* Driver rating — never on a store pickup: nobody delivered it,
                  so there is no driver to rate even if the payload names one. */}
              {driver && !isStorePickup && (
                <div className="mb-5">
                  <p className="text-[13px] font-semibold text-slate-900 mb-2">Rate {driver.name}</p>
                  {reviews.driver_submitted ? (
                    <div>
                      <StarRow rating={reviews.driver_rating ?? 0} />
                      <p className="text-[11px] text-slate-500 mt-1">Thanks for your feedback!</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <StarRow rating={driverRating} interactive onChange={setDriverRating} />
                      <textarea
                        value={driverComment}
                        onChange={(e) => setDriverComment(e.target.value)}
                        placeholder="Optional comment"
                        rows={2}
                        className="w-full px-3.5 py-2.5 text-[13px] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-colors"
                      />
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => { void submitDriver(); }}
                        disabled={driverRating === 0}
                        className="px-4 py-2 text-[12px] font-semibold rounded-full text-white disabled:opacity-50 transition-opacity"
                        style={{ backgroundColor: BRAND }}
                      >
                        Submit driver rating
                      </motion.button>
                    </div>
                  )}
                </div>
              )}

              {/* Merchant rating */}
              <div>
                <p className="text-[13px] font-semibold text-slate-900 mb-2">Rate {merchant.name ?? 'the merchant'}</p>
                {reviews.merchant_submitted ? (
                  <div>
                    <StarRow rating={reviews.merchant_rating ?? 0} />
                    <p className="text-[11px] text-slate-500 mt-1">Thanks for your feedback!</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <StarRow rating={merchantRating} interactive onChange={setMerchantRating} />
                    <textarea
                      value={merchantComment}
                      onChange={(e) => setMerchantComment(e.target.value)}
                      placeholder="Optional comment"
                      rows={2}
                      className="w-full px-3.5 py-2.5 text-[13px] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-colors"
                    />
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => { void submitMerchant(); }}
                      disabled={merchantRating === 0}
                      className="px-4 py-2 text-[12px] font-semibold rounded-full text-white disabled:opacity-50 transition-opacity"
                      style={{ backgroundColor: BRAND }}
                    >
                      Submit merchant rating
                    </motion.button>
                  </div>
                )}
              </div>
            </motion.section>
          )}

          {/* REFUND ───────────────────────────────────────────────────── */}
          {refund ? (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.32, ease: 'easeOut' }}
              className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-6"
            >
              <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Refund request</p>
              <p className="text-[15px] font-bold text-slate-900 mt-1 first-letter:uppercase">{refund.status.replace(/_/g, ' ')}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Requested {refund.created_at ? formatInMerchantTz(refund.created_at, { month: 'short', day: 'numeric', year: 'numeric' }, merchantTz) : ''}</p>
              <p className="text-[13px] text-slate-700 mt-3">{refundReasonLabel(refund.reason)}</p>
              {refund.resolution_notes && (
                <p className="text-[12px] text-slate-500 mt-2">Merchant note: {refund.resolution_notes}</p>
              )}
            </motion.section>
          ) : null}
          {canRequestPublicRefund ? (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.32, ease: 'easeOut' }}
              className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-6"
            >
              <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold mb-3">Request a refund</p>
              {refundError && <p className="text-[11px] text-rose-600 mb-2">{refundError}</p>}
              <p className="text-[12px] text-slate-600 mb-3">
                Amount requested: whatever is still refundable on this order, up to {formatMoney(receipt?.total ?? order.total, currency)}. The merchant reviews your request before anything is refunded.
              </p>
              <label htmlFor="refund-reason" className="block text-[12px] font-semibold text-slate-700 mb-1">
                Reason<RequiredMark />
              </label>
              <input
                id="refund-reason"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="For example, an item was missing"
                required
                className="w-full px-3.5 py-2.5 text-[13px] border border-slate-200 rounded-xl mb-3 focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-colors"
              />
              {refundReason.trim().length > 0 && refundReason.trim().length < 4 && (
                <p className="-mt-2 mb-2 text-[11px] text-rose-600">Enter at least 4 characters.</p>
              )}
              <label htmlFor="refund-notes" className="block text-[12px] font-semibold text-slate-700 mb-1">
                Additional details
              </label>
              <textarea
                id="refund-notes"
                value={refundNotes}
                onChange={(e) => setRefundNotes(e.target.value)}
                placeholder="Anything else the merchant should know"
                rows={2}
                className="w-full px-3.5 py-2.5 text-[13px] border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2548AB]/20 focus:border-[#2548AB] transition-colors"
              />
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => { void submitRefund(); }}
                disabled={refundReason.trim().length < 4}
                className="mt-3 px-4 py-2 text-[12px] font-semibold rounded-full bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 transition-colors"
              >
                Submit refund request
              </motion.button>
            </motion.section>
          ) : null}

            </div>
            {/* end of main column */}

            {/* RIGHT SIDEBAR — live tracking + privacy ────────────────── */}
            <aside className="order-3 lg:order-none space-y-5 min-w-0 lg:sticky lg:top-6 lg:self-start">
              {/* STORE PICKUP — stands where live tracking does on a delivery.
                  Nobody is on the way, so there is no driver card and no map:
                  just where the order waits. Gone once it is collected (or
                  cancelled / failed), when nothing is waiting any more. */}
              {isStorePickup && !isTerminalOrderStatus(order.status) && (
                <motion.section
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.08, ease: 'easeOut' }}
                  className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-5"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${BRAND}14`, color: BRAND }}>
                      <Store className="w-4 h-4" strokeWidth={2.25} />
                    </div>
                    <h2 className="text-[14px] font-bold text-slate-900">Store pickup</h2>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center border border-slate-200 shrink-0">
                      <MapPin className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-slate-700">{`Collect at ${storeName}`}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">No driver is involved — your order waits at the store until you pick it up.</p>
                    </div>
                  </div>
                  {pickupInstructions && (
                    <div className="mt-3 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-[11px] text-slate-700">
                      <span className="font-semibold text-slate-900">Instructions: </span>
                      {pickupInstructions}
                    </div>
                  )}
                </motion.section>
              )}

              {/* LIVE TRACKING — hidden for delivered orders without a driver,
                  and for store pickups (the card above stands in for it). */}
              {!isStorePickup && (order.status !== 'delivered' || driver) && (
                <motion.section
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.08, ease: 'easeOut' }}
                  className="bg-white rounded-[20px] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.12)] p-5"
                >
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${BRAND}14`, color: BRAND }}>
                      <Truck className="w-4 h-4" strokeWidth={2.25} />
                    </div>
                    <h2 className="text-[14px] font-bold text-slate-900">Live tracking</h2>
                    {liveStatus && hasRecentPosition && (
                      <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full">
                        <motion.span
                          className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                          animate={{ opacity: [1, 0.3, 1] }}
                          transition={{ repeat: Infinity, duration: 1.5 }}
                        />
                        Live
                      </span>
                    )}
                  </div>

                  {driver ? (
                    <div className="mb-4">
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-[13px] shrink-0 overflow-hidden relative" style={{ background: `linear-gradient(135deg, ${BRAND} 0%, #3b5bc7 100%)` }}>
                          {initials(driver.name)}
                          {driver.avatar_url && (
                            <img
                              src={absolutePodUrl(driver.avatar_url) ?? ''}
                              alt={driver.name}
                              className="absolute inset-0 w-full h-full object-cover"
                              onError={(e) => { (e.currentTarget as HTMLImageElement).hidden = true; }}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-bold text-slate-900 truncate">{driver.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {driver.vehicle_type ?? 'Vehicle'} · {driver.vehicle_plate ?? '-'}
                          </p>
                          <div className="flex items-center gap-1 mt-0.5">
                            <DriverRating rating={driver.rating} />
                          </div>
                        </div>
                      </div>
                      {token && isAuthenticated && (
                        <div className="mt-3 flex items-center justify-end">
                          <CallAndChatActions
                            orderId={order.id}
                            role="customer"
                            phoneNumber={null /* driver phone is intentionally not surfaced publicly — chat is the primary channel */}
                            counterpartName={driver.name}
                            orderNumber={order.order_number?.startsWith('#') ? order.order_number : `#${order.order_number}`}
                            trackingToken={token}
                            calleeRole="driver"
                            mobileOverlay
                          />
                        </div>
                      )}
                      {driver.last_location_at && !hasRecentPosition && (
                        <p className="text-[10px] text-slate-400 mt-2">
                          Last seen {Date.now() - lastSeenMs > 24 * 60 * 60_000
                            ? formatOrderStamp(driver.last_location_at, merchantTz)
                            : formatInMerchantTz(driver.last_location_at, { hour: '2-digit', minute: '2-digit' }, merchantTz)}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mb-4 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center border border-slate-200 shrink-0">
                        <UserRound className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-slate-700">Driver will be assigned soon</p>
                        <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">We'll update this page the moment your driver is on the way.</p>
                      </div>
                    </div>
                  )}

                  {/* Map toggle — collapsed by default, auto-opens for in-transit */}
                  {deliveryMapProps && (
                    <div>
                      <button
                        onClick={() => setMapExpanded((v) => !v)}
                        className="w-full inline-flex items-center justify-between gap-2 px-3 py-2.5 text-[12px] font-semibold rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors"
                      >
                        <span className="inline-flex items-center gap-1.5 text-slate-700">
                          <MapPin className="w-3.5 h-3.5" style={{ color: BRAND }} />
                          {mapExpanded ? 'Hide live map' : 'Show live map'}
                        </span>
                        <motion.span animate={{ rotate: mapExpanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        </motion.span>
                      </button>

                      {mapExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          transition={{ duration: 0.25, ease: 'easeOut' }}
                          className="mt-3 overflow-hidden"
                        >
                          {/* Same Track-modal-style header strip the merchant
                              sees in Orders → Track, so the public tracking
                              link lands on a map that reads "Tracking · #order
                              · name · status" identically to the merchant
                              dispatcher's view. DeliveryMap's blue header is
                              suppressed so the two don't stack. */}
                          <div className="rounded-xl overflow-hidden border border-slate-100 flex flex-col">
                            <TrackingHeader
                              orderNumber={order.order_number?.startsWith('#') ? order.order_number : `#${order.order_number}`}
                              customerName={order.customer?.name ?? null}
                              status={(order.status ?? null) as DeliveryMapStatus}
                            />
                            <div className="h-[440px]">
                              <DeliveryMap {...deliveryMapProps} hideHeader />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  )}

                  {/* Delivery instructions + OTP banners stay close to the map */}
                  {order.delivery_instructions && (
                    <div className="mt-3 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-[11px] text-slate-700">
                      <span className="font-semibold text-slate-900">Instructions: </span>
                      {order.delivery_instructions}
                    </div>
                  )}

                  {order.otp_required && order.status === 'in_transit' && (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                      This delivery needs a code. It was sent to you when your order set off, so check your email and notifications, and give it to the driver when your order arrives. If you cannot find it, ask the store.
                    </div>
                  )}
                </motion.section>
              )}

              {/* PRIVACY ASSURANCE */}
              <div className="flex items-start gap-2 px-2 text-[11px] text-slate-500 leading-relaxed">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: BRAND }} />
                <p>
                  Your data is safe with us. We never share your information with third parties.{' '}
                  <a href={data.privacy_notice_url} className="underline hover:text-slate-700 transition-colors">Privacy notice</a>.
                </p>
              </div>
            </aside>
          </div>
          {/* end of grid */}

        </main>

        {/* SLIM LEGAL FOOTER — mirrors the mockup's bottom bar ───────────── */}
        <footer className="mt-2 pt-5 pb-6 border-t border-slate-200/70 text-[12px] text-slate-500">
          <div className="mx-auto px-4 sm:px-8 lg:px-10 xl:px-12 flex items-center justify-between flex-wrap gap-3">
            <p>© {new Date().getFullYear()} {hideRouteitMarks ? brandName : 'Routeit'}. All rights reserved.</p>
            <div className="flex items-center gap-5">
              <a href="/privacy" className="hover:text-slate-700 transition-colors">Privacy policy</a>
              <a href="/terms" className="hover:text-slate-700 transition-colors">Terms of service</a>
              <a href={data.privacy_notice_url} className="hover:text-slate-700 transition-colors">Privacy notice</a>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
};

export default PublicTrackView;
