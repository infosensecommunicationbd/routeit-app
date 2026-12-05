/*
 * Text people typed — names, emails, licence plates, vehicle makes and models,
 * addresses, codes, notes — reaches the screen exactly as it was entered
 * (docs/DEVELOPMENT_RULES.md: proper nouns keep their capitals, user data is never
 * case-transformed).
 *
 * Why this exists: the runtime sentence-case pass in App.tsx rewrites every
 * text node, and a DOM text node can't say whether it came from a string
 * literal or from the API. Surfaces that show a name had to opt out one by one
 * with `data-no-sentence-case`, and every surface that hadn't — the customers
 * list, the driver header, the vehicle line, the "verified by" banner — showed
 * "Test Customer" as "Test customer" and the plate "DC4521" as "Dc4521".
 *
 * So user data is recognised by where it came from instead: every API
 * envelope (services/http.ts `parseApiEnvelope`) and the stored session are
 * read once, the values of user-entered fields are remembered here, and the
 * pass leaves any span of text matching one of them exactly as it is. Static
 * UI strings carry none of these values, so they are still sentence-cased.
 */

/**
 * Field names whose values a person typed, matched against the raw API key as
 * a suffix (snake_case or camelCase): `name`, `first_name`, `verified_by_name`,
 * `vehicle_plate`, `make`, `model`, `home_address`, `coupon_code`, `tags`…
 * `message`, `label`, `title` and `description` are left out on purpose —
 * those are mostly written by the server, which the pass should still tidy.
 */
const USER_ENTERED_KEY = new RegExp(
  '(?:name|email|plate|make|model|brand|colou?r|address|street|line_?\\d|city|state|province|region|country'
  + '|postal_?code|post_?code|zip(?:_?code)?|company|business|notes?|instructions?|comments?|reason|review'
  + '|feedback|bio|tags?|number|reference|ref|code|sku|tracking(?:_?(?:id|code))?'
  // What a person wrote in a chat, a ticket or a review, and who wrote it.
  + '|content|subject|author)$',
  'i',
);

/**
 * A surname on its own is never shown mid-sentence — the full `name` is, and
 * that is remembered separately — so the bare `last_name` is left out. Kept
 * in, a surname that is also a UI word ("Driver", "Customer") would hold its
 * capital inside static text: "Step 3 · Driver account".
 */
const SURNAME_KEY = /(?:last|family)_?name$|surname$/i;

/** Long enough to cover a typed note, short enough to skip pasted documents. */
const MAX_VALUE_LENGTH = 500;
/** The registry is per page load; the oldest values give way past this. */
const MAX_ENTRIES = 10000;
/** Walk limits so a pathological payload can't stall a response. */
const MAX_DEPTH = 12;
const MAX_NODES = 50000;

const WORD_CHAR = /[\p{L}\p{N}]/u;
const HAS_UPPERCASE = /\p{Lu}/u;

/** Every remembered value, oldest first (Set keeps insertion order). */
const known = new Set<string>();
/** Values indexed by their first two characters, longest first, so a scan
 *  only compares the few values that can start at a given position. */
const byPrefix = new Map<string, string[]>();

const isWordChar = (ch: string | undefined): boolean => !!ch && WORD_CHAR.test(ch);

function forget(value: string): void {
  known.delete(value);
  const prefix = value.slice(0, 2);
  const list = byPrefix.get(prefix);
  if (!list) return;
  const index = list.indexOf(value);
  if (index >= 0) list.splice(index, 1);
  if (list.length === 0) byPrefix.delete(prefix);
}

function remember(raw: string): void {
  const value = raw.trim();
  if (value.length < 2 || value.length > MAX_VALUE_LENGTH) return;
  // Only a value with a capital can be damaged by lowercasing; an all-lowercase
  // one is left to the pass, which at most capitalises a sentence's first letter.
  if (!HAS_UPPERCASE.test(value)) return;
  if (known.has(value)) return;

  known.add(value);
  const prefix = value.slice(0, 2);
  const list = byPrefix.get(prefix) ?? [];
  const at = list.findIndex((existing) => existing.length < value.length);
  if (at < 0) list.push(value); else list.splice(at, 0, value);
  byPrefix.set(prefix, list);

  if (known.size > MAX_ENTRIES) {
    const oldest = known.values().next().value;
    if (oldest !== undefined) forget(oldest);
  }
}

/**
 * Values whose KEY alone is too general to trust (`label`, `title`, `body`,
 * `description` are mostly server-written static text), but whose surrounding
 * object says what they are:
 *
 *  - a saved address's `label` ("CQ Home") is typed by the person;
 *  - a notification or an activity row is a sentence the server composed
 *    AROUND user data ("Placed by M2 Import Three.", "Delivery to Casey
 *    Nguyen"). The server already writes these in sentence case; running the
 *    pass over them only lowercased the names inside.
 */
function rememberByShape(obj: Record<string, unknown>): void {
  const text = (key: string): string | null => (typeof obj[key] === 'string' ? (obj[key] as string) : null);

  const label = text('label');
  if (label && ('street' in obj || 'latitude' in obj || 'lat' in obj || 'city' in obj || 'postal_code' in obj)) {
    remember(label);
  }

  const title = text('title');
  const isEventRow = title !== null
    && ('read_at' in obj || 'type' in obj || 'event' in obj)
    && (text('body') !== null || text('description') !== null || 'read_at' in obj);
  if (isEventRow) {
    remember(title);
    const body = text('body');
    if (body) remember(body);
    const description = text('description');
    if (description) remember(description);
  }
}

/**
 * Remember the user-entered values in an API payload (or any JSON-shaped
 * object, such as the stored auth session). Safe to call with anything.
 */
export function rememberUserEnteredText(payload: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    if (depth > MAX_DEPTH || nodes > MAX_NODES || node === null || typeof node !== 'object') return;
    nodes += 1;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    rememberByShape(node as Record<string, unknown>);
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (typeof value === 'string') {
        if (USER_ENTERED_KEY.test(key) && !SURNAME_KEY.test(key)) remember(value);
      } else if (Array.isArray(value) && USER_ENTERED_KEY.test(key)) {
        for (const item of value) {
          if (typeof item === 'string') remember(item); else walk(item, depth + 1);
        }
      } else if (value !== null && typeof value === 'object') {
        walk(value, depth + 1);
      }
    }
  };
  try {
    walk(payload, 0);
  } catch {
    // A malformed payload must never break the response that carried it.
  }
}

export interface TextSpan {
  text: string;
  /** True for a remembered user-entered value, to be shown as-is. */
  userEntered: boolean;
}

/**
 * Split `text` into user-entered spans and the text around them, or return
 * null when it holds no remembered value (the common case, kept cheap). A
 * value only matches on word boundaries, so "Ann" never claims "Annual".
 */
export function splitUserEnteredText(text: string): TextSpan[] | null {
  if (byPrefix.size === 0 || text.length < 2) return null;

  const spans: TextSpan[] = [];
  let plainStart = 0;
  let i = 0;
  while (i < text.length - 1) {
    const atBoundary = i === 0 || !isWordChar(text[i - 1]) || !isWordChar(text[i]);
    const candidates = atBoundary ? byPrefix.get(text.slice(i, i + 2)) : undefined;
    const match = candidates?.find((value) => {
      if (!text.startsWith(value, i)) return false;
      const end = i + value.length;
      return end === text.length || !isWordChar(text[end]) || !isWordChar(value[value.length - 1]);
    });
    if (!match) {
      i += 1;
      continue;
    }
    if (i > plainStart) spans.push({ text: text.slice(plainStart, i), userEntered: false });
    spans.push({ text: match, userEntered: true });
    i += match.length;
    plainStart = i;
  }

  if (spans.length === 0) return null;
  if (plainStart < text.length) spans.push({ text: text.slice(plainStart), userEntered: false });
  return spans;
}
