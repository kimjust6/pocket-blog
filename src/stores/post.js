import { defineStore } from 'pinia';
import {
    IMAGE_SIZES,
    fetchSinglePostApi,
    preloadImage,
    safeDecodePath,
    setBoundedCache,
} from '../services/blogService';
import { useFeedStore } from './feed';

export const usePostStore = defineStore('post', () => {
    const postCache = new Map();
    let resolvedRoutePayload = null;

    function seedFromInitial() {
        const feedStore = useFeedStore();
        const initial = feedStore.peekInitialPayload();
        if (initial && initial.type === 'post-detail' && initial.post?.id) {
            const climbingFlag = !!initial.post.isClimbing;
            const entry = { ok: true, found: true, data: initial };
            setBoundedCache(postCache, `post:${climbingFlag}:id:${initial.post.id}`, entry, 50);
        }
    }

    function consumeResolvedPayload(fullPath) {
        if (!resolvedRoutePayload || resolvedRoutePayload.fullPath !== fullPath) return null;
        const consumed = resolvedRoutePayload;
        resolvedRoutePayload = null;
        return consumed;
    }

    async function fetchSinglePost(isClimbing, params = {}, signal) {
        const climbingFlag = !!isClimbing;
        const idKey = params?.id ? `post:${climbingFlag}:id:${String(params.id)}` : null;
        const titleKey = params?.title ? `post:${climbingFlag}:title:${String(params.title)}` : null;
        const cached = (idKey && postCache.get(idKey)) || (!idKey && titleKey && postCache.get(titleKey));
        if (cached) return cached;

        const entry = await fetchSinglePostApi(climbingFlag, params, signal);
        if (entry.found && entry.data?.post?.id) {
            setBoundedCache(postCache, `post:${climbingFlag}:id:${entry.data.post.id}`, entry, 50);
            if (!idKey && titleKey) {
                setBoundedCache(postCache, titleKey, entry, 50);
            }
        }
        return entry;
    }

    async function prefetchRoute(to, signal) {
        resolvedRoutePayload = null;
        const isClimbing = String(to.name || '').startsWith('climbing');
        const entry = await fetchSinglePost(isClimbing, to.params, signal);
        if (signal?.aborted) return null;

        if (
            entry.found &&
            entry.data?.canonicalPath &&
            safeDecodePath(to.path) !== safeDecodePath(entry.data.canonicalPath)
        ) {
            return entry.data.canonicalPath;
        }

        resolvedRoutePayload = {
            fullPath: to.fullPath,
            type: 'post-detail',
            entry,
        };

        if (entry.found && entry.data?.post?.imageUrl) {
            const postSrcset = entry.data.post.imageSrcset || null;
            await preloadImage(
                entry.data.post.imageUrl,
                200,
                postSrcset,
                postSrcset ? IMAGE_SIZES.detail : null
            );
        }
        return null;
    }

    return {
        postCache,
        seedFromInitial,
        consumeResolvedPayload,
        fetchSinglePost,
        prefetchRoute,
    };
});
