/**
 * Where each setup step lives in the dashboard.
 *
 * The guide does not jump the merchant to a page. When a step opens, the
 * light travels the route to it by itself: the menu item, then the tab, then
 * the button or field where the step is done, so the next time they need it
 * they know where it is. The card names the same route in words
 * ("Settings > Locations").
 *
 * A path is a short list of stops. The stops on the way name the place and
 * say where the guide goes next; the last stop is where the work is done and
 * carries the instruction.
 */
export interface SetupWaypoint {
  /** CSS selector of the control to put the focus on. First visible match wins. */
  anchor: string;
  /** A stop on the way: the name of the place, as the dashboard shows it. */
  label?: string;
  /** A stop on the way: where the guide goes from here. */
  go?: { to: string; state?: Record<string, unknown> };
  /** The last stop: what to do there. */
  text?: string;
}

const nav = (path: string) => `a.dashboard-nav-item[href="${path}"]`;
const settingsTab = (id: string) => `[data-settings-tab="${id}"]`;
const mark = (name: string) => `[data-setup-anchor="${name}"]`;

const SETTINGS = '/dashboard/settings';
const viaSettings: SetupWaypoint = { anchor: nav(SETTINGS), label: 'Settings', go: { to: SETTINGS } };
const viaTab = (id: string, label: string): SetupWaypoint => ({
  anchor: settingsTab(id),
  label,
  // The tab rides in the URL for a fresh load and in the navigation state for
  // when the Settings page is already open.
  go: { to: `${SETTINGS}?tab=${id}`, state: { tab: id } },
});
const viaPage = (path: string, label: string): SetupWaypoint => ({ anchor: nav(path), label, go: { to: path } });
/** The member's own profile, reached from the menu under their name. */
const viaAccountMenu = (to: string): SetupWaypoint => ({
  anchor: 'button[aria-label="Account menu"]',
  label: 'My profile, under your name',
  go: { to },
});
const at = (name: string, text: string): SetupWaypoint => ({ anchor: mark(name), text });

export const SETUP_PATHS: Record<string, SetupWaypoint[]> = {
  profile: [
    viaSettings,
    viaTab('profile', 'Business profile'),
    at('profile-address', 'Add your store address here and check the rest of the form, then save.'),
  ],
  location: [
    viaSettings,
    viaTab('locations', 'Locations'),
    at('add-location', 'Press "Add location", then enter the address and opening hours and save.'),
  ],
  stripe: [
    viaSettings,
    viaTab('integrations', 'Integrations'),
    at('integration-stripe', 'Open the Stripe card and paste the two keys from your Stripe dashboard.'),
  ],
  driver: [
    viaPage('/dashboard/drivers', 'Drivers'),
    at('add-driver', 'Press "Add driver" and enter their name, contact details and vehicle.'),
  ],
  customer: [
    viaPage('/dashboard/customers', 'Customers'),
    at('add-customer', 'Press "Add customer" and save their name, contact details and delivery address.'),
  ],
  order: [
    viaPage('/dashboard/orders', 'Orders'),
    at('add-order', 'Press "Add order", choose the customer, add what is being delivered and assign your driver.'),
  ],
  logo: [
    viaSettings,
    viaTab('profile', 'Business profile'),
    at('profile-logo', 'Upload your logo here.'),
  ],
  timezone: [
    viaSettings,
    viaTab('profile', 'Business profile'),
    at('profile-regional', 'Check your time zone and currency, then save.'),
  ],
  billing: [
    viaSettings,
    viaTab('profile', 'Business profile'),
    at('profile-billing', 'Add the billing name and address your invoices should carry, then save.'),
  ],
  delivery_rates: [
    viaSettings,
    viaTab('delivery', 'Delivery rates'),
    at('delivery-rates', 'Choose how you want to charge for delivery, set your prices below, then save.'),
  ],
  photo: [
    viaAccountMenu('/dashboard/profile'),
    at('profile-photo', 'Point at the picture and choose a photo of yourself.'),
  ],
  two_factor: [
    viaAccountMenu('/dashboard/profile#security'),
    at('profile-two-factor', 'Switch this on and scan the code with an authenticator app.'),
  ],
  telegram: [
    viaSettings,
    viaTab('integrations', 'Integrations'),
    at('integration-telegram', 'Open the Telegram card and connect your bot.'),
  ],
  whatsapp: [
    viaSettings,
    viaTab('integrations', 'Integrations'),
    at('integration-whatsapp', 'Open the WhatsApp card and connect your WhatsApp Business number.'),
  ],
  branding: [
    viaSettings,
    viaTab('branding', 'Branding'),
    at('branding-form', 'Add your favicon and choose your colours, then save.'),
  ],
};

/** The stops for a step. Empty for a step this build has no path for. */
export const setupPathFor = (stepKey: string): SetupWaypoint[] => SETUP_PATHS[stepKey] ?? [];
