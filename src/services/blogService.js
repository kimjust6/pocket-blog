import { fetchJson } from './httpClient';

export const IMAGE_SIZES = {
    hero: '(max-width: 1024px) 100vw, 50vw',
    grid: '(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 350px',
    detail: '(max-width: 1024px) 100vw, 896px',
};

export function readJsonScript(id, fallback = null) {
    if (typeof document === 'undefined') return fallback;
    const el = document.getElementById(id);
    if (!el) return fallback;
    try {
        return JSON.parse(el.textContent || 'null') || fallback;
    } catch (err) {
        console.error(`Failed to parse #${id}:`, err);
        return fallback;
    }
}

export function isDesktop() {
    return typeof window !== 'undefined' && window.innerWidth >= 1024;
}

export function safeDecodePath(val) {
    if (typeof val !== 'string') return '';
    try {
        return decodeURIComponent(val);
    } catch {
        return val;
    }
}

export function preloadImage(url, timeoutMs = 180, srcset = null, sizes = null) {
    if (!url || typeof Image === 'undefined') return Promise.resolve();
    return new Promise((resolve) => {
        let settled = false;
        const done = () => {
            if (!settled) {
                settled = true;
                resolve();
            }
        };
        const timer = setTimeout(done, timeoutMs);
        try {
            const img = new Image();
            const finishDecode = () => {
                clearTimeout(timer);
                if (typeof img.decode === 'function') {
                    img.decode().then(done, done);
                } else {
                    done();
                }
            };
            img.onload = finishDecode;
            img.onerror = () => {
                clearTimeout(timer);
                done();
            };
            if (srcset && sizes) {
                img.sizes = sizes;
                img.srcset = srcset;
            }
            img.src = url;
            if (img.complete) finishDecode();
        } catch {
            clearTimeout(timer);
            done();
        }
    });
}

export function setBoundedCache(cache, key, value, maxSize) {
    if (!key) return;
    if (cache.has(key)) cache.delete(key);
    cache.set(key, value);
    while (cache.size > maxSize) {
        const oldestKey = cache.keys().next().value;
        cache.delete(oldestKey);
    }
}

export function getListCacheKey(section, query = {}) {
    const params = new URLSearchParams();
    params.set('section', section);
    if (query?.page) params.set('page', String(query.page));
    if (query?.query) params.set('query', String(query.query));
    if (query?.climbType) params.set('climbType', String(query.climbType));
    return params.toString();
}

export function createListSnapshot(section, data) {
    return {
        data,
        extraPosts: [],
        infinitePage: data?.currentPage || 1,
        hasMore: section === 'home' && (data?.currentPage || 1) < (data?.totalPages || 1),
    };
}

export async function fetchPostsApi(section, query = {}, signal) {
    const key = getListCacheKey(section, query);
    const { ok, status, data } = await fetchJson(`/api/posts?${key}`, signal ? { signal } : undefined);
    if (!ok) throw new Error(`HTTP ${status}`);
    return { key, snapshot: createListSnapshot(section, data) };
}

export async function fetchMoreHomePostsApi(page, rawQuery = '', signal) {
    const url = `/api/posts?section=home&page=${page}${rawQuery ? `&query=${encodeURIComponent(rawQuery)}` : ''}`;
    const { ok, data } = await fetchJson(url, signal ? { signal } : undefined);
    return ok ? data : null;
}

export async function fetchSinglePostApi(isClimbing, params = {}, signal) {
    const climbingFlag = !!isClimbing;
    const queryParams = new URLSearchParams();
    queryParams.set('type', climbingFlag ? 'climbing' : 'blog');
    if (params?.title) queryParams.set('title', String(params.title));
    if (params?.id) queryParams.set('id', String(params.id));

    const { ok, data } = await fetchJson(`/api/post?${queryParams.toString()}`, signal ? { signal } : undefined);
    return {
        ok,
        found: !!(ok && data && data.found),
        data,
    };
}

export function applyImageFallback(img) {
    if (typeof window !== 'undefined' && typeof window.__imgFallback === 'function') {
        window.__imgFallback(img);
    }
}
