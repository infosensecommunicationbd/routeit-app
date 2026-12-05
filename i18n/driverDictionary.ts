/*
 * Driver-module translation dictionary.
 * Add new keys in English first, then mirror them to Khmer. Keep keys short
 * and dot-namespaced so the file stays scannable. This file holds the shared
 * words (navigation, status, actions, common); each screen area has its own
 * file under ./driver/ (layout, home, deliveries) that registers itself here.
 * A test (driverDictionary.test.ts) fails if any key exists in one language
 * and not the other.
 *
 * Khmer terms — ONE word per concept, used everywhere:
 *   order ............... ការបញ្ជាទិញ
 *   delivery (the job) .. ការដឹកជញ្ជូន
 *   driver .............. អ្នកដឹកជញ្ជូន
 *   customer ............ អតិថិជន
 *   merchant / store .... ហាង
 *   dispatch team ....... ក្រុមបញ្ជូន
 *   pickup (place) ...... ទីតាំងយកទំនិញ   (action: យកទំនិញ)
 *   drop-off (place) .... ទីតាំងប្រគល់     (action: ប្រគល់ទំនិញ)
 *   delivery code ....... កូដប្រគល់ទំនិញ
 *   proof of delivery ... ភស្តុតាងនៃការប្រគល់ទំនិញ
 *   online / offline .... អនឡាញ / អុហ្វឡាញ
 *   earnings ............ ប្រាក់ចំណូល
 *   tip ................. ប្រាក់ទឹកតែ
 *   cancel (an order) ... បោះបង់        failed (delivery) ... មិនបានសម្រេច
 * Plurals: Khmer does not inflect for number, so `.one` / `.other` keys carry
 * the same Khmer text. Do not put Latin letters in Khmer strings except
 * placeholders, brand names and acronyms (the sentence-case pass in App.tsx
 * only touches text containing Latin letters).
 */

import { registerDictionary } from '../services/i18n';
import './driver/layout';
import './driver/home';
import './driver/deliveries';

export const en = {
  // Nav
  'driver.nav.home': 'Dashboard',
  'driver.nav.deliveries': 'Deliveries',
  // The key keeps its name (and the route its `/dispatch` path); the page is
  // the driver's chats with the dispatch team, so it is labelled for what it
  // holds.
  'driver.nav.dispatch': 'Messages',
  'driver.nav.earnings': 'Earnings',
  'driver.nav.support': 'Support',
  'driver.nav.settings': 'Settings',
  'driver.nav.notifications': 'Notifications',
  'driver.nav.profile': 'Profile',
  'driver.nav.logout': 'Sign out',

  // Status
  'driver.status.online': 'Online',
  'driver.status.offline': 'Offline',
  'driver.status.busy': 'Busy',
  'driver.status.available': 'Available',
  'driver.status.goOnline': 'Go online',
  'driver.status.goOffline': 'Go offline',

  // Delivery actions
  'driver.action.accept': 'Accept',
  'driver.action.decline': 'Decline',
  'driver.action.pickedUp': 'Picked up',
  'driver.action.startDelivery': 'Start delivery',
  'driver.action.complete': 'Mark delivered',
  'driver.action.cancel': 'Cancel',
  'driver.action.call': 'Call',
  'driver.action.navigate': 'Navigate',

  // Order / delivery labels
  'driver.delivery.pickup': 'Pickup',
  'driver.delivery.dropoff': 'Dropoff',
  'driver.delivery.customer': 'Customer',
  'driver.delivery.notes': 'Notes',
  'driver.delivery.distance': 'Distance',
  'driver.delivery.eta': 'ETA',
  'driver.delivery.fee': 'Fee',
  'driver.delivery.route': 'Optimized route',
  'driver.delivery.stops': 'Stops',
  'driver.delivery.empty': 'No deliveries assigned yet.',
  'driver.delivery.loading': 'Loading deliveries…',
  'driver.delivery.error': 'Could not load deliveries.',

  // Earnings
  'driver.earnings.today': 'Today',
  'driver.earnings.week': 'This week',
  'driver.earnings.month': 'This month',
  'driver.earnings.breakdown': 'Breakdown',

  // Settings
  'driver.settings.title': 'Settings',
  'driver.settings.language': 'Language',
  'driver.settings.languageHint': 'Choose the language used across the driver app.',
  'driver.settings.vehicle': 'Vehicle',
  'driver.settings.documents': 'Documents',
  'driver.settings.notifications': 'Notifications',
  'driver.settings.bank': 'Bank accounts',
  'driver.settings.save': 'Save changes',
  'driver.settings.saved': 'Changes saved.',

  // Calls
  'driver.call.incoming': 'Incoming call',
  'driver.call.from': 'From',
  'driver.call.accept': 'Accept',
  'driver.call.decline': 'Decline',
  'driver.call.end': 'End call',
  'driver.call.connecting': 'Connecting…',
  'driver.call.onCall': 'On call with {name}',
  'driver.call.ended': 'Call ended',

  // Errors / generic
  'common.retry': 'Retry',
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.loading': 'Loading…',
  'common.error': 'Something went wrong.',
  'common.empty': 'Nothing to show here yet.',
  'common.back': 'Back',
  'common.close': 'Close',
  'common.dismiss': 'Dismiss',
  'common.optional': '(optional)',
  'common.submit': 'Submit',
};

export const km = {
  // Nav
  'driver.nav.home': 'ទំព័រដើម',
  'driver.nav.deliveries': 'ការដឹកជញ្ជូន',
  'driver.nav.dispatch': 'សារ',
  'driver.nav.earnings': 'ប្រាក់ចំណូល',
  'driver.nav.support': 'ជំនួយ',
  'driver.nav.settings': 'ការកំណត់',
  'driver.nav.notifications': 'ការជូនដំណឹង',
  'driver.nav.profile': 'ប្រវត្តិរូប',
  'driver.nav.logout': 'ចាកចេញ',

  // Status
  'driver.status.online': 'អនឡាញ',
  'driver.status.offline': 'អុហ្វឡាញ',
  'driver.status.busy': 'រវល់',
  'driver.status.available': 'អាចទទួលការ',
  'driver.status.goOnline': 'ចូលអនឡាញ',
  'driver.status.goOffline': 'ចូលអុហ្វឡាញ',

  // Delivery actions
  'driver.action.accept': 'ទទួលយក',
  'driver.action.decline': 'បដិសេធ',
  'driver.action.pickedUp': 'យកទំនិញហើយ',
  'driver.action.startDelivery': 'ចាប់ផ្តើមដឹកជញ្ជូន',
  'driver.action.complete': 'ប្រគល់រួច',
  'driver.action.cancel': 'បោះបង់',
  'driver.action.call': 'ហៅទូរស័ព្ទ',
  'driver.action.navigate': 'ផ្លូវទៅ',

  // Order / delivery labels
  'driver.delivery.pickup': 'ទីតាំងយកទំនិញ',
  'driver.delivery.dropoff': 'ទីតាំងប្រគល់',
  'driver.delivery.customer': 'អតិថិជន',
  'driver.delivery.notes': 'ចំណាំ',
  'driver.delivery.distance': 'ចម្ងាយ',
  'driver.delivery.eta': 'ម៉ោងមកដល់ប៉ាន់ស្មាន',
  'driver.delivery.fee': 'ថ្លៃឈ្នួល',
  'driver.delivery.route': 'ផ្លូវល្អបំផុត',
  'driver.delivery.stops': 'ចំណុចឈប់',
  'driver.delivery.empty': 'មិនទាន់មានការដឹកជញ្ជូននៅឡើយ។',
  'driver.delivery.loading': 'កំពុងផ្ទុកការដឹកជញ្ជូន…',
  'driver.delivery.error': 'មិនអាចផ្ទុកការដឹកជញ្ជូនបានទេ។',

  // Earnings
  'driver.earnings.today': 'ថ្ងៃនេះ',
  'driver.earnings.week': 'សប្តាហ៍នេះ',
  'driver.earnings.month': 'ខែនេះ',
  'driver.earnings.breakdown': 'ព័ត៌មានលម្អិត',

  // Settings
  'driver.settings.title': 'ការកំណត់',
  'driver.settings.language': 'ភាសា',
  'driver.settings.languageHint': 'ជ្រើសរើសភាសាដែលប្រើក្នុងកម្មវិធីអ្នកដឹកជញ្ជូន។',
  'driver.settings.vehicle': 'រថយន្ត',
  'driver.settings.documents': 'ឯកសារ',
  'driver.settings.notifications': 'ការជូនដំណឹង',
  'driver.settings.bank': 'គណនីធនាគារ',
  'driver.settings.save': 'រក្សាទុកការផ្លាស់ប្តូរ',
  'driver.settings.saved': 'បានរក្សាទុកហើយ។',

  // Calls
  'driver.call.incoming': 'ការហៅចូល',
  'driver.call.from': 'មកពី',
  'driver.call.accept': 'ទទួល',
  'driver.call.decline': 'បដិសេធ',
  'driver.call.end': 'បញ្ចប់ការហៅ',
  'driver.call.connecting': 'កំពុងភ្ជាប់…',
  'driver.call.onCall': 'កំពុងនិយាយជាមួយ {name}',
  'driver.call.ended': 'ការហៅបានបញ្ចប់',

  // Errors / generic
  'common.retry': 'ព្យាយាមម្តងទៀត',
  'common.cancel': 'បោះបង់',
  'common.confirm': 'បញ្ជាក់',
  'common.loading': 'កំពុងផ្ទុក…',
  'common.error': 'មានបញ្ហាកើតឡើង។',
  'common.empty': 'មិនទាន់មានទិន្នន័យនៅឡើយ។',
  'common.back': 'ត្រឡប់ក្រោយ',
  'common.close': 'បិទ',
  'common.dismiss': 'បិទសារ',
  'common.optional': '(មិនចាំបាច់)',
  'common.submit': 'បញ្ជូន',
};

registerDictionary('en', en);
registerDictionary('km', km);

export type DriverTranslationKey = keyof typeof en;
