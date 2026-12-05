// Shared regional reference data — timezones and currencies — plus the
// formatters that turn each entry into a human-readable dropdown label. Used
// by ProfileView's PersonalInfoSection and the merchant SettingsView so both
// surfaces stay aligned.

import { getAuthSession } from '../services/auth';

/** The merchant's operating country id (nnjeim/world) for the current session,
 *  or null when absent (legacy session / no tenant). This tenant's customers
 *  and drivers lock their address-country selector to it, so a merchant's
 *  people all sit in the merchant's country. Mirrors getMerchantTimezone
 *  (`utils/date`) and getMerchantCurrency (`utils/money`); read lazily so
 *  there's no import cycle with the session. */
export function getMerchantCountryId(): number | null {
  const id = getAuthSession()?.tenant?.country_id;
  return typeof id === 'number' && id > 0 ? id : null;
}

export type TimezoneEntry = {
  iana: string;
  code: string;
  name: string;
};

// Curated worldwide list. Ordered roughly west-to-east so the natural reading
// order matches the UTC offset progression.
export const TIMEZONES: TimezoneEntry[] = [
  { iana: 'Pacific/Midway',                  code: 'SST',  name: 'Samoa Standard Time' },
  { iana: 'Pacific/Honolulu',                code: 'HST',  name: 'Hawaii Standard Time' },
  { iana: 'America/Anchorage',               code: 'AKST', name: 'Alaska Time' },
  { iana: 'America/Los_Angeles',             code: 'PST',  name: 'Pacific Time (US)' },
  { iana: 'America/Tijuana',                 code: 'PT',   name: 'Pacific Time (Mexico)' },
  { iana: 'America/Phoenix',                 code: 'MST',  name: 'Mountain Time (Arizona)' },
  { iana: 'America/Denver',                  code: 'MT',   name: 'Mountain Time (US)' },
  { iana: 'America/Chicago',                 code: 'CST',  name: 'Central Time (US)' },
  { iana: 'America/Mexico_City',             code: 'CST',  name: 'Central Time (Mexico)' },
  { iana: 'America/New_York',                code: 'EST',  name: 'Eastern Time (US)' },
  { iana: 'America/Toronto',                 code: 'ET',   name: 'Eastern Time (Canada)' },
  { iana: 'America/Halifax',                 code: 'AST',  name: 'Atlantic Time' },
  { iana: 'America/St_Johns',                code: 'NST',  name: 'Newfoundland Time' },
  { iana: 'America/Sao_Paulo',               code: 'BRT',  name: 'Brasília Time' },
  { iana: 'America/Argentina/Buenos_Aires',  code: 'ART',  name: 'Argentina Time' },
  { iana: 'Atlantic/South_Georgia',          code: 'GST',  name: 'South Georgia Time' },
  { iana: 'Atlantic/Azores',                 code: 'AZOT', name: 'Azores Time' },
  { iana: 'Atlantic/Cape_Verde',             code: 'CVT',  name: 'Cape Verde Time' },
  { iana: 'UTC',                             code: 'UTC',  name: 'Coordinated Universal Time' },
  { iana: 'Europe/London',                   code: 'GMT',  name: 'Greenwich Mean Time (UK)' },
  { iana: 'Europe/Lisbon',                   code: 'WET',  name: 'Western European Time' },
  { iana: 'Africa/Casablanca',               code: 'WET',  name: 'Western European Time (Morocco)' },
  { iana: 'Europe/Berlin',                   code: 'CET',  name: 'Central European Time (Berlin)' },
  { iana: 'Europe/Paris',                    code: 'CET',  name: 'Central European Time (Paris)' },
  { iana: 'Europe/Madrid',                   code: 'CET',  name: 'Central European Time (Madrid)' },
  { iana: 'Europe/Rome',                     code: 'CET',  name: 'Central European Time (Rome)' },
  { iana: 'Africa/Lagos',                    code: 'WAT',  name: 'West Africa Time' },
  { iana: 'Europe/Athens',                   code: 'EET',  name: 'Eastern European Time' },
  { iana: 'Europe/Istanbul',                 code: 'TRT',  name: 'Türkiye Time' },
  { iana: 'Africa/Cairo',                    code: 'EET',  name: 'Eastern European Time (Cairo)' },
  { iana: 'Africa/Johannesburg',             code: 'SAST', name: 'South Africa Standard Time' },
  { iana: 'Asia/Jerusalem',                  code: 'IST',  name: 'Israel Standard Time' },
  { iana: 'Europe/Moscow',                   code: 'MSK',  name: 'Moscow Standard Time' },
  { iana: 'Africa/Nairobi',                  code: 'EAT',  name: 'East Africa Time' },
  { iana: 'Asia/Riyadh',                     code: 'AST',  name: 'Arabia Standard Time' },
  { iana: 'Asia/Tehran',                     code: 'IRST', name: 'Iran Standard Time' },
  { iana: 'Asia/Dubai',                      code: 'GST',  name: 'Gulf Standard Time' },
  { iana: 'Asia/Baku',                       code: 'AZT',  name: 'Azerbaijan Time' },
  { iana: 'Asia/Kabul',                      code: 'AFT',  name: 'Afghanistan Time' },
  { iana: 'Asia/Karachi',                    code: 'PKT',  name: 'Pakistan Standard Time' },
  { iana: 'Asia/Kolkata',                    code: 'IST',  name: 'India Standard Time' },
  { iana: 'Asia/Kathmandu',                  code: 'NPT',  name: 'Nepal Time' },
  { iana: 'Asia/Dhaka',                      code: 'BST',  name: 'Bangladesh Standard Time' },
  { iana: 'Asia/Yangon',                     code: 'MMT',  name: 'Myanmar Time' },
  { iana: 'Asia/Bangkok',                    code: 'ICT',  name: 'Indochina Time' },
  { iana: 'Asia/Jakarta',                    code: 'WIB',  name: 'Western Indonesia Time' },
  { iana: 'Asia/Singapore',                  code: 'SGT',  name: 'Singapore Time' },
  { iana: 'Asia/Kuala_Lumpur',               code: 'MYT',  name: 'Malaysia Time' },
  { iana: 'Asia/Hong_Kong',                  code: 'HKT',  name: 'Hong Kong Time' },
  { iana: 'Asia/Shanghai',                   code: 'CST',  name: 'China Standard Time' },
  { iana: 'Asia/Taipei',                     code: 'CST',  name: 'Taipei Standard Time' },
  { iana: 'Asia/Manila',                     code: 'PHT',  name: 'Philippine Time' },
  { iana: 'Australia/Perth',                 code: 'AWST', name: 'Australian Western Time' },
  { iana: 'Asia/Seoul',                      code: 'KST',  name: 'Korea Standard Time' },
  { iana: 'Asia/Tokyo',                      code: 'JST',  name: 'Japan Standard Time' },
  { iana: 'Australia/Adelaide',              code: 'ACST', name: 'Australian Central Time' },
  { iana: 'Australia/Sydney',                code: 'AEST', name: 'Australian Eastern Time' },
  { iana: 'Australia/Brisbane',              code: 'AEST', name: 'Australian Eastern Time (Brisbane)' },
  { iana: 'Pacific/Guam',                    code: 'ChST', name: 'Chamorro Standard Time' },
  { iana: 'Pacific/Auckland',                code: 'NZST', name: 'New Zealand Standard Time' },
  { iana: 'Pacific/Fiji',                    code: 'FJT',  name: 'Fiji Time' },
];

// Map legacy short-code values (old saved profiles) to canonical IANA ids so
// the dropdown still resolves a selection.
export const LEGACY_TZ: Record<string, string> = {
  UTC: 'UTC',
  EST: 'America/New_York',
  CST: 'America/Chicago',
  MST: 'America/Denver',
  PST: 'America/Los_Angeles',
  IST: 'Asia/Kolkata',
  GMT: 'Europe/London',
};

// "America/Argentina/Buenos_Aires" → "Buenos Aires"
export function cityFromIana(iana: string): string {
  const last = iana.split('/').pop() ?? iana;
  return last.replace(/_/g, ' ');
}

// Live UTC offset in minutes for an IANA zone, derived via Intl so DST is
// always respected. Returns null when the zone id can't be resolved.
export function getUtcOffsetMinutes(iana: string, now: Date): number | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: iana,
      timeZoneName: 'longOffset',
    }).formatToParts(now);
    const name = parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
    if (name === 'GMT' || name === 'UTC') return 0;
    const m = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!m) return null;
    const sign = m[1] === '-' ? -1 : 1;
    return sign * (parseInt(m[2], 10) * 60 + (m[3] ? parseInt(m[3], 10) : 0));
  } catch {
    return null;
  }
}

// Zero-padded standard notation: 0 → "UTC+00:00", -240 → "UTC-04:00",
// 330 → "UTC+05:30". Null (unresolvable zone) degrades to plain "UTC".
export function formatUtcOffset(minutes: number | null): string {
  if (minutes === null) return 'UTC';
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

export function formatLocalTime(iana: string, now: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: iana,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(now);
  } catch {
    return '';
  }
}

// Resolve any stored timezone value — legacy short code, curated IANA id, or
// an arbitrary IANA id outside the curated list (merchant rows edited via the
// admin console can hold any zone) — to a displayable entry.
export function resolveTimezoneEntry(value: string): TimezoneEntry | null {
  if (!value) return null;
  const iana = LEGACY_TZ[value] ?? value;
  const known = TIMEZONES.find((tz) => tz.iana === iana);
  if (known) return known;
  try {
    // Throws for ids Intl can't resolve — treat those as no selection.
    // resolvedOptions() also canonicalizes casing ('america/new_york' →
    // 'America/New_York'), so case-variant stored values still match the
    // curated list and never surface as lowercase city names.
    const canonical = new Intl.DateTimeFormat('en-US', { timeZone: iana }).resolvedOptions().timeZone;
    const canonicalKnown = TIMEZONES.find((tz) => tz.iana === canonical);
    if (canonicalKnown) return canonicalKnown;
    return { iana: canonical, code: '', name: cityFromIana(canonical) };
  } catch {
    return null;
  }
}

export type CurrencyEntry = {
  code: string;
  symbol: string;
  name: string;
};

// Worldwide currency list, ISO-4217 codes in uppercase. Common majors first,
// then the rest alphabetical by code so it's predictable to scan.
export const CURRENCIES: CurrencyEntry[] = [
  { code: 'USD', symbol: '$',    name: 'US Dollar' },
  { code: 'EUR', symbol: '€',    name: 'Euro' },
  { code: 'GBP', symbol: '£',    name: 'British Pound' },
  { code: 'JPY', symbol: '¥',    name: 'Japanese Yen' },
  { code: 'CNY', symbol: '¥',    name: 'Chinese Yuan' },
  { code: 'CAD', symbol: 'CA$',  name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$',   name: 'Australian Dollar' },
  { code: 'CHF', symbol: 'CHF',  name: 'Swiss Franc' },
  { code: 'INR', symbol: '₹',    name: 'Indian Rupee' },
  { code: 'AED', symbol: 'د.إ',  name: 'UAE Dirham' },
  { code: 'ARS', symbol: '$',    name: 'Argentine Peso' },
  { code: 'BDT', symbol: '৳',    name: 'Bangladeshi Taka' },
  { code: 'BHD', symbol: '.د.ب', name: 'Bahraini Dinar' },
  { code: 'BRL', symbol: 'R$',   name: 'Brazilian Real' },
  { code: 'CLP', symbol: '$',    name: 'Chilean Peso' },
  { code: 'COP', symbol: '$',    name: 'Colombian Peso' },
  { code: 'CZK', symbol: 'Kč',   name: 'Czech Koruna' },
  { code: 'DKK', symbol: 'kr',   name: 'Danish Krone' },
  { code: 'EGP', symbol: 'E£',   name: 'Egyptian Pound' },
  { code: 'HKD', symbol: 'HK$',  name: 'Hong Kong Dollar' },
  { code: 'HUF', symbol: 'Ft',   name: 'Hungarian Forint' },
  { code: 'IDR', symbol: 'Rp',   name: 'Indonesian Rupiah' },
  { code: 'ILS', symbol: '₪',    name: 'Israeli New Shekel' },
  { code: 'KES', symbol: 'KSh',  name: 'Kenyan Shilling' },
  { code: 'KRW', symbol: '₩',    name: 'South Korean Won' },
  { code: 'KWD', symbol: 'د.ك',  name: 'Kuwaiti Dinar' },
  { code: 'LKR', symbol: 'Rs',   name: 'Sri Lankan Rupee' },
  { code: 'MAD', symbol: 'DH',   name: 'Moroccan Dirham' },
  { code: 'MXN', symbol: 'MX$',  name: 'Mexican Peso' },
  { code: 'MYR', symbol: 'RM',   name: 'Malaysian Ringgit' },
  { code: 'NGN', symbol: '₦',    name: 'Nigerian Naira' },
  { code: 'NOK', symbol: 'kr',   name: 'Norwegian Krone' },
  { code: 'NZD', symbol: 'NZ$',  name: 'New Zealand Dollar' },
  { code: 'OMR', symbol: 'ر.ع.', name: 'Omani Rial' },
  { code: 'PEN', symbol: 'S/',   name: 'Peruvian Sol' },
  { code: 'PHP', symbol: '₱',    name: 'Philippine Peso' },
  { code: 'PKR', symbol: '₨',    name: 'Pakistani Rupee' },
  { code: 'PLN', symbol: 'zł',   name: 'Polish Złoty' },
  { code: 'QAR', symbol: 'ر.ق',  name: 'Qatari Riyal' },
  { code: 'RON', symbol: 'lei',  name: 'Romanian Leu' },
  { code: 'RUB', symbol: '₽',    name: 'Russian Ruble' },
  { code: 'SAR', symbol: '﷼',    name: 'Saudi Riyal' },
  { code: 'SEK', symbol: 'kr',   name: 'Swedish Krona' },
  { code: 'SGD', symbol: 'S$',   name: 'Singapore Dollar' },
  { code: 'THB', symbol: '฿',    name: 'Thai Baht' },
  { code: 'TRY', symbol: '₺',    name: 'Turkish Lira' },
  { code: 'TWD', symbol: 'NT$',  name: 'Taiwan Dollar' },
  { code: 'UAH', symbol: '₴',    name: 'Ukrainian Hryvnia' },
  { code: 'VND', symbol: '₫',    name: 'Vietnamese Đồng' },
  { code: 'ZAR', symbol: 'R',    name: 'South African Rand' },
];

export function formatCurrencyOption(entry: CurrencyEntry): string {
  return `${entry.code} (${entry.symbol}) - ${entry.name}`;
}
