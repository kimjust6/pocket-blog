import { defineStore } from 'pinia';
import {
    IMAGE_SIZES,
    createListSnapshot,
    fetchPostsApi,
    fetchMoreHomePostsApi,
    getListCacheKey,
    preloadImage,
    readJsonScript,
    setBoundedCache,
} from '../services/blogService';

export const useFeedStore = defineStore('feed', () => {
    const listCache = new Map();
    const pendingListRequests = new Map();
    let initialPayload = readJsonScript('initial-route-data', null);
    let resolvedRoutePayload = null;

    function consumeInitialPayload(expectedType, matcher) {
        if (!initialPayload || initialPayload.type !== expectedType) return null;
        if (matcher && !matcher(initialPayload)) return null;
        const consumed = initialPayload;
        initialPayload = null;
        return consumed;
    }

    function peekInitialPayload() {
        return initialPayload;
    }

    function seedFromInitial(routeLocation) {
        if (!initialPayload || !routeLocation || initialPayload.type !== 'posts-list') return;
        const section = initialPayload.isHomepage
            ? 'home'
            : initialPayload.isClimbing
              ? 'climbing'
              : 'blog';
        const key = getListCacheKey(section, routeLocation.query);
        if (!listCache.has(key)) {
            setBoundedCache(listCache, key, createListSnapshot(section, initialPayload), 25);
        }
    }

    function consumeResolvedPayload(fullPath) {
        if (!resolvedRoutePayload || resolvedRoutePayload.fullPath !== fullPath) return null;
        const consumed = resolvedRoutePayload;
        resolvedRoutePayload = null;
        return consumed;
    }

    async function fetchPosts(section, query = {}, signal) {
        const key = getListCacheKey(section, query);
        if (listCache.has(key)) {
            return listCache.get(key);
        }
        if (pendingListRequests.has(key)) {
            return pendingListRequests.get(key);
        }
        const requestPromise = fetchPostsApi(section, query, signal)
            .then(({ snapshot }) => {
                setBoundedCache(listCache, key, snapshot, 25);
                return snapshot;
            })
            .finally(() => {
                pendingListRequests.delete(key);
            });
        pendingListRequests.set(key, requestPromise);
        return requestPromise;
    }

    async function loadMoreHome(currentSnapshot, query = {}, signal) {
        const nextPage = (currentSnapshot.infinitePage || 1) + 1;
        const activeQ = currentSnapshot.data?.rawQuery || '';
        const json = await fetchMoreHomePostsApi(nextPage, activeQ, signal);
        if (!json) {
            return { items: [], nextPage, hasMore: false };
        }
        const pageItems = [
            ...(json.heroPost ? [json.heroPost] : []),
            ...(Array.isArray(json.gridPosts) ? json.gridPosts : []),
        ];
        const hasMore = pageItems.length > 0 && (json.currentPage || nextPage) < (json.totalPages || 1);
        const key = getListCacheKey('home', query);
        return { items: pageItems, nextPage, hasMore, cacheKey: key };
    }

    function updateCachedSnapshot(key, snapshot) {
        if (listCache.has(key)) {
            setBoundedCache(listCache, key, snapshot, 25);
        }
    }

    async function prefetchRoute(to, from, signal) {
        resolvedRoutePayload = null;
        const section = to.name === 'home' ? 'home' : to.name === 'climbing-list' ? 'climbing' : 'blog';
        const entry = await fetchPosts(section, to.query, signal);
        if (signal?.aborted) return null;

        resolvedRoutePayload = {
            fullPath: to.fullPath,
            type: 'posts-list',
            entry,
        };

        const fromId = from?.params?.id ? String(from.params.id) : null;
        const d = entry.data || {};
        const candidates = [d.heroPost, ...(d.gridPosts || []), ...(entry.extraPosts || [])].filter(Boolean);
        const matchingCard = fromId ? candidates.find((c) => String(c.id) === fromId) : null;
        const targetCard = matchingCard || d.heroPost || d.gridPosts?.[0];
        const isHeroCard = targetCard && targetCard === d.heroPost;
        const imgUrl = targetCard ? (isHeroCard ? targetCard.heroImageUrl : targetCard.gridImageUrl) : null;
        const imgSrcset = targetCard?.imageSrcset || null;
        const imgSizes = imgSrcset ? (isHeroCard ? IMAGE_SIZES.hero : IMAGE_SIZES.grid) : null;
        if (imgUrl) {
            preloadImage(imgUrl, 160, imgSrcset, imgSizes);
        }
        return null;
    }

    return {
        listCache,
        consumeInitialPayload,
        peekInitialPayload,
        seedFromInitial,
        consumeResolvedPayload,
        fetchPosts,
        loadMoreHome,
        updateCachedSnapshot,
        prefetchRoute,
    };
});
