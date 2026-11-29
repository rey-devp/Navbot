/**
 * Batch 2 — recent pages + favorites local persistence (Phase 4 + Phase 5). Framework-free.
 *
 * - `localStorage`; handles unavailable (SSR / privacy mode) without crash.
 * - Invalid stored data → ignored / cleaned; no crash.
 * - Store minimum metadata; **no sensitive data**. No cloud sync.
 *
 * Recent entry (planning):
 * ```
 * { id, label, path, visitedAt }
 * ```
 *
 * @module core/preference-store
 */

/** Default storage keys (planning API names suggest `my-app.navbot.*`). */
export const DEFAULT_RECENT_STORAGE_KEY = "navbot.recent";
export const DEFAULT_FAVORITES_STORAGE_KEY = "navbot.favorites";
/** Default max recent (Phase 4 API `maxRecentItems={5}`). */
export const DEFAULT_MAX_RECENT_ITEMS = 5;
/** Default max favorites (Phase 5 API `maxFavoriteItems={20}`). */
export const DEFAULT_MAX_FAVORITE_ITEMS = 20;

/**
 * @typedef {Object} RecentEntry
 * @property {string} id
 * @property {string} label
 * @property {string} path
 * @property {number} visitedAt
 */

/**
 * @typedef {Object} FavoriteEntry
 * @property {string} id
 * @property {string} label
 * @property {string} path
 * @property {number} [addedAt]
 */

/** Resolve a `Storage`-like object safely. Returns null when unavailable. */
export function getSafeStorage(storage) {
  try {
    const s = storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
    if (!s || typeof s.getItem !== "function" || typeof s.setItem !== "function") return null;
    // probe (privacy mode may throw)
    const probeKey = "__navbot_probe__";
    s.setItem(probeKey, "1");
    s.removeItem(probeKey);
    return s;
  } catch {
    return null;
  }
}

function readJson(storage, key) {
  const s = getSafeStorage(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(key);
    if (raw == null) return null;
    return JSON.parse(raw);
  } catch {
    return null; // invalid JSON → ignore
  }
}

function writeJson(storage, key, value) {
  const s = getSafeStorage(storage);
  if (!s) return false;
  try {
    s.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // unavailable/full → no crash
  }
}

function removeKey(storage, key) {
  const s = getSafeStorage(storage);
  if (!s) return;
  try {
    s.removeItem(key);
  } catch {
    /* no crash */
  }
}

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim() !== "";
}

/* ---------------- Recent ---------------- */

/** Sanitize a stored recent entry. Returns null if invalid. */
export function sanitizeRecentEntry(entry) {
  if (typeof entry !== "object" || entry === null) return null;
  const e = /** @type {any} */ (entry);
  if (!isNonEmptyString(e.id) || !isNonEmptyString(e.label) || !isNonEmptyString(e.path))
    return null;
  const visitedAt =
    typeof e.visitedAt === "number" && Number.isFinite(e.visitedAt) ? e.visitedAt : 0;
  return { id: e.id, label: e.label, path: e.path, visitedAt };
}

/** Sanitize a stored recent list. Invalid entries dropped; sorted by `visitedAt` desc; deduped by id. */
export function sanitizeRecentList(list, maxRecentItems = DEFAULT_MAX_RECENT_ITEMS) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  /** @type {RecentEntry[]} */
  const out = [];
  for (const raw of list) {
    const e = sanitizeRecentEntry(raw);
    if (!e) continue;
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    out.push(e);
  }
  out.sort((a, b) => b.visitedAt - a.visitedAt);
  return out.slice(0, Math.max(0, maxRecentItems));
}

/** Load recent (safe). */
export function loadRecent(
  storageKey = DEFAULT_RECENT_STORAGE_KEY,
  storage,
  maxRecentItems = DEFAULT_MAX_RECENT_ITEMS,
) {
  return sanitizeRecentList(readJson(storage, storageKey), maxRecentItems);
}

/** Save recent (safe). */
export function saveRecent(
  list,
  storageKey = DEFAULT_RECENT_STORAGE_KEY,
  storage,
  maxRecentItems = DEFAULT_MAX_RECENT_ITEMS,
) {
  const clean = sanitizeRecentList(list, maxRecentItems);
  writeJson(storage, storageKey, clean);
  return clean;
}

/**
 * Add a recent entry. Dedupe by id; move to front; bound `maxRecentItems`; sort by `visitedAt` desc.
 * @param {RecentEntry[]} list @param {Omit<RecentEntry,'visitedAt'> & { visitedAt?: number }} entry
 */
export function addRecent(
  list,
  entry,
  maxRecentItems = DEFAULT_MAX_RECENT_ITEMS,
  now = Date.now(),
) {
  const e = sanitizeRecentEntry({ ...entry, visitedAt: entry.visitedAt ?? now });
  if (!e) return sanitizeRecentList(list, maxRecentItems);
  const without = sanitizeRecentList(list, Number.MAX_SAFE_INTEGER).filter((x) => x.id !== e.id);
  return sanitizeRecentList([e, ...without], maxRecentItems);
}

/** Remove a recent entry by id. */
export function removeRecent(list, id, maxRecentItems = DEFAULT_MAX_RECENT_ITEMS) {
  return sanitizeRecentList(
    (list ?? []).filter((x) => x.id !== id),
    maxRecentItems,
  );
}

/** Clear recent (list + optional storage key). */
export function clearRecent(storageKey = DEFAULT_RECENT_STORAGE_KEY, storage) {
  removeKey(storage, storageKey);
  return [];
}

/* ---------------- Favorites ---------------- */

/** Sanitize a stored favorite entry. */
export function sanitizeFavoriteEntry(entry) {
  if (typeof entry !== "object" || entry === null) return null;
  const e = /** @type {any} */ (entry);
  if (!isNonEmptyString(e.id) || !isNonEmptyString(e.label) || !isNonEmptyString(e.path))
    return null;
  const addedAt =
    typeof e.addedAt === "number" && Number.isFinite(e.addedAt) ? e.addedAt : undefined;
  /** @type {FavoriteEntry} */
  const out = { id: e.id, label: e.label, path: e.path };
  if (addedAt !== undefined) out.addedAt = addedAt;
  return out;
}

/** Sanitize favorite list; dedupe id; bound. */
export function sanitizeFavoriteList(list, maxFavoriteItems = DEFAULT_MAX_FAVORITE_ITEMS) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  /** @type {FavoriteEntry[]} */
  const out = [];
  for (const raw of list) {
    const e = sanitizeFavoriteEntry(raw);
    if (!e) continue;
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    out.push(e);
  }
  return out.slice(0, Math.max(0, maxFavoriteItems));
}

/** Load favorites (safe). */
export function loadFavorites(
  storageKey = DEFAULT_FAVORITES_STORAGE_KEY,
  storage,
  maxFavoriteItems = DEFAULT_MAX_FAVORITE_ITEMS,
) {
  return sanitizeFavoriteList(readJson(storage, storageKey), maxFavoriteItems);
}

/** Save favorites (safe). */
export function saveFavorites(
  list,
  storageKey = DEFAULT_FAVORITES_STORAGE_KEY,
  storage,
  maxFavoriteItems = DEFAULT_MAX_FAVORITE_ITEMS,
) {
  const clean = sanitizeFavoriteList(list, maxFavoriteItems);
  writeJson(storage, storageKey, clean);
  return clean;
}

/** Add a favorite; dedupe id; bound. */
export function addFavorite(
  list,
  entry,
  maxFavoriteItems = DEFAULT_MAX_FAVORITE_ITEMS,
  now = Date.now(),
) {
  const e = sanitizeFavoriteEntry({ ...entry, addedAt: entry.addedAt ?? now });
  if (!e) return sanitizeFavoriteList(list, maxFavoriteItems);
  const without = sanitizeFavoriteList(list, Number.MAX_SAFE_INTEGER).filter((x) => x.id !== e.id);
  return sanitizeFavoriteList([e, ...without], maxFavoriteItems);
}

/** Remove a favorite by id. */
export function removeFavorite(list, id, maxFavoriteItems = DEFAULT_MAX_FAVORITE_ITEMS) {
  return sanitizeFavoriteList(
    (list ?? []).filter((x) => x.id !== id),
    maxFavoriteItems,
  );
}

/** Whether `id` is currently favorite. */
export function isFavorite(list, id) {
  return (list ?? []).some((x) => x.id === id);
}

/** Toggle a favorite. */
export function toggleFavorite(
  list,
  entry,
  maxFavoriteItems = DEFAULT_MAX_FAVORITE_ITEMS,
  now = Date.now(),
) {
  return isFavorite(list, entry.id)
    ? removeFavorite(list, entry.id, maxFavoriteItems)
    : addFavorite(list, entry, maxFavoriteItems, now);
}

/** Clear favorites (list + optional storage key). */
export function clearFavorites(storageKey = DEFAULT_FAVORITES_STORAGE_KEY, storage) {
  removeKey(storage, storageKey);
  return [];
}
