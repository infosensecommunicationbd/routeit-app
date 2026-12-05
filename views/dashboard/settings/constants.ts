import type { NotificationChannelMatrix, NotificationPreferences } from '../../../services/settings';

export const COMPANY_LOGO_STORAGE_KEY = 'routeit_company_logo_url';
export const COMPANY_NAME_STORAGE_KEY = 'routeit_company_name';

export const NOTIFICATION_EVENT_KEYS = [
  'order_created',
  'order_status_changed',
  'payment_received',
  'driver_assigned',
  'delivery_failed',
  'refund_issued',
  'review_received',
  'payout_processed',
] as const;

export const emptyNotificationMatrix = (): NotificationChannelMatrix => ({
  order_created: false,
  order_status_changed: false,
  payment_received: false,
  driver_assigned: false,
  delivery_failed: false,
  refund_issued: false,
  review_received: false,
  payout_processed: false,
});

export const defaultNotificationPreferences = (): NotificationPreferences => ({
  email: emptyNotificationMatrix(),
  push: emptyNotificationMatrix(),
  whatsapp: emptyNotificationMatrix(),
  telegram: emptyNotificationMatrix(),
});

export const locationTypeLabels: Record<string, string> = {
  warehouse: 'Warehouse',
  delivery_hub: 'Delivery hub',
  pickup_point: 'Pickup point',
  hub_and_pickup: 'Hub & pickup',
};

export const getDefaultOperatingHours = () => ({
  monday: { open: '09:00', close: '18:00', closed: false },
  tuesday: { open: '09:00', close: '18:00', closed: false },
  wednesday: { open: '09:00', close: '18:00', closed: false },
  thursday: { open: '09:00', close: '18:00', closed: false },
  friday: { open: '09:00', close: '18:00', closed: false },
  saturday: { open: '10:00', close: '16:00', closed: false },
  sunday: { open: '', close: '', closed: true },
});

// Canonical Mon→Sun render order for a location's operating hours. Stored
// `operating_hours` JSON preserves whatever key order the row was written
// with, so both the read-only schedule bars and the edit rows must drive
// their iteration off this list instead of Object.entries to avoid a
// scrambled (fri, mon, sun, …) render.
/** Plain-words setup help shown above an integration's fields. */
export const integrationHelpBySlug: Record<string, string[]> = {
  stripe: [
    'Customers can pay for their orders by card, and the money goes straight to your own Stripe account.',
    'In your Stripe dashboard, open Developers, then API keys, and copy both keys below. Use your live keys to take real payments; test keys only accept Stripe test cards.',
    'A card is charged when the order is placed and refunded automatically if the order is cancelled or the delivery fails.',
  ],
};

export const LOCATION_DAY_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

export const integrationFieldsBySlug: Record<string, Array<{ key: string; label: string; type: 'text' | 'password' | 'url'; placeholder?: string; hint?: string }>> = {
  stripe: [
    {
      key: 'publishable_key',
      label: 'Publishable key',
      type: 'text',
      placeholder: 'pk_live_...',
      hint: 'Starts with pk_. It lets your customers enter their card on your order page.',
    },
    {
      key: 'api_key',
      label: 'Secret key',
      type: 'password',
      placeholder: 'sk_live_...',
      hint: 'Starts with sk_. It charges and refunds cards. It is stored encrypted and never shown again.',
    },
  ],
  sendgrid: [
    { key: 'api_key', label: 'API key', type: 'password', placeholder: 'SG.xxxxx' },
    { key: 'from_email', label: 'From email address', type: 'text', placeholder: 'noreply@yourdomain.com' },
  ],
  shopify: [
    { key: 'shop_domain', label: 'Shop domain', type: 'text', placeholder: 'mystore.myshopify.com' },
    { key: 'access_token', label: 'Admin API access token', type: 'password' },
  ],
  woocommerce: [
    { key: 'site_url', label: 'Site URL', type: 'url', placeholder: 'https://yourstore.com' },
    { key: 'consumer_key', label: 'Consumer key', type: 'password', placeholder: 'ck_...' },
    { key: 'consumer_secret', label: 'Consumer secret', type: 'password', placeholder: 'cs_...' },
  ],
  zapier: [
    { key: 'webhook_url', label: 'Zap webhook URL', type: 'url', placeholder: 'https://hooks.zapier.com/...' },
  ],
  google_analytics: [
    { key: 'measurement_id', label: 'Measurement ID', type: 'text', placeholder: 'G-XXXXXXXXXX' },
    { key: 'api_secret', label: 'Measurement protocol API secret', type: 'password' },
  ],
};

/**
 * Integration visibility switch each not-yet-working card sits behind. A slug
 * that is not listed (Stripe) always shows. Only keys live here; the labels
 * for the switches belong to the API.
 */
export const INTEGRATION_SWITCH_BY_SLUG: Record<string, string> = {
  sendgrid: 'merchant_sendgrid',
  shopify: 'merchant_shopify',
  woocommerce: 'merchant_woocommerce',
  zapier: 'merchant_zapier',
  google_analytics: 'merchant_google_analytics',
};

/** Same idea for map providers; Google Maps and OpenStreetMap always show. */
export const MAP_PROVIDER_SWITCH_BY_SLUG: Record<string, string> = {
  mapbox: 'map_mapbox',
  here_maps: 'map_here',
  baidu_maps: 'map_baidu',
};

export const MAP_PROVIDERS: Array<{ slug: string; name: string; rec: string; icon: string; gradient: string }> = [
  { slug: 'google_maps', name: 'Google Maps', rec: 'Best for North America, Europe, and most urban areas worldwide', icon: 'G', gradient: 'from-blue-500 to-green-500' },
  { slug: 'mapbox', name: 'Mapbox', rec: 'Great global coverage with customizable styling. Cost-effective at scale', icon: 'MB', gradient: 'from-indigo-500 to-purple-600' },
  { slug: 'openstreetmap', name: 'OpenStreetMap', rec: 'Strong coverage in Southeast Asia, Cambodia, Myanmar, and community-mapped regions', icon: 'OS', gradient: 'from-emerald-500 to-teal-600' },
  { slug: 'here_maps', name: 'HERE Maps', rec: 'Strong in Europe and fleet logistics. Backed by automotive consortium', icon: 'H', gradient: 'from-cyan-500 to-blue-600' },
  { slug: 'baidu_maps', name: 'Baidu Maps', rec: 'Required for China. Only map provider fully compliant with Chinese regulations', icon: 'BD', gradient: 'from-red-500 to-orange-500' },
];

export const backupCodePreview = ['a1b2-c3d4', 'e5f6-g7h8', 'i9j0-k1l2', 'm3n4-o5p6', 'q7r8-s9t0', 'u1v2-w3x4'];

export const mockAuditLogs = [
  { action: 'Password changed', actor: 'Owner', when: '2 hours ago', type: 'success' as const },
  { action: '2FA enabled', actor: 'Owner', when: '1 day ago', type: 'success' as const },
  { action: 'Failed login attempt', actor: 'Unknown', when: '3 days ago', type: 'warning' as const },
  { action: 'API key regenerated', actor: 'Admin', when: '5 days ago', type: 'info' as const },
];
