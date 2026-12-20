<script setup>
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import HeroSection from '../components/blog/HeroSection.vue';
import HeroPostCard from '../components/blog/HeroPostCard.vue';
import PostGridCard from '../components/blog/PostGridCard.vue';
import SearchBar from '../components/blog/SearchBar.vue';
import PaginationNav from '../components/blog/PaginationNav.vue';
import RouteErrorView from './RouteErrorView.vue';
import AppIcon from '../components/layout/AppIcon.vue';
import { useRouteLoader } from '../composables/useRouteLoader';
import { useInfiniteScroll } from '../composables/useInfiniteScroll';
import { useDebouncedSearch } from '../composables/useDebouncedSearch';
import { getListCacheKey, isDesktop } from '../services/blogService';
import { DEFAULT_SECTION_META, useConfigStore } from '../stores/config';
import { useFeedStore } from '../stores/feed';

const props = defineProps({
    section: { type: String, required: true },
});

const route = useRoute();
const router = useRouter();
const configStore = useConfigStore();
const feedStore = useFeedStore();

const { loading, fetchError, runLoad } = useRouteLoader();
const payload = shallowRef(null);
const searchQuery = ref('');
const searchBarRef = ref(null);
const infiniteTrigger = ref(null);

const extraPosts = ref([]);
const infinitePage = ref(1);
const loadingMore = ref(false);
const hasMore = ref(false);
let loadMoreController = null;

function abortLoadMore() {
    if (loadMoreController) {
        loadMoreController.abort();
        loadMoreController = null;
    }
}

onBeforeUnmount(abortLoadMore);

const isHomepage = computed(() => props.section === 'home');
const isClimbing = computed(() => props.section === 'climbing');
const sectionMeta = computed(() => {
    const key = isClimbing.value ? 'climbing' : 'blog';
    return configStore.sections?.[key] || DEFAULT_SECTION_META[key];
});
const basePath = computed(() => (isClimbing.value ? '/climbing' : '/blog/posts'));
const currentPage = computed(() => payload.value?.currentPage || 1);
const totalPages = computed(() => payload.value?.totalPages || 1);
const heroPost = computed(() => payload.value?.heroPost || null);
const hasSearchQuery = computed(() => !!payload.value?.hasSearchQuery);
const hasNoSearchResults = computed(() => !!payload.value?.hasNoSearchResults);
const displayQuery = computed(() => payload.value?.rawQuery || payload.value?.query || '');
const allGridPosts = computed(() => [...(payload.value?.gridPosts || []), ...extraPosts.value]);

const { setup: setupObserver, disconnect: disconnectObserver } = useInfiniteScroll(infiniteTrigger, {
    isEnabled: () => isHomepage.value && hasMore.value,
    isLoading: () => loadingMore.value,
    onLoadMore: loadMore,
});

async function loadMore() {
    if (loadingMore.value || !hasMore.value || !isHomepage.value) return;
    abortLoadMore();
    const controller = new AbortController();
    loadMoreController = controller;
    loadingMore.value = true;
    try {
        const result = await feedStore.loadMoreHome(
            { data: payload.value, infinitePage: infinitePage.value },
            route.query,
            controller.signal
        );
        if (controller.signal.aborted) return;
        if (result.items.length > 0) {
            const seenIds = new Set();
            if (heroPost.value?.id) seenIds.add(heroPost.value.id);
            (payload.value?.gridPosts || []).forEach((p) => p && seenIds.add(p.id));
            extraPosts.value.forEach((p) => p && seenIds.add(p.id));

            const freshItems = result.items.filter((item) => item && item.id && !seenIds.has(item.id));
            extraPosts.value.push(...freshItems);
            infinitePage.value = result.nextPage;
            hasMore.value = result.hasMore;

            const key = getListCacheKey(props.section, route.query);
            feedStore.updateCachedSnapshot(key, {
                data: payload.value,
                extraPosts: [...extraPosts.value],
                infinitePage: infinitePage.value,
                hasMore: hasMore.value,
            });
        } else {
            hasMore.value = false;
        }
    } catch (err) {
        if (err && err.name === 'AbortError') return;
        console.error('Error loading more posts:', err);
        hasMore.value = false;
    } finally {
        if (loadMoreController === controller) {
            loadMoreController = null;
        }
        loadingMore.value = false;
        if (!hasMore.value) {
            disconnectObserver();
        } else {
            nextTick(() => setupObserver());
        }
    }
}

function applyPayload(data, snapshot) {
    payload.value = data;
    const isInputFocused =
        typeof document !== 'undefined' && document.activeElement && document.activeElement.id === 'site-search-input';
    if (!isInputFocused) {
        searchQuery.value = data.rawQuery || '';
    }
    if (snapshot) {
        extraPosts.value = [...(snapshot.extraPosts || [])];
        infinitePage.value = snapshot.infinitePage || data.currentPage || 1;
        hasMore.value = !!snapshot.hasMore;
    } else {
        extraPosts.value = [];
        infinitePage.value = data.currentPage || 1;
        hasMore.value = isHomepage.value && (data.currentPage || 1) < (data.totalPages || 1);
    }
    if (data.pageTitle && typeof document !== 'undefined') {
        document.title = data.pageTitle;
    }

    nextTick(() => {
        setupObserver();
    });
}

function loadRouteData() {
    abortLoadMore();
    return runLoad({
        onBefore: disconnectObserver,
        tryHydrate: () => {
            const hydrated = feedStore.consumeInitialPayload(
                'posts-list',
                (p) => p.isHomepage === isHomepage.value && p.isClimbing === isClimbing.value
            );
            if (hydrated) applyPayload(hydrated);
            return hydrated;
        },
        tryPrefetch: () => {
            const prefetched = feedStore.consumeResolvedPayload(route.fullPath);
            if (prefetched && prefetched.entry) {
                applyPayload(prefetched.entry.data, prefetched.entry);
                return prefetched;
            }
            return null;
        },
        fetchRemote: (signal) => feedStore.fetchPosts(props.section, route.query, signal),
        onSuccess: (entry) => applyPayload(entry.data, entry),
    });
}

const { schedule: scheduleSearch, cancel: cancelSearch } = useDebouncedSearch((val) => {
    performSearch(val, false);
}, 500);

function performSearch(queryText, isManual = false) {
    cancelSearch();
    const trimmed = (queryText || '').trim();
    const currentQuery = (route.query.query || '').trim();
    if (trimmed === currentQuery) return;

    const queryObj = {};
    if (trimmed) queryObj.query = trimmed;
    if (isClimbing.value && route.query.climbType) {
        queryObj.climbType = String(route.query.climbType);
    }
    if (isManual) {
        router.push({ path: basePath.value, query: queryObj });
    } else {
        router.replace({ path: basePath.value, query: queryObj });
    }
}

function onSearchInput(val) {
    searchQuery.value = val;
    scheduleSearch(val);
}

function handleSearch() {
    performSearch(searchQuery.value, true);
}

function clearSearch() {
    cancelSearch();
    searchQuery.value = '';
    if (searchBarRef.value && isDesktop()) {
        searchBarRef.value.focusInput();
    }
    if (route.query.query) {
        const queryObj = isClimbing.value && route.query.climbType
            ? { climbType: String(route.query.climbType) }
            : {};
        router.replace({ path: basePath.value, query: queryObj });
    }
}

function pageLocation(targetPage) {
    const query = {};
    if (targetPage > 1 || route.query.page) query.page = String(targetPage);
    if (route.query.query) query.query = String(route.query.query);
    if (route.query.climbType) query.climbType = String(route.query.climbType);
    return { path: basePath.value, query };
}

watch(
    () => [props.section, route.fullPath],
    () => loadRouteData(),
    { immediate: true }
);
</script>

<template>
    <div>
        <HeroSection v-if="isHomepage" :site-name="configStore.siteName" :socials="configStore.socials" />
        <div class="bg-base-100 pt-16 flex flex-col justify-between" :class="!isHomepage ? 'min-h-[calc(100vh-12.54rem)]' : 'pb-12'">
            <div class="max-w-6xl mx-auto px-4 w-full">
                <div class="text-center">
                    <template v-if="!isHomepage">
                        <router-link :to="basePath" class="no-underline">
                            <div class="mt-12 mb-6 text-center">
                                <h1 class="text-5xl font-bold text-accent">
                                    {{ sectionMeta.heading }}
                                </h1>
                            </div>
                        </router-link>
                        <p class="mt-8 text-lg text-base-content">
                            {{ sectionMeta.subheading }}
                        </p>
                        <SearchBar
                            ref="searchBarRef"
                            :model-value="searchQuery"
                            @update:model-value="onSearchInput"
                            :action="basePath"
                            :loading="loading"
                            :placeholder="sectionMeta.searchPlaceholder"
                            :label="sectionMeta.searchLabel"
                            @submit="handleSearch"
                            @clear="clearSearch"
                        />
                        <div v-if="!hasSearchQuery" class="my-8 w-full">
                            <div class="flex justify-end w-full">
                                <router-link to="/" class="btn btn-accent btn-sm gap-2 transition-all duration-200 rounded-xl">
                                    <AppIcon name="back" />
                                    Back Home
                                </router-link>
                            </div>
                        </div>
                    </template>
                </div>

                <div v-if="loading && !payload" class="py-16 flex justify-center">
                    <span class="loading loading-spinner loading-lg text-accent" role="status" aria-label="Loading posts"></span>
                </div>
                <RouteErrorView v-else-if="fetchError && !payload" @retry="loadRouteData" />
                <template v-else-if="payload">
                    <HeroPostCard v-if="heroPost" :post="heroPost" />

                    <div v-if="hasNoSearchResults" class="mx-auto max-w-xl py-16 text-center">
                        <h2 class="mb-4 text-5xl font-bold text-accent">No search results</h2>
                        <p class="mb-6 text-lg text-base-content">
                            {{ isClimbing ? 'No climbing entries' : 'No blog posts' }} matched "{{ displayQuery }}".
                        </p>
                        <router-link :to="basePath" class="btn btn-primary">Clear Search</router-link>
                    </div>

                    <template v-else>
                        <div v-if="hasSearchQuery" class="mb-12 pt-8 text-center">
                            <p class="mb-4 text-lg text-base-content">
                                Results for <span class="text-lg text-secondary font-semibold">"{{ displayQuery }}"</span>
                            </p>
                        </div>
                        <router-link v-else-if="heroPost" :to="basePath" class="no-underline">
                            <div class="mb-12 text-center">
                                <h2 class="text-5xl font-bold text-accent">Older Posts</h2>
                            </div>
                        </router-link>

                        <div class="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                            <PostGridCard
                                v-for="(blog, index) in allGridPosts"
                                :key="blog.id"
                                :blog="blog"
                                :is-lcp="!isHomepage && index === 0"
                            />
                            <template v-if="isHomepage && loadingMore">
                                <article
                                    v-for="n in 3"
                                    :key="'skeleton-' + n"
                                    aria-hidden="true"
                                    class="card w-full glass-card shadow-xl overflow-hidden rounded-xl flex flex-col"
                                >
                                    <div class="skeleton w-full aspect-[3/2] rounded-none"></div>
                                    <div class="card-body p-6 flex-1 flex flex-col gap-3">
                                        <div class="skeleton h-6 w-3/4"></div>
                                        <div class="flex gap-2">
                                            <div class="skeleton h-5 w-16 rounded-full"></div>
                                            <div class="skeleton h-5 w-20 rounded-full"></div>
                                            <div class="skeleton h-5 w-14 rounded-full"></div>
                                        </div>
                                        <div class="space-y-2 mt-1">
                                            <div class="skeleton h-3.5 w-full"></div>
                                            <div class="skeleton h-3.5 w-full"></div>
                                            <div class="skeleton h-3.5 w-2/3"></div>
                                        </div>
                                        <div class="skeleton h-3 w-28 mt-auto pt-3"></div>
                                    </div>
                                </article>
                            </template>
                            <div
                                v-if="isHomepage"
                                id="infinite-scroll-trigger"
                                ref="infiniteTrigger"
                                v-show="hasMore"
                                class="col-span-full py-4 flex justify-center items-center w-full min-h-[2rem]"
                                aria-live="polite"
                            >
                                <span
                                    v-if="loadingMore"
                                    class="sr-only"
                                    role="status"
                                >Loading more posts</span>
                            </div>
                        </div>
                    </template>
                </template>
            </div>

            <PaginationNav
                v-if="!isHomepage && !hasNoSearchResults && payload"
                :current-page="currentPage"
                :total-pages="totalPages"
                :page-location="pageLocation"
            />
        </div>
    </div>
</template>
