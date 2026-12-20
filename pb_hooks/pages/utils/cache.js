const memoryCache = new Map();

/**
 * Return a cached value if present and unexpired; otherwise compute, store, and return it.
 * @param {string} key
 * @param {number} ttlMs
 * @param {Function} computeFn
 * @returns {*}
 */
function getCachedOrCompute(key, ttlMs, computeFn) {
    const now = Date.now();
    const entry = memoryCache.get(key);
    if (entry && now - entry.ts < ttlMs) {
        return entry.value;
    }
    const value = computeFn();
    memoryCache.set(key, { value, ts: now });
    return value;
}

/**
 * Invalidate all cached entries whose keys start with `prefix` (or clear all when omitted).
 * @param {string} [prefix]
 */
function invalidateCache(prefix = "") {
    if (!prefix) {
        memoryCache.clear();
        return;
    }
    for (const key of memoryCache.keys()) {
        if (key.startsWith(prefix)) {
            memoryCache.delete(key);
        }
    }
}

module.exports = {
    getCachedOrCompute,
    invalidateCache,
};
