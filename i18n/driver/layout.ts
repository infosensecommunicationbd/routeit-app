/*
 * Driver portal chrome in English and Khmer: sidebar, header, search, the
 * presence (duty) switch, the assignment toast and the job-offer popup.
 * Terms follow the list at the top of ../driverDictionary.ts.
 */

import { registerDictionary } from '../../services/i18n';

export const en: Record<string, string> = {
  // Sidebar sections + extra pages (the first six pages live in driverDictionary.ts)
  'driver.navSection.main': 'Main',
  'driver.navSection.finance': 'Finance',
  'driver.navSection.help': 'Help',
  'driver.navSection.account': 'Account',
  'driver.nav.orders': 'Order history',
  'driver.nav.referrals': 'Referrals',
  'driver.nav.policy': 'Policy & guidelines',
  'driver.nav.reviews': 'Reviews',
  'driver.nav.activity': 'Activity log',
  'driver.layout.openSidebar': 'Open sidebar',

  // Header search
  'driver.search.placeholder': 'Search…',
  'driver.search.clear': 'Clear search',
  'driver.search.noResults': 'No results for "{query}"',
  'driver.search.tryHint': 'Try "deliveries", "earnings", or "settings".',
  'driver.search.navigation': 'Navigation',
  'driver.search.open': 'Open',
  'driver.search.desc.home': 'Command center with earnings, activity, and summary widgets',
  'driver.search.desc.deliveries': 'Your active runs',
  'driver.search.desc.orders': 'Delivered, failed, and cancelled orders — your finished record',
  'driver.search.desc.dispatch': 'Chat with your dispatch team about a delivery',
  'driver.search.desc.earnings': 'Earnings and payout history',
  'driver.search.desc.referrals': 'Refer drivers and track your rewards',
  'driver.search.desc.support': 'Submit and track support tickets',
  'driver.search.desc.reviews': 'Ratings and comments customers left on your deliveries',
  'driver.search.desc.policy': 'Standards for safety, proof of delivery, and payments',
  'driver.search.desc.settings': 'Profile, vehicle, bank accounts, notifications, security',
  'driver.search.desc.notifications': 'All your notifications and alerts',
  'driver.search.desc.activity': 'Your account and delivery history',

  // Presence (duty) switch
  'driver.status.idle': 'Idle',
  'driver.status.duty': 'Duty status',
  'driver.status.goOnlineHint': 'Go online to start receiving deliveries',
  'driver.status.goOfflineHint': 'Go offline — you will stop receiving new deliveries',
  'driver.status.offlineNote': 'You are offline — no new deliveries will be offered to you.',
  'driver.status.onlineNote': 'You are online and can be offered new deliveries.',
  'driver.status.checking': 'Checking your current status…',
  'driver.status.appliesNow': 'Applies immediately — no need to save.',
  'driver.status.updateFailed': 'Could not update your status',

  // Assignment toast
  'driver.toast.newAssignment': 'New assignment',
  'driver.toast.view': 'View delivery',

  // Job-offer popup
  'driver.offer.title': 'New delivery offer',
  'driver.offer.queue': '1 of {count}',
  'driver.offer.expired': 'Expired',
  'driver.offer.expiresIn': 'Expires in {time}',
  'driver.offer.earnings': 'Your earnings',
  'driver.offer.collectCash': 'Collect {amount} cash',
  'driver.offer.accepting': 'Accepting…',
  'driver.offer.unavailable': 'This offer is no longer available.',
  'driver.offer.whyDecline': 'Why are you declining?',
  'driver.offer.reason.too_far': 'Too far',
  'driver.offer.reason.too_busy': 'Too busy',
  'driver.offer.reason.vehicle_unsuitable': 'Vehicle unsuitable',
  'driver.offer.reason.safety_concern': 'Safety concern',
  'driver.offer.reason.other': 'Other',
  'driver.offer.noteHint': 'Add a short note',
  'driver.offer.declining': 'Declining…',
  'driver.offer.confirmDecline': 'Confirm decline',
  'driver.offer.declineFailed': 'Could not decline — it may have expired.',
  'driver.offer.remindLater': 'Remind me later',
};

export const km: Record<string, string> = {
  'driver.navSection.main': 'ម៉ឺនុយមេ',
  'driver.navSection.finance': 'ហិរញ្ញវត្ថុ',
  'driver.navSection.help': 'ជំនួយ',
  'driver.navSection.account': 'គណនី',
  'driver.nav.orders': 'ប្រវត្តិការបញ្ជាទិញ',
  'driver.nav.referrals': 'ការណែនាំមិត្តភក្តិ',
  'driver.nav.policy': 'គោលការណ៍ និងការណែនាំ',
  'driver.nav.reviews': 'ការវាយតម្លៃ',
  'driver.nav.activity': 'កំណត់ហេតុសកម្មភាព',
  'driver.layout.openSidebar': 'បើកម៉ឺនុយ',

  'driver.search.placeholder': 'ស្វែងរក…',
  'driver.search.clear': 'សម្អាតការស្វែងរក',
  'driver.search.noResults': 'រកមិនឃើញលទ្ធផលសម្រាប់ "{query}"',
  'driver.search.tryHint': 'សូមសាកល្បង "ការដឹកជញ្ជូន" "ប្រាក់ចំណូល" ឬ "ការកំណត់"។',
  'driver.search.navigation': 'ទំព័រ',
  'driver.search.open': 'បើក',
  'driver.search.desc.home': 'ទិដ្ឋភាពទូទៅនៃប្រាក់ចំណូល សកម្មភាព និងសេចក្តីសង្ខេប',
  'driver.search.desc.deliveries': 'ការដឹកជញ្ជូនដែលកំពុងដំណើរការ',
  'driver.search.desc.orders': 'ការបញ្ជាទិញដែលបានប្រគល់ បរាជ័យ និងបោះបង់ — កំណត់ត្រាដែលបានបញ្ចប់',
  'driver.search.desc.dispatch': 'និយាយជាមួយក្រុមបញ្ជូនអំពីការដឹកជញ្ជូន',
  'driver.search.desc.earnings': 'ប្រាក់ចំណូល និងប្រវត្តិនៃការទូទាត់',
  'driver.search.desc.referrals': 'ណែនាំអ្នកដឹកជញ្ជូន និងតាមដានរង្វាន់របស់អ្នក',
  'driver.search.desc.support': 'ផ្ញើ និងតាមដានសំណើជំនួយ',
  'driver.search.desc.reviews': 'ការវាយតម្លៃ និងមតិដែលអតិថិជនបានផ្ដល់លើការដឹកជញ្ជូនរបស់អ្នក',
  'driver.search.desc.policy': 'ស្តង់ដារសុវត្ថិភាព ភស្តុតាងនៃការប្រគល់ទំនិញ និងការទូទាត់',
  'driver.search.desc.settings': 'ប្រវត្តិរូប យានយន្ត គណនីធនាគារ ការជូនដំណឹង សុវត្ថិភាព',
  'driver.search.desc.notifications': 'ការជូនដំណឹង និងសេចក្តីប្រកាសទាំងអស់របស់អ្នក',
  'driver.search.desc.activity': 'ប្រវត្តិគណនី និងការដឹកជញ្ជូនរបស់អ្នក',

  'driver.status.idle': 'ទំនេរ',
  'driver.status.duty': 'ស្ថានភាពការងារ',
  'driver.status.goOnlineHint': 'ចូលអនឡាញ ដើម្បីចាប់ផ្តើមទទួលការដឹកជញ្ជូន',
  'driver.status.goOfflineHint': 'ចូលអុហ្វឡាញ — អ្នកនឹងលែងទទួលបានការដឹកជញ្ជូនថ្មី',
  'driver.status.offlineNote': 'អ្នកកំពុងអុហ្វឡាញ — នឹងមិនមានការដឹកជញ្ជូនថ្មីផ្ដល់ជូនអ្នកទេ។',
  'driver.status.onlineNote': 'អ្នកកំពុងអនឡាញ ហើយអាចទទួលបានការដឹកជញ្ជូនថ្មី។',
  'driver.status.checking': 'កំពុងពិនិត្យស្ថានភាពបច្ចុប្បន្នរបស់អ្នក…',
  'driver.status.appliesNow': 'មានប្រសិទ្ធភាពភ្លាមៗ — មិនចាំបាច់រក្សាទុកទេ។',
  'driver.status.updateFailed': 'មិនអាចធ្វើបច្ចុប្បន្នភាពស្ថានភាពរបស់អ្នកបានទេ',

  'driver.toast.newAssignment': 'ការដឹកជញ្ជូនថ្មី',
  'driver.toast.view': 'មើលការដឹកជញ្ជូន',

  'driver.offer.title': 'សំណើដឹកជញ្ជូនថ្មី',
  'driver.offer.queue': '១ ក្នុងចំណោម {count}',
  'driver.offer.expired': 'ផុតកំណត់ហើយ',
  'driver.offer.expiresIn': 'ផុតកំណត់ក្នុងរយៈពេល {time}',
  'driver.offer.earnings': 'ប្រាក់ចំណូលរបស់អ្នក',
  'driver.offer.collectCash': 'ត្រូវប្រមូលសាច់ប្រាក់ {amount}',
  'driver.offer.accepting': 'កំពុងទទួលយក…',
  'driver.offer.unavailable': 'សំណើនេះលែងមានទៀតហើយ។',
  'driver.offer.whyDecline': 'ហេតុអ្វីបានជាអ្នកបដិសេធ?',
  'driver.offer.reason.too_far': 'ឆ្ងាយពេក',
  'driver.offer.reason.too_busy': 'រវល់ពេក',
  'driver.offer.reason.vehicle_unsuitable': 'យានយន្តមិនសមស្រប',
  'driver.offer.reason.safety_concern': 'បារម្ភអំពីសុវត្ថិភាព',
  'driver.offer.reason.other': 'ផ្សេងៗ',
  'driver.offer.noteHint': 'បន្ថែមកំណត់ចំណាំខ្លីមួយ',
  'driver.offer.declining': 'កំពុងបដិសេធ…',
  'driver.offer.confirmDecline': 'បញ្ជាក់ការបដិសេធ',
  'driver.offer.declineFailed': 'មិនអាចបដិសេធបានទេ — ប្រហែលជាផុតកំណត់ហើយ។',
  'driver.offer.remindLater': 'រំលឹកខ្ញុំពេលក្រោយ',
};

registerDictionary('en', en);
registerDictionary('km', km);
