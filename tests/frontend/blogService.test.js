import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import {
    safeDecodePath,
    setBoundedCache,
    getListCacheKey,
    createListSnapshot,
} from '../../src/services/blogService';
import { useFeedStore } from '../../src/stores/feed';
import { usePostStore } from '../../src/stores/post';

describe('blogService & Pinia stores', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        document.body.innerHTML = '';
        vi.restoreAllMocks();
    });

    it('decodes URI paths safely and builds stable cache keys', () => {
        expect(safeDecodePath('/blog/posts/hello%20world/1')).toBe('/blog/posts/hello world/1');
        expect(safeDecodePath('%E0%A4%A')).toBe('%E0%A4%A');
        expect(getListCacheKey('climbing', { page: 2, query: 'v5', climbType: 'Bouldering' })).toBe(
            'section=climbing&page=2&query=v5&climbType=Bouldering'
        );
    });

    it('evicts oldest entries in setBoundedCache', () => {
        const cache = new Map();
        setBoundedCache(cache, 'a', 1, 2);
        setBoundedCache(cache, 'b', 2, 2);
        setBoundedCache(cache, 'c', 3, 2);
        expect(Array.from(cache.keys())).toEqual(['b', 'c']);
    });

    it('seeds and consumes initial payload and caches API responses', async () => {
        const initialScript = document.createElement('script');
        initialScript.id = 'initial-route-data';
        initialScript.type = 'application/json';
        initialScript.textContent = JSON.stringify({
            type: 'posts-list',
            isHomepage: true,
            isClimbing: false,
            currentPage: 1,
            totalPages: 3,
            gridPosts: [],
        });
        document.body.appendChild(initialScript);

        let fetchCount = 0;
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url) => {
                fetchCount++;
                if (String(url).startsWith('/api/posts')) {
                    return {
                        ok: true,
                        status: 200,
                        json: async () => ({ type: 'posts-list', currentPage: 1, totalPages: 2, gridPosts: [{ id: 'p1' }] }),
                    };
                }
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({
                        found: true,
                        canonicalPath: '/blog/posts/hello/p1',
                        post: { id: 'p1', title: 'Hello' },
                    }),
                };
            })
        );

        const feedStore = useFeedStore();
        const postStore = usePostStore();

        feedStore.seedFromInitial({ query: {} });
        expect(feedStore.listCache.size).toBe(1);

        const consumed = feedStore.consumeInitialPayload('posts-list');
        expect(consumed.totalPages).toBe(3);
        expect(feedStore.consumeInitialPayload('posts-list')).toBeNull();

        const list1 = await feedStore.fetchPosts('blog', { page: 1 });
        const list2 = await feedStore.fetchPosts('blog', { page: 1 });
        expect(list1).toBe(list2);
        expect(fetchCount).toBe(1);

        const redirect = await postStore.prefetchRoute(
            { name: 'blog-legacy', path: '/blog/posts/old-slug', fullPath: '/blog/posts/old-slug', params: { title: 'old-slug' } },
            { aborted: false }
        );
        expect(redirect).toBe('/blog/posts/hello/p1');
        expect(fetchCount).toBe(2);

        const cachedPost = await postStore.fetchSinglePost(false, { id: 'p1' });
        expect(cachedPost.found).toBe(true);
        expect(fetchCount).toBe(2);

        const listPrefetch = await feedStore.prefetchRoute(
            { name: 'blog-list', path: '/blog/posts', fullPath: '/blog/posts?page=1', query: { page: '1' } },
            { params: { id: 'p1' } },
            { aborted: false }
        );
        expect(listPrefetch).toBeNull();

        const snap = createListSnapshot('home', { currentPage: 1, totalPages: 2 });
        expect(snap.hasMore).toBe(true);
    });
});
