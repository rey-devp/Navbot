/**
 * Batch 2 — local search engine + result model (Phase 1). Framework-free.
 *
 * SearchResult model (planning):
 * ```
 * {
 *   id, label, type, category, description, keywords, path, score, source
 * }
 * ```
 *
 * - Query normalization; case-insensitive; trim leading/trailing spaces.
 * - Match: label, description, keywords.
 * - Priority (recommended): exact label → prefix label → keyword → description → fuzzy.
 * - Scoring; consistent ordering; dedupe; max result limit.
 * - Batch 1 permission filtering retained; `disabled` ignored; invalid routes ignored.
 * - No network; usable by UI and headless API; testable without browser.
 *
 * @module core/navigation-search
 */

import { isSafeExternalUrl, isValidNavigationPath } from "./navigation-schema.js";
import { hasRequiredPermissions, isFeatureEnabled } from "./navigation-filter.js";
import { filterDisabledItems, flattenNavigation } from "./navigation-tree.js";

/** Minimal result categories (Phase 0). */
export const RESULT_CATEGORY = Object.freeze({
  RECENT: "Recent",
  FAVORITES: "Favorites",
  PAGES: "Pages",
  RESOURCES: "Resources",
  COMMANDS: "Commands",
  EXTERNAL_LINKS: "External Links",
});

/** `SearchResult.type`. */
export const RESULT_TYPES = Object.freeze(["page", "external", "command", "resource", "group"]);

/** Stable category ordering for result grouping (Phase 2/9). */
export const CATEGORY_ORDER = Object.freeze([
  RESULT_CATEGORY.RECENT,
  RESULT_CATEGORY.FAVORITES,
  RESULT_CATEGORY.PAGES,
  RESULT_CATEGORY.RESOURCES,
  RESULT_CATEGORY.COMMANDS,
  RESULT_CATEGORY.EXTERNAL_LINKS,
]);

/** Default max result limit (Phase 1/9). */
export const DEFAULT_MAX_RESULTS = 50;

/**
 * @typedef {Object} SearchResult
 * @property {string} id
 * @property {string} label
 * @property {string} type page|external|command|resource|group
 * @property {string} category
 * @property {string} [description]
 * @property {string[]} [keywords]
 * @property {string} [path]
 * @property {string} [url]
 * @property {number} score
 * @property {string} source local|remote|recent|favorite|command|resource|contextual
 * @property {string[]} [permissions]
 * @property {string} [featureFlag]
 * @property {string} [icon]
 * @property {unknown} [command] original command reference (commands only; app-provided; never remote code)
 * @property {{ id: string, label: string, type?: string, path?: string }} [parent] parent resource (Phase 8)
 * @property {import("./navigation-schema.js").NavItem} [item] original navigation item
 */

/** Normalize a query: trim + lowercase + collapse inner whitespace. */
export function normalizeQuery(query) {
  return String(query ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function norm(text) {
  return normalizeQuery(text);
}

/** Simple fuzzy match: every query char appears in order (subsequence). */
export function isFuzzyMatch(text, query) {
  const t = norm(text);
  const q = norm(query);
  if (q === "") return true;
  if (t === "") return false;
  let ti = 0;
  for (let qi = 0; qi < q.length; qi++) {
    const ch = q[qi];
    if (ch === " ") continue;
    ti = t.indexOf(ch, ti);
    if (ti === -1) return false;
    ti += 1;
  }
  return true;
}

/**
 * Match a single normalized field against query → match kind + raw score.
 * `kind` precedence: exact(4) > prefix(3) > contains(2) > fuzzy(1) > none(0).
 */
function fieldMatch(field, query) {
  const f = norm(field);
  if (f === "" || query === "") return { kind: "none", score: 0 };
  if (f === query) return { kind: "exact", score: 4 };
  if (f.startsWith(query)) return { kind: "prefix", score: 3 };
  if (f.includes(query)) return { kind: "contains", score: 2 };
  if (isFuzzyMatch(f, query)) return { kind: "fuzzy", score: 1 };
  return { kind: "none", score: 0 };
}

// Scoring weights mapping match-kind + field → numeric score (recommended priority).
// exact label(100) > prefix label(80) > keyword(60) > description(40) > fuzzy(20).
function scoreResult(item, query) {
  if (query === "") return 1; // empty query: stable, keep order; recent/favorites/main handled by caller

  const labelMatch = fieldMatch(item.label, query);
  if (labelMatch.kind === "exact") return 100;
  if (labelMatch.kind === "prefix") return 80;

  // keyword match → 60 (keyword field; exact keyword outranks partial)
  const keywords = Array.isArray(item.keywords) ? item.keywords : [];
  let keywordScore = 0;
  for (const kw of keywords) {
    const k = norm(kw);
    if (k === query) keywordScore = Math.max(keywordScore, 60);
    else if (k.includes(query) || isFuzzyMatch(k, query)) keywordScore = Math.max(keywordScore, 55);
  }
  if (keywordScore > 0) return keywordScore;

  // description match → 40
  const descMatch = fieldMatch(item.description ?? "", query);
  if (descMatch.kind !== "none") return 40;

  // fuzzy match on label (incl. label-contains not prefix/exact) → 20
  if (labelMatch.kind === "fuzzy" || labelMatch.kind === "contains") return 20;

  return 0;
}

/** Does an item have a route/action that can actually be invoked? (Phase 1 ignore invalid route) */
export function hasValidRoute(item) {
  if (item.type === "command") return true;
  if (item.type === "external") return isSafeExternalUrl(item.url ?? item.path);
  if (item.type === "page") return isValidNavigationPath(item.path);
  if (item.type === "resource")
    return isValidNavigationPath(item.path) || isSafeExternalUrl(item.url);
  // groups are not selectable results; unknown types need an explicit safe target
  return isValidNavigationPath(item.path) || isSafeExternalUrl(item.url);
}

function passesPermission(item, userContext) {
  return hasRequiredPermissions(item, userContext) && isFeatureEnabled(item, userContext);
}

/** Map a navigation item to a SearchResult. Returns null if not selectable. */
function navItemToResult(item, { userContext, source, category, parent }) {
  if (item.disabled === true) return null;
  if (!passesPermission(item, userContext)) return null;
  if (item.type === "group") return null; // groups are containers, not results
  if (!hasValidRoute(item)) return null;

  const isExternal = item.type === "external";
  return {
    id: item.id,
    label: item.label,
    type: isExternal ? "external" : "page",
    category: category ?? (isExternal ? RESULT_CATEGORY.EXTERNAL_LINKS : RESULT_CATEGORY.PAGES),
    description: item.description,
    keywords: Array.isArray(item.keywords) ? item.keywords : undefined,
    path: item.path,
    url: isExternal ? item.url : undefined,
    score: 0,
    source: source ?? "local",
    permissions: item.permissions,
    featureFlag: item.featureFlag,
    icon: item.icon,
    parent,
    item,
  };
}

/**
 * Build a flat searchable pool from nested navigation (Batch 1 schema).
 * Disabled removed; invalid routes removed; permission filtered.
 * @param {import("./navigation-schema.js").NavItem[]} items
 * @param {import("./navigation-schema.js").NavbotUserContext} [userContext]
 * @param {{ source?: string, category?: string, parent?: any }} [opts]
 * @returns {SearchResult[]}
 */
export function buildSearchablePool(items, userContext = {}, opts = {}) {
  const enabled = filterDisabledItems(items ?? []);
  // NOTE: we filter permission per-leaf here (not via filterNavigationByPermissions)
  // so groups don't drop contextual children incorrectly; explicit check below.
  const flat = flattenNavigation(enabled);
  /** @type {SearchResult[]} */
  const pool = [];
  for (const item of flat) {
    const result = navItemToResult(item, {
      userContext,
      source: opts.source,
      category: opts.category,
      parent: opts.parent,
    });
    if (result) pool.push(result);
  }
  return pool;
}

/**
 * Dedupe results. Key: `id`. First occurrence wins; stable. (Same label from
 * different sources must have unique ids — Phase 1.)
 * @param {SearchResult[]} results
 */
export function dedupeResults(results) {
  const seen = new Set();
  const out = [];
  for (const r of results) {
    const key = r.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

/** Stable sort: score desc, then label asc, then id asc. */
export function sortResults(results) {
  return [...results].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const la = a.label.localeCompare(b.label);
    if (la !== 0) return la;
    return String(a.id).localeCompare(String(b.id));
  });
}

/**
 * Group results by category. Group order = CATEGORY_ORDER then first-seen;
 * results within a group keep sorted order. Empty groups removed.
 * @param {SearchResult[]} results
 * @returns {{ category: string, results: SearchResult[] }[]}
 */
export function groupResultsByCategory(results) {
  /** @type {Map<string, SearchResult[]>} */
  const map = new Map();
  for (const r of results) {
    const list = map.get(r.category) ?? [];
    list.push(r);
    map.set(r.category, list);
  }
  const order = [...CATEGORY_ORDER, ...[...map.keys()].filter((k) => !CATEGORY_ORDER.includes(k))];
  const groups = [];
  for (const category of order) {
    const list = map.get(category);
    if (list && list.length > 0) groups.push({ category, results: list });
  }
  return groups;
}

/**
 * Local search over a pre-built pool. No network. Returns scored, deduped,
 * sorted, limited results. Empty query → all pool (caller adds recent/favorites/main).
 *
 * @param {SearchResult[]} pool
 * @param {string} query
 * @param {{ maxResults?: number }} [opts]
 * @returns {SearchResult[]}
 */
export function searchPool(pool, query, opts = {}) {
  const maxResults = opts.maxResults ?? DEFAULT_MAX_RESULTS;
  const q = normalizeQuery(query);
  if (q === "") {
    // empty query → pool order preserved (consistent), deduped, limited
    return dedupeResults(pool).slice(0, maxResults);
  }
  const scored = [];
  for (const item of pool) {
    const score = scoreResult(item, q);
    if (score <= 0) continue;
    scored.push({ ...item, score });
  }
  return sortResults(dedupeResults(scored)).slice(0, maxResults);
}

/**
 * Convenience: search nested navigation items directly (Batch 1 schema).
 * @param {import("./navigation-schema.js").NavItem[]} items
 * @param {string} query
 * @param {{ userContext?: import("./navigation-schema.js").NavbotUserContext, maxResults?: number, source?: string }} [opts]
 * @returns {SearchResult[]}
 */
export function searchNavigation(items, query, opts = {}) {
  const pool = buildSearchablePool(items, opts.userContext ?? {}, { source: opts.source });
  return searchPool(pool, query, { maxResults: opts.maxResults });
}

/**
 * Headless + UI search entry. Empty query → recent + favorites + main pool.
 * `extraPools` are merged (e.g. commands, resources, contextual); dedupe + sort + limit applied.
 *
 * @param {Object} args
 * @param {SearchResult[]} args.main main local pool
 * @param {string} args.query
 * @param {SearchResult[]} [args.recent]
 * @param {SearchResult[]} [args.favorites]
 * @param {SearchResult[]} [args.extra] extra pools (commands/resources/contextual/remote)
 * @param {number} [args.maxResults]
 * @returns {SearchResult[]}
 */
export function searchAll(args) {
  const {
    main,
    query,
    recent = [],
    favorites = [],
    extra = [],
    maxResults = DEFAULT_MAX_RESULTS,
  } = args;
  const q = normalizeQuery(query);

  if (q === "") {
    // Empty query: recent + favorites + main (deduped; order preserved; recent/favorites first).
    return dedupeResults([...recent, ...favorites, ...main, ...extra]).slice(0, maxResults);
  }

  const pool = [...main, ...recent, ...favorites, ...extra];
  const scored = [];
  for (const item of pool) {
    const score = scoreResult(item, q);
    if (score <= 0) continue;
    scored.push({ ...item, score });
  }
  return sortResults(dedupeResults(scored)).slice(0, maxResults);
}

/**
 * Count matches hidden purely by permission (for "no-permission" state, Phase 9).
 * @param {import("./navigation-schema.js").NavItem[]} items
 * @param {string} query
 * @param {import("./navigation-schema.js").NavbotUserContext} userContext
 */
export function countPermissionFilteredOut(items, query, userContext = {}) {
  const q = normalizeQuery(query);
  let count = 0;
  for (const item of flattenNavigation(filterDisabledItems(items ?? []))) {
    if (item.type === "group") continue;
    if (!hasValidRoute(item)) continue;
    const score = scoreResult(item, q);
    if (q !== "" && score <= 0) continue;
    if (!passesPermission(item, userContext)) count++;
  }
  return count;
}

// re-export matching primitives for tests/headless use
export { fieldMatch as matchField };
