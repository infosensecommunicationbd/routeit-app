// Generate the Help Center seed JSON from our user-facing help articles.
//
// Reads docs/help-center/<audience>/<slug>.md — articles written for the
// people who use the product (store owners and staff, drivers, customers) —
// and writes one JSON artifact that the backend HelpCenterDocumentsSeeder and
// the refresh migration load. The developer documentation in docs/modules/**
// is NOT published: it describes the app's internals and stays in the repo.
//
// Each article starts with a small front-matter block:
//
//   ---
//   title: Create an order
//   category: Orders
//   order: 1
//   summary: One sentence that appears on the article card.
//   ---
//
// `category` must be one of CATEGORIES below (the list also fixes the order the
// categories are shown in). `order` places the article inside its category.
//
// Usage:
//   node scripts/buildHelpCenterSeed.mjs            # default out path
//   node scripts/buildHelpCenterSeed.mjs --out=...  # custom path
//
// Re-running is safe: it only regenerates the JSON. The backend seeder
// inserts missing slugs only; the refresh migration updates articles nobody
// has edited and removes unedited articles that are no longer in the source.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, resolve, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const DOCS_ROOT = join(REPO_ROOT, 'docs', 'help-center');

// Display order of the categories. An article's sort_order is
// (position in this list + 1) * 100 + its own `order`, so the public list can
// show the categories in this order and the articles inside each one in theirs.
const CATEGORIES = [
  'Getting started',
  'Orders',
  'Deliveries and dispatch',
  'Drivers',
  'Customers',
  'Inventory',
  'Printing',
  'Payments and wallet',
  'Settings and team',
  'Driver app and portal',
  'Customer app and portal',
  'Order tracking',
  'Account and privacy',
];

const outArg = process.argv.find((a) => a.startsWith('--out='));
const OUT_PATH = outArg
  ? resolve(process.cwd(), outArg.slice('--out='.length))
  : resolve(REPO_ROOT, '..', 'routeit-api', 'database', 'seed-data', 'help-center.json');

/** Replace internal markdown links `[text](relative-or-source)` with just
 *  their text, leaving external (http/https/mailto) links intact. */
function stripInternalLinks(md) {
  return md.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (whole, text, url) => {
    const u = url.trim().toLowerCase();
    if (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('mailto:')) {
      return whole; // keep external links
    }
    return text; // drop internal/source-file href, keep the label
  });
}

// Sections that are pure implementation / attack-surface disclosure and
// must NOT be published. They list internal routes + auth guards, the
// source-file tree, the private API surface (endpoints + headers + tokens),
// internal client logic, and dev caveats that sometimes admit weak/stub
// security. The user-facing articles have no such sections, so this finds
// nothing to drop in them — it stays as a guard in case a developer-style
// section ever finds its way into docs/help-center.
const DROP_SECTIONS = [
  'Route(s)',
  'Components used',
  'Data & API',
  'State & interactions',
  'Notes',
  'File map',
];

/** Remove whole `## <title>` sections (heading through the next `## ` / EOF). */
function dropSections(md, titles) {
  const escaped = titles.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const startRe = new RegExp(`^##\\s+(?:${escaped.join('|')})\\s*$`, 'i');
  const lines = md.split('\n');
  const out = [];
  let skipping = false;
  for (const line of lines) {
    if (startRe.test(line)) {
      skipping = true;
      continue;
    }
    if (skipping) {
      // The next H2 ends the dropped section; H3s inside stay dropped.
      if (/^##\s+(?!#)/.test(line)) {
        skipping = false;
        out.push(line);
      }
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}

/**
 * Belt-and-braces redaction of any security-sensitive token that survives
 * into a KEPT section: API endpoints, source-file paths, env vars, internal
 * hostnames, auth/session mechanics (bearer tokens, cookie/header names,
 * actor guards), and request/response SHAPES (API service-method names,
 * `status: '…'` payloads, and known request/response field names). The heavy
 * disclosure lives in DROP_SECTIONS; this only mops up stray mentions so
 * nothing leaks the attack surface.
 */
function redactSecurity(md) {
  let s = md;

  // API endpoints — `VERB /path`
  s = s.replace(/`?\b(?:GET|POST|PUT|PATCH|DELETE)\b\s+\/[A-Za-z0-9_{}:/\-.]+`?/g, '');
  // code spans that are file paths or routes
  s = s.replace(/`[^`]*\.(?:tsx?|css|scss)`/g, '');
  s = s.replace(/`(?:views|services|components|utils|layouts|hooks|app|App)\/[^`]+`/g, '');
  s = s.replace(/`\/[A-Za-z0-9_{}:/\-.]+`/g, '');
  // bare source-file references
  s = s.replace(/\b(?:views|services|components|utils|layouts|hooks)\/[A-Za-z0-9_/.]+/g, '');
  s = s.replace(/\bApp\.tsx\b/g, '');
  s = s.replace(/\b[A-Za-z0-9_]+\.(?:tsx|ts|css|scss)\b/g, '');
  // env vars + import.meta
  s = s.replace(/\bVITE_[A-Z0-9_]+\b/g, '');
  s = s.replace(/import\.meta\.env(?:\.[A-Za-z0-9_]+)?/g, '');
  // internal hosts → neutral noun
  s = s.replace(/https?:\/\/routeit-api\.test(?:\/[A-Za-z0-9_/-]*)?/g, 'the API');
  s = s.replace(/\brouteit-api\.test(?:\/api)?\b/g, 'the API');
  s = s.replace(/\bbackend\.routeit\.live\b/g, 'the API');
  // auth / session mechanics
  s = s.replace(/\bAuthorization:\s*Bearer[^.`\n]*/g, '');
  s = s.replace(/\bBearer\s+<?[A-Za-z0-9_]*>?\b/g, '');
  s = s.replace(/\bX-Tenant-Domain\b/g, '');
  s = s.replace(/\b(?:routeit_sso|sso_token)\b/g, '');
  s = s.replace(/\bActorGuard\b[^.\n]*/g, '');
  s = s.replace(/\bactor:[a-z_,]+/g, '');
  s = s.replace(/\b[Ss]anctum\b/g, '');
  // How a session is carried, in any letter case. The rules above only match
  // "Bearer" with a capital, so a lowercase "(the requester is derived from
  // the bearer token)" slipped through into a public article. Drop the whole
  // parenthetical, then any mention left in running prose.
  s = s.replace(/\s*\([^()]*\bbearer\s+token\b[^()]*\)/gi, '');
  s = s.replace(/\b(?:the\s+)?bearer\s+token\b/gi, 'the sign-in');
  // Where the browser keeps things (token-storage details): say what the
  // reader experiences, not which storage API is used.
  s = s.replace(/\b(?:persisted|stored|saved|kept|cached|remembered)\s+(?:in|to|via)\s+`?(?:localStorage|sessionStorage)`?/gi, 'remembered on this device');
  s = s.replace(/`?\b(?:localStorage|sessionStorage)\b`?/g, 'this device');

  // Request/response SHAPE disclosure surviving into kept sections — these
  // reveal the private API contract the same way an endpoint would. The heavy
  // detail lives in the dropped Data & API section; this scrubs stray inline
  // mentions in Dialogs / Layout / Purpose prose.
  // `VERB .../segment` pseudo-paths the leading-slash endpoint rule above misses
  s = s.replace(/`?\b(?:GET|POST|PUT|PATCH|DELETE)\b\s+\.\.\.\/[A-Za-z0-9_{}:/\-.]+`?/g, '');
  // status: 'x' payload shapes (backticked or bare)
  s = s.replace(/`?\bstatus:\s*'[a-z_]+'`?/gi, '');
  // known request/response field names in code spans
  s = s.replace(/`(?:failure_reason|failure_notes|cancel_reason|driver_id|driver_name|assigned_driver_id|order_ref|tenant_id|per_page|sort_by|sort_dir)`/g, '');
  // API service-method identifiers (camelCase helpers over the order/driver/label API)
  s = s.replace(/`(?:fetch|create|update|delete|mark|bulk|handle)[A-Z][A-Za-z0-9]*`/g, '');

  // tidy artifacts left by removals
  s = s.replace(/`{2,}/g, '');
  // dangling "(see <removed section>)" cross-references
  s = s.replace(/\(see\s+[^)]*(?:Route\(s\)|Components used|Data & API|State & interactions|Notes|File map)[^)]*\)/gi, '');
  // inline "— see Notes" / "see File map and Dialogs" style cross-refs
  s = s.replace(/\s*[—-]?\s*see (?:Notes|File map|State & interactions|Data & API|Components used|Route\(s\))(?:\s+and\s+[A-Za-z& ]+?)?(?=[).,\n])/gi, '');
  s = s.replace(/\(\s*see\s*\)/gi, '');
  s = s.replace(/\(\s*\)/g, '');
  // punctuation left dangling where an inline reference was cut out
  s = s.replace(/,\s*(?:and|or)\s*(?=[.\n])/gi, '');
  s = s.replace(/\s+,/g, ',');
  s = s.replace(/,(?:\s*,)+/g, ',');
  s = s.replace(/,\s*\./g, '.');
  s = s.replace(/\(\s*,\s*/g, '(');
  s = s.replace(/[ \t]{2,}/g, ' ');
  s = s.replace(/ +([,.;:])/g, '$1');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s;
}

/**
 * Developer vocabulary that must never appear in a help article. This is a
 * build-time lint, not a redaction: if a hit survives, the build fails so the
 * article gets rewritten in the reader's words instead of silently mangled.
 */
const DEVELOPER_WORDS = [
  [/`/, 'a code span (backtick)'],
  [/<\/?[A-Za-z][^>]*>/, 'an HTML or JSX tag'],
  [/\b(?:props?|useState|useEffect|localStorage|sessionStorage|className|rawStatus|JSON|endpoint|stub|null|undefined)\b/i, 'developer vocabulary'],
  [/\b(?:Bearer|Authorization|Sanctum|ActorGuard|X-Tenant-Domain|sso_token|routeit_sso)\b/, 'an authentication internal'],
  [/\b(?:GET|POST|PATCH|PUT|DELETE)\s+\//, 'an API call'],
  [/\b[A-Za-z0-9_/]+\.tsx?\b/, 'a source-file name'],
  [/VITE_[A-Z_]+|import\.meta\.env|routeit-api\.test|backend\.routeit\.live/, 'an environment or host name'],
];

function assertUserFacing(slug, text) {
  for (const [re, what] of DEVELOPER_WORDS) {
    const m = text.match(re);
    if (m) {
      throw new Error(`Article "${slug}" contains ${what}: "${m[0]}". Rewrite it in plain words for the reader.`);
    }
  }
}

/** Strip residual markdown for a clean one-line card summary. */
function plainText(md) {
  return md
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split a leading `---` front-matter block off the file. Flat `key: value` lines only. */
function parseFrontMatter(raw, filePath) {
  const text = raw.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) throw new Error(`Missing front matter in ${filePath}`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  return { meta, body: text.slice(m[0].length) };
}

function processFile(audience, filePath) {
  const slug = basename(filePath, '.md');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`Slug must be lowercase words joined by hyphens: ${filePath}`);
  }
  const { meta, body: rawBody } = parseFrontMatter(readFileSync(filePath, 'utf8'), filePath);

  for (const key of ['title', 'category', 'summary', 'order']) {
    if (!meta[key]) throw new Error(`Front matter "${key}" is missing in ${filePath}`);
  }
  const rank = CATEGORIES.indexOf(meta.category);
  if (rank < 0) throw new Error(`Unknown category "${meta.category}" in ${filePath}`);
  const order = Number.parseInt(meta.order, 10);
  if (!Number.isFinite(order) || order < 0 || order > 99) throw new Error(`"order" must be 0-99 in ${filePath}`);

  let body = stripInternalLinks(rawBody);
  // Remove implementation/security-disclosure sections (none expected), then
  // redact any sensitive token that survives into the kept text.
  body = dropSections(body, DROP_SECTIONS);
  body = redactSecurity(body);
  body = body.replace(/\n{3,}/g, '\n\n').trim() + '\n';

  const summary = plainText(meta.summary);
  assertUserFacing(slug, `${meta.title}\n${summary}\n${body}`);

  return {
    slug,
    title: meta.title,
    category: meta.category,
    summary,
    body,
    // Neutral, public-safe label: the article's own folder and slug, never a
    // repository path. The public API does not return it; the admin list does.
    source_path: `help-center/${audience}/${slug}`,
    sort_order: (rank + 1) * 100 + order,
  };
}

function main() {
  if (!existsSync(DOCS_ROOT)) {
    throw new Error(`Help Center source folder not found: ${DOCS_ROOT}`);
  }

  const documents = [];
  const seen = new Map();

  const audiences = readdirSync(DOCS_ROOT)
    .filter((name) => statSync(join(DOCS_ROOT, name)).isDirectory())
    .sort();

  for (const audience of audiences) {
    const dir = join(DOCS_ROOT, audience);
    const files = readdirSync(dir)
      .filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md')
      .sort();
    for (const file of files) {
      const doc = processFile(audience, join(dir, file));
      if (seen.has(doc.slug)) {
        throw new Error(`Duplicate slug "${doc.slug}" (${seen.get(doc.slug)} and ${audience})`);
      }
      seen.set(doc.slug, audience);
      documents.push(doc);
    }
  }

  documents.sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title));
  for (let i = 1; i < documents.length; i++) {
    if (documents[i].sort_order === documents[i - 1].sort_order) {
      console.warn(`! same position: "${documents[i - 1].slug}" and "${documents[i].slug}" (${documents[i].sort_order})`);
    }
  }

  mkdirSync(dirname(OUT_PATH), { recursive: true });
  writeFileSync(OUT_PATH, JSON.stringify(documents, null, 2) + '\n', 'utf8');

  const byCategory = documents.reduce((acc, d) => {
    acc[d.category] = (acc[d.category] || 0) + 1;
    return acc;
  }, {});
  console.log(`Wrote ${documents.length} documents to ${OUT_PATH}`);
  for (const cat of CATEGORIES) {
    if (byCategory[cat]) console.log(`  ${cat}: ${byCategory[cat]}`);
  }
}

main();
