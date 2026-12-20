// Justin Blog Service Worker - Static Asset & Image Caching Only (HTML/Theme is never cached)
const CACHE_VERSION = 'v16';
const STATIC_CACHE = `justin-static-${CACHE_VERSION}`;
const IMAGES_CACHE = `justin-images-${CACHE_VERSION}`;
const MAX_IMAGE_CACHE_ENTRIES = 100;
const IMAGE_CACHE_TRIM_THRESHOLD = 120;

function trimCache(cacheName, maxEntries) {
    caches.open(cacheName).then((cache) => {
        cache.keys().then((keys) => {
            if (keys.length > IMAGE_CACHE_TRIM_THRESHOLD) {
                const excess = keys.slice(0, keys.length - maxEntries);
                Promise.all(excess.map((key) => cache.delete(key))).catch(() => {});
            }
        });
    }).catch(() => {});
}

const PRECACHE_ASSETS = [
    '/site.webmanifest',
    '/icons/favicon.svg',
    '/icons/favicon-32x32.png',
    '/icons/favicon-16x16.png',
    '/icons/apple-touch-icon.png',
    '/icons/icon-192.png'
];

// Install: Pre-cache core static assets
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(STATIC_CACHE).then((cache) => {
            return cache.addAll(PRECACHE_ASSETS).catch((err) => {
                console.warn('Pre-cache error during install:', err);
            });
        }).then(() => self.skipWaiting())
    );
});

// Activate: Clean up all previous cache versions (including any old page caches)
self.addEventListener('activate', (event) => {
    const currentCaches = [STATIC_CACHE, IMAGES_CACHE];
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.map((key) => {
                    if (!currentCaches.includes(key)) {
                        return caches.delete(key);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// Fetch: Only cache immutable static assets and images. Never intercept or cache HTML pages.
self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);

    // Only handle same-origin GET requests
    if (request.method !== 'GET' || url.origin !== self.location.origin) {
        return;
    }

    // Never cache or intercept HTML documents, navigations, or server-rendered pages
    if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
        return; // Pass through directly to network
    }

    // Bypass analytics, auth, webhook, and JSON API routes (allow /api/files/ for images)
    if (
        url.pathname.startsWith('/_/') ||
        url.pathname.startsWith('/clippy/') ||
        (url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/files/')) ||
        url.pathname.includes('/auth-')
    ) {
        return;
    }

    // 1. Immutable Hashed Vite Bundles (/assets/assets/*.js|css) -> Cache-First
    if (url.pathname.startsWith('/assets/assets/') && (url.pathname.endsWith('.css') || url.pathname.endsWith('.js'))) {
        event.respondWith(
            caches.match(request).then((cached) => {
                if (cached) return cached;
                return fetch(request).then((networkResponse) => {
                    if (networkResponse && networkResponse.status === 200) {
                        const responseClone = networkResponse.clone();
                        caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseClone));
                    }
                    return networkResponse;
                });
            })
        );
        return;
    }

    // 2. Mutable Static Assets (non-hashed CSS, JS) -> Stale-While-Revalidate so deploys update cleanly
    if (url.pathname.endsWith('.css') || url.pathname.endsWith('.js')) {
        event.respondWith(
            caches.open(STATIC_CACHE).then((cache) => {
                return cache.match(request).then((cached) => {
                    const networkFetch = fetch(request)
                        .then((networkResponse) => {
                            if (networkResponse && networkResponse.status === 200) {
                                cache.put(request, networkResponse.clone());
                            }
                            return networkResponse;
                        })
                        .catch(() => cached || new Response('Offline', { status: 503, statusText: 'Service Unavailable' }));
                    return cached || networkFetch;
                });
            })
        );
        return;
    }

    // 2. Immutable Static Assets (Fonts, Icons, Manifest) -> Cache-First
    if (
        url.pathname.endsWith('.woff2') ||
        url.pathname.endsWith('.svg') ||
        url.pathname.endsWith('.ico') ||
        url.pathname.endsWith('.webmanifest')
    ) {
        event.respondWith(
            caches.match(request).then((cached) => {
                if (cached) return cached;
                return fetch(request).then((networkResponse) => {
                    if (networkResponse && networkResponse.status === 200) {
                        const responseClone = networkResponse.clone();
                        caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseClone));
                    }
                    return networkResponse;
                });
            })
        );
        return;
    }

    // 2. Images (PocketBase /api/files/* and media) -> Cache-First with Runtime Caching
    if (
        url.pathname.startsWith('/api/files/') ||
        url.pathname.endsWith('.webp') ||
        url.pathname.endsWith('.png') ||
        url.pathname.endsWith('.jpg') ||
        url.pathname.endsWith('.jpeg')
    ) {
        event.respondWith(
            caches.match(request).then((cached) => {
                if (cached) return cached;
                return fetch(request).then((networkResponse) => {
                    if (networkResponse && networkResponse.status === 200) {
                        const responseClone = networkResponse.clone();
                        caches.open(IMAGES_CACHE).then((cache) => {
                            cache.put(request, responseClone).then(() => trimCache(IMAGES_CACHE, MAX_IMAGE_CACHE_ENTRIES));
                        });
                    }
                    return networkResponse;
                });
            })
        );
        return;
    }
});
