/**
 * The text half of the runtime sentence-case pass (App.tsx walks the DOM and
 * hands every text node and text attribute to `toSentenceCase`). It is a
 * safety net behind the authoring rule in docs/DEVELOPMENT_RULES.md, so it must never damage
 * text that is already right: web addresses, emails, codes and example values
 * come back exactly as written.
 */

const PRESERVE_WORDS = [
  'SMS', 'API', 'AI', 'URL', 'FAQ', 'ETA', 'ID', 'KFC', 'USA', 'CEO', 'CTO', 'CFO', 'COO', 'CMO', 'CIO', 'VP',
  'SVP', 'EVP', 'PhD', 'SLA', 'CSV', 'PDF', 'GPS', 'ERP', 'CRM', 'POS', 'SDK', 'SSO', 'OAuth', 'iOS', 'QR', 'OTP',
  '2FA', 'SAML', 'DPA', 'SOC', 'GDPR', 'CCPA', 'TLS', 'AES', 'VIP', 'KPI', 'MFA', 'NDA', 'COD', 'MCP', 'B2B', 'USD',
  'MRR', 'ARR', 'JPG', 'JPEG', 'PNG', 'SVG', 'MB', 'KB', 'GB', 'LPG', 'SKU', 'VAT', 'GST', 'HST', 'UI', 'UX', 'NFC',
  'KYC', 'AML', 'NPS', 'IP', 'DNS', 'JWT', 'JSON', 'XML', 'HTML', 'CSS', 'HTTP', 'HTTPS', 'AWS', 'GCP', 'CDN',
  'OSM', 'CARTO', 'SaaS', 'UTC', 'GMT',
];

// Acronyms that are routinely written in the plural ("Order IDs", "SLAs").
// The plural keeps the acronym's capitals and a lowercase "s".
const PLURAL_ACRONYMS = ['ID', 'API', 'URL', 'FAQ', 'ETA', 'SLA', 'PDF', 'SKU', 'KPI', 'OTP', 'SDK', 'CSV', 'CEO', 'CTO', 'VIP'];

// Months and days keep their capital (docs/DEVELOPMENT_RULES.md "Preserved capitalization"),
// abbreviated too — Intl formats dates as "Nov 1, 2026".
const PRESERVE_MONTHS = [
  'January', 'February', 'March', 'April', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
  'Jan', 'Feb', 'Mar', 'Apr', 'Jun', 'Jul', 'Aug', 'Sep', 'Sept', 'Oct', 'Nov', 'Dec',
];
const PRESERVE_DAYS = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
  'Mon', 'Tue', 'Thu', 'Fri',
];
const PRESERVE_CALENDAR = [...PRESERVE_MONTHS, ...PRESERVE_DAYS];
// These are ordinary words as well ("you may", "sat down", "the sun"), so they
// are restored only where a date puts them: before a number ("May 2027",
// "Sun 12") or, for the days, before a month ("Sun, Nov 1").
const PRESERVE_CALENDAR_IN_DATES = ['May', 'Sat', 'Sun', 'Wed'];
const DATE_CONTEXT = `(?=,?\\s+(?:\\d|(?:${PRESERVE_MONTHS.join('|')})\\b))`;

// Brand / product names that keep their exact mixed-case spelling wherever they
// appear in a sentence (the sentence-case pass would otherwise lowercase them,
// e.g. "managed by Routeit" -> "managed by routeit"). Restored the same way as
// the acronyms above — a case-insensitive whole-word replace with the canonical.
// NOTE: multi-word entries must come after their single-word prefix — the
// restore pass runs in array order, so 'Routeit' fixes "routeit go" to
// "Routeit go" first and 'Routeit Go' then finishes the job.
// Only names that are never ordinary words belong here: the restore is a
// blanket whole-word replace, so "Square", "Toast", "Zoom", "Discover",
// "Slack", "Windows", "Apple" or "React" would capitalise "zoom in", "discover
// more" and the like. Those brands keep their capital only where the text is
// user-entered or opted out of the pass.
const PRESERVE_BRANDS = [
  'Routeit', 'WhatsApp', 'Telegram', 'Meta', 'Claude', 'ChatGPT', 'Zapier', 'Stripe',
  'Google', 'OpenStreetMap', 'Mapbox', 'Baidu', 'Shopify', 'WooCommerce', 'PayPal', 'Venmo', 'Visa',
  'Mastercard', 'Amex', 'UnionPay', 'WeChat', 'Alipay', 'Twilio', 'SendGrid', 'Mailgun', 'MessageBird',
  'Vonage', 'Nexmo', 'GitHub', 'GitLab', 'Microsoft', 'Cloudflare', 'Postgres', 'MongoDB', 'Redis', 'Linux',
  'macOS', 'Android', 'Klarna', 'Quickbooks', 'Salesforce', 'HubSpot', 'JavaScript', 'TypeScript', 'Uber',
  'Lyft', 'DoorDash', 'GrubHub', 'Deliverect', 'Wix', 'BotFather', 'Firebase',
  // Multi-word names, after their single-word prefixes (see the note above).
  'Routeit Go', 'Routeit Driver', 'Google Play', 'Google Maps', 'Google Pay', 'Google Analytics', 'Apple Pay',
  'American Express', 'Diners Club', 'Baidu Maps', 'HERE Maps', 'Google Authenticator', 'Firebase Cloud Messaging',
];

// Places, peoples and languages named in the product's own copy ("Best for
// North America, Europe…", "compliant with Chinese regulations", the language
// picker). Same rule as the brands: nothing that doubles as an ordinary word,
// which is why Turkey, Jordan, Georgia and Polish are absent.
const PRESERVE_PLACES = [
  'Europe', 'Asia', 'Africa', 'Australia', 'Canada', 'China', 'India', 'Japan', 'Germany', 'France', 'Spain',
  'Italy', 'Mexico', 'Brazil', 'Cambodia', 'Myanmar', 'Bangladesh', 'Thailand', 'Vietnam', 'Singapore',
  'Malaysia', 'Indonesia', 'Philippines',
  'European', 'Asian', 'African', 'English', 'Spanish', 'French', 'Italian', 'Portuguese', 'Turkish', 'Russian',
  'German', 'Romanian', 'Chinese', 'Japanese', 'Korean', 'Arabic', 'Hindi', 'Dutch', 'Swedish', 'Hebrew', 'Khmer',
  'North America', 'South America', 'Latin America', 'Central America', 'Southeast Asia', 'Middle East',
  'United States', 'United Kingdom',
];

const PRESERVED = [...PRESERVE_WORDS, ...PRESERVE_CALENDAR, ...PRESERVE_BRANDS, ...PRESERVE_PLACES];

// Built once: this runs for every text node the app renders.
const PRESERVED_PATTERNS: Array<[RegExp, string]> = [
  ...PRESERVED.map((word): [RegExp, string] => [new RegExp(`\\b${word}\\b`, 'gi'), word]),
  ...PLURAL_ACRONYMS.map((word): [RegExp, string] => [new RegExp(`\\b${word}s\\b`, 'gi'), `${word}s`]),
];
const PRESERVED_BY_LOWERCASE = new Map(PRESERVED.map((word) => [word.toLowerCase(), word]));
const CALENDAR_IN_DATES_PATTERNS: Array<[RegExp, string]> = PRESERVE_CALENDAR_IN_DATES.map(
  (word) => [new RegExp(`\\b${word}\\b${DATE_CONTEXT}`, 'gi'), word],
);

const restorePreservedWords = (text: string): string => {
  let result = text;
  for (const [regex, word] of PRESERVED_PATTERNS) {
    result = result.replace(regex, word);
  }
  for (const [regex, word] of CALENDAR_IN_DATES_PATTERNS) {
    result = result.replace(regex, word);
  }
  // The pronoun: "Can I manage…", "I'm", "I'll" — but not the "i" of "i.e.".
  result = result.replace(/(^|[\s(“"‘'])i(?=(?:['’](?:m|ll|ve|d))?(?:$|[\s,!?)])|\.(?:\s|$))/g, '$1I');
  // Currency prefixes from Intl ("US$39.00"); "US" alone is not preserved
  // because the pronoun "us" would be capitalized everywhere.
  return result.replace(/\b(us|ca|au|nz|hk|sg)\$/gi, (match) => match.toUpperCase());
};

const EMAIL = String.raw`[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+`;
const EMAIL_ONLY = new RegExp(`^${EMAIL}$`);

/**
 * Spans that are shown exactly as written, because changing a letter's case
 * changes what they mean:
 *  - web addresses, with or without a scheme ("https://shop.routeit.live/track",
 *    "shop.routeit.live/customer/login") — paths are case-sensitive;
 *  - email addresses (lowercased, as before);
 *  - codes: a hyphen-joined token holding both a letter and a digit — order
 *    numbers, SKUs, plates, postcodes, hex colours, record ids ("LOC-0004",
 *    "#2548AB", "5MB");
 *  - machine keys with underscores ("instant_payout").
 * No lookbehind: Safari before 16.4 cannot parse one and the app would not boot.
 */
const VERBATIM = new RegExp(
  [
    String.raw`(?:https?:\/\/|www\.)[^\s<>"']+`,
    EMAIL,
    String.raw`\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"']*)?`,
    String.raw`\b(?=[A-Za-z0-9-]*[A-Za-z])(?=[A-Za-z0-9-]*\d)[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*\b`,
    // Machine keys shown as data: instant_payout, order_created.
    String.raw`\b[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+\b`,
  ].join('|'),
  'gi',
);

// "e.g. Jane Doe" is one clause, not two sentences.
const ENDS_WITH_ABBREVIATION = /\b(?:e\.g|i\.e|etc|vs)\.\s+$/i;
const EXAMPLE_MARKER = /\be\.g\.(?=\s)/i;
// Quoted text names something exactly — a button ("Click 'Add product'"), what
// the person searched for (No results for “VQ Staff”) — so it is shown as
// written. An apostrophe inside a word ("driver's") never opens a quote: the
// opening mark must follow a space, a bracket or the start of the text.
const QUOTED_TEXT = /(^|[\s(])(['"‘“])([^'"‘’“”\n]{1,48})(?=['"’”](?:$|[\s.,;:!?)]))/g;

const capitalizeSentenceStarts = (lowered: string, startsSentence: boolean): string =>
  // A leading "+ " is an add-action marker ("+ Add variant"), not a word: the
  // label still opens with a capital.
  lowered.replace(/(^\s*(?:\+\s+)?|[.!?]\s+)([a-z])/g, (match, prefix: string, letter: string, offset: number) => {
    const atStart = offset === 0 && !/[.!?]/.test(prefix);
    if (atStart) return startsSentence ? `${prefix}${letter.toUpperCase()}` : match;
    if (ENDS_WITH_ABBREVIATION.test(lowered.slice(0, offset + prefix.length))) return match;
    return `${prefix}${letter.toUpperCase()}`;
  });

/** Sentence-case a run of ordinary words (no verbatim span inside it). */
const casePlainText = (text: string, startsSentence: boolean): string => {
  if (!/[A-Za-z]/.test(text)) return text;

  const quotedSpans: Array<[number, number]> = [];
  QUOTED_TEXT.lastIndex = 0;
  let quoted: RegExpExecArray | null;
  while ((quoted = QUOTED_TEXT.exec(text)) !== null) {
    const start = quoted.index + quoted[1].length + quoted[2].length;
    quotedSpans.push([start, start + quoted[3].length]);
  }

  // Every step below keeps the text's length, so the quoted spans can be put
  // back by position at the end.
  let cased = restorePreservedWords(capitalizeSentenceStarts(text.toLowerCase(), startsSentence));
  for (const [start, end] of quotedSpans) {
    cased = cased.slice(0, start) + text.slice(start, end) + cased.slice(end);
  }
  return cased;
};

const verbatimSpan = (span: string): string => {
  if (EMAIL_ONLY.test(span)) return span.toLowerCase();
  // "2fa" / "b2b" are codes by shape but have a canonical spelling.
  return PRESERVED_BY_LOWERCASE.get(span.toLowerCase()) ?? span;
};

/**
 * `continuesSentence`: the text carries on from text before it in the same
 * element (React renders `{n} plan{s} only` as four text nodes), so its first
 * letter is mid-sentence and must not be capitalized — that produced
 * "2 Plans Only" and "Customer Or Driver portal".
 */
export const toSentenceCase = (value: string, continuesSentence = false): string => {
  if (!/[A-Za-z]/.test(value)) return value;

  // What follows "e.g." is an example value — a name, an address, a code — and
  // is shown as written ("e.g. Jane Doe", not "E.g. Jane doe").
  const example = EXAMPLE_MARKER.exec(value);
  if (example) {
    const head = value.slice(0, example.index);
    const tail = value.slice(example.index);
    const opensText = !continuesSentence && !/[A-Za-z0-9]/.test(head);
    return toSentenceCase(head, continuesSentence) + (opensText ? tail.charAt(0).toUpperCase() + tail.slice(1) : tail);
  }

  let result = '';
  let lastEnd = 0;
  let startsSentence = !continuesSentence;
  for (const match of value.matchAll(VERBATIM)) {
    const index = match.index ?? 0;
    const before = value.slice(lastEnd, index);
    result += casePlainText(before, startsSentence) + verbatimSpan(match[0]);
    // Whatever follows a verbatim span is mid-sentence until a full stop says otherwise.
    startsSentence = false;
    lastEnd = index + match[0].length;
  }
  return result + casePlainText(value.slice(lastEnd), startsSentence);
};
