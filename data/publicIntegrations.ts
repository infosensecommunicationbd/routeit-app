/**
 * What the public pages may say Routeit connects to.
 *
 * The long lists of named third-party services (POS, ecommerce and courier
 * brands on /integrations, the home strip, the feature pages and the hero) have
 * no code behind them yet. They stay in their data files untouched, and are
 * shown only while the platform switch below is on (admin console ->
 * Integration visibility). With it off, only the connections that really work
 * today are named, from this file.
 */

/** Integration visibility switch for the directory of named services. */
export const DIRECTORY_SWITCH = 'public_integrations_directory';

export interface BuiltInConnection {
  name: string;
  description: string;
  /** Tile colour on the /integrations cards. */
  color: string;
}

/** Connections that exist in the product today. Do not add anything unbuilt. */
export const BUILT_IN_CONNECTIONS: BuiltInConnection[] = [
  { name: 'Google Maps', description: 'Live maps and route display', color: '#2548AB' },
  { name: 'OpenStreetMap', description: 'A free map option that needs no key', color: '#0E7490' },
  { name: 'Outbound webhooks', description: 'Order events posted to your own systems', color: '#4338CA' },
  { name: 'AI assistants', description: 'Connect Claude or ChatGPT to your business data through MCP', color: '#7C3AED' },
  { name: 'Telegram alerts', description: 'Order alerts through your own store bot', color: '#0369A1' },
  { name: 'Email notifications', description: 'Order updates sent by email', color: '#0F766E' },
  { name: 'Mobile push notifications', description: 'Order updates sent to the Routeit apps', color: '#B45309' },
  { name: 'CSV export', description: 'Download your data as CSV files', color: '#475569' },
];

/**
 * Names in the older per-page lists that are real. Anything else in those lists
 * is hidden while the directory switch is off.
 */
const REAL_NAMES = new Set([
  'Google Maps',
  'OpenStreetMap',
  'Outbound webhooks',
  'Webhook events',
  'API webhooks',
  'AI assistants',
  'Telegram',
  'WhatsApp',
  'Email notifications',
  'Mobile push notifications',
  'CSV export',
  'Customer portal',
  'Dispatch console',
  'Live GPS',
]);

/** The names to show: all of them with the directory on, only real ones off. */
export function listedIntegrationNames(names: string[], directoryOn: boolean): string[] {
  return directoryOn ? names : names.filter((name) => REAL_NAMES.has(name));
}
