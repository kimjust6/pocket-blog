(function () {
    'use strict';

    function initApp() {
        if (typeof Vue === 'undefined' || typeof VueRouter === 'undefined' || !window.BlogComponents || !window.BlogApi || !window.BlogComposables) return;
        const mountEl = document.getElementById('app');
        const initialScriptEl = document.getElementById('initial-route-data');
        if (!mountEl || !initialScriptEl) return;

        const {
            IMAGE_SIZES,
            readJsonScript,
            isDesktop,
            safeDecodePath,
            setBoundedCache,
            getListCacheKey,
            createBlogClient,
        } = window.BlogApi;

        const {
            useRouteLoader,
            useInfiniteScroll,
            useDebouncedSearch,
        } = window.BlogComposables;

        const {
            DEFAULT_SITE_NAME,
            trackPostClick,
            AppIcon,
            PostBadgeList,
            PostGridCard,
            HeroPostCard,
            AdjacentPostsNav,
            ProseContent,
            HeroSection,
            SearchBar,
            PaginationNav,
            SiteNavbar,
            SiteSidebar,
            SiteFooter,
            NotFoundView,
            RouteErrorView,
            StaticPageView,
        } = window.BlogComponents;

        const initialPayload = readJsonScript('initial-route-data', null);
        const appConfig = readJsonScript('app-config-data', {
            siteName: DEFAULT_SITE_NAME,
            currentYear: new Date().getFullYear(),
            navigation: [
                { title: 'Climbing', url: '/climbing' },
                { title: 'Development', url: '/blog/posts' },
            ],
            socials: [],
            staticPages: [],
        });

        const {
            listCache,
            consumeInitialPayload,
            seedCacheFromInitial,
            consumeResolvedPayload,
            fetchPostsPayload,
            fetchSinglePostPayload,
            prefetchTargetRoute,
        } = createBlogClient(initialPayload);

        const { createApp, ref, shallowRef, computed, watch, nextTick, onBeforeUnmount, inject } = Vue;
        const { createRouter, createWebHistory, useRoute, useRouter } = VueRouter;

        const DEFAULT_SECTION_META = {
            blog: {
                heading: 'The Dev Blog',
                subheading: 'Explore recent insights, retrospectives, and stories.',
                searchPlaceholder: 'Search blogs...',
                searchLabel: 'Search blog posts',
            },
            climbing: {
                heading: 'The Climbing Blog',
                subheading: 'A personal record of my falls, projects, and sends (on rock and in the gym).',
                searchPlaceholder: 'Search climbs or locations...',
                searchLabel: 'Search climbing logs',
            },
        };

        const BlogListView = {
            name: 'BlogListView',
            components: {
                HeroSection,
                HeroPostCard,
                PostGridCard,
                PostBadgeList,
                SearchBar,
                PaginationNav,
                RouteErrorView,
                AppIcon,
            },
            props: {
                section: { type: String, required: true },
            },
            setup(props) {
                const route = useRoute();
                const router = useRouter();
                const injectedConfig = inject('appConfig', {});

                const { loading, fetchError, runLoad } = useRouteLoader();
                const payload = shallowRef(null);
                const searchQuery = ref('');
                const searchBarRef = ref(null);
                const infiniteTrigger = ref(null);

                const extraPosts = ref([]);
                const infinitePage = ref(1);
                const loadingMore = ref(false);
                const hasMore = ref(false);

                const isHomepage = computed(() => props.section === 'home');
                const isClimbing = computed(() => props.section === 'climbing');
                const sectionMeta = computed(() => {
                    const key = isClimbing.value ? 'climbing' : 'blog';
                    return injectedConfig.sections?.[key] || DEFAULT_SECTION_META[key];
                });
                const basePath = computed(() => (isClimbing.value ? '/climbing' : '/blog/posts'));
                const currentPage = computed(() => payload.value?.currentPage || 1);
                const totalPages = computed(() => payload.value?.totalPages || 1);
                const heroPost = computed(() => payload.value?.heroPost || null);
                const hasSearchQuery = computed(() => !!payload.value?.hasSearchQuery);
                const hasNoSearchResults = computed(() => !!payload.value?.hasNoSearchResults);
                const displayQuery = computed(() => payload.value?.rawQuery || payload.value?.query || '');
                const allGridPosts = computed(() => [
                    ...(payload.value?.gridPosts || []),
                    ...extraPosts.value,
                ]);

                const { setup: setupObserver, disconnect: disconnectObserver } = useInfiniteScroll(infiniteTrigger, {
                    isEnabled: () => isHomepage.value && hasMore.value,
                    isLoading: () => loadingMore.value,
                    onLoadMore: loadMore,
                });

                async function loadMore() {
                    if (loadingMore.value || !hasMore.value || !isHomepage.value) return;
                    loadingMore.value = true;
                    try {
                        const nextPage = infinitePage.value + 1;
                        const activeQ = payload.value?.rawQuery || '';
                        const url = `/api/posts?section=home&page=${nextPage}${activeQ ? '&query=' + encodeURIComponent(activeQ) : ''}`;
                        const res = await fetch(url);
                        if (res.ok) {
                            const json = await res.json();
                            const pageItems = [
                                ...(json.heroPost ? [json.heroPost] : []),
                                ...(Array.isArray(json.gridPosts) ? json.gridPosts : []),
                            ];
                            if (pageItems.length > 0) {
                                const seenIds = new Set();
                                if (heroPost.value && heroPost.value.id) seenIds.add(heroPost.value.id);
                                (payload.value?.gridPosts || []).forEach((p) => p && seenIds.add(p.id));
                                extraPosts.value.forEach((p) => p && seenIds.add(p.id));

                                const freshItems = pageItems.filter(
                                    (item) => item && item.id && !seenIds.has(item.id)
                                );
                                extraPosts.value.push(...freshItems);
                                infinitePage.value = nextPage;
                                hasMore.value = (json.currentPage || nextPage) < (json.totalPages || 1);

                                const key = getListCacheKey(props.section, route.query);
                                if (listCache.has(key)) {
                                    setBoundedCache(
                                        listCache,
                                        key,
                                        {
                                            data: payload.value,
                                            extraPosts: [...extraPosts.value],
                                            infinitePage: infinitePage.value,
                                            hasMore: hasMore.value,
                                        },
                                        25
                                    );
                                }
                            } else {
                                hasMore.value = false;
                            }
                        } else {
                            hasMore.value = false;
                        }
                    } catch (err) {
                        console.error('Error loading more posts:', err);
                        hasMore.value = false;
                    } finally {
                        loadingMore.value = false;
                        if (!hasMore.value) disconnectObserver();
                    }
                }

                function applyPayload(data, snapshot) {
                    payload.value = data;
                    const isInputFocused = typeof document !== 'undefined' && document.activeElement && document.activeElement.id === 'site-search-input';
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
                    if (data.pageTitle) document.title = data.pageTitle;

                    nextTick(() => {
                        if (!isHomepage.value && searchBarRef.value && isDesktop() && !isInputFocused) {
                            searchBarRef.value.focusInput({ preventScroll: true });
                        }
                        setupObserver();
                    });
                }

                function loadRouteData() {
                    return runLoad({
                        onBefore: disconnectObserver,
                        tryHydrate: () => {
                            const hydrated = consumeInitialPayload(
                                'posts-list',
                                (p) => p.isHomepage === isHomepage.value && p.isClimbing === isClimbing.value
                            );
                            if (hydrated) applyPayload(hydrated);
                            return hydrated;
                        },
                        tryPrefetch: () => {
                            const prefetched = consumeResolvedPayload(route.fullPath, 'posts-list');
                            if (prefetched && prefetched.entry) {
                                applyPayload(prefetched.entry.data, prefetched.entry);
                                return prefetched;
                            }
                            return null;
                        },
                        fetchRemote: (signal) => fetchPostsPayload(props.section, route.query, signal),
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

                    const queryObj = trimmed ? { query: trimmed } : {};
                    if (isManual) {
                        router.push({
                            path: basePath.value,
                            query: queryObj,
                        });
                    } else {
                        router.replace({
                            path: basePath.value,
                            query: queryObj,
                        });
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
                        router.replace({ path: basePath.value });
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

                return {
                    siteName: injectedConfig.siteName || DEFAULT_SITE_NAME,
                    socials: injectedConfig.socials || [],
                    loading,
                    fetchError,
                    payload,
                    loadRouteData,
                    isHomepage,
                    isClimbing,
                    sectionMeta,
                    basePath,
                    searchQuery,
                    searchBarRef,
                    infiniteTrigger,
                    currentPage,
                    totalPages,
                    heroPost,
                    hasSearchQuery,
                    hasNoSearchResults,
                    displayQuery,
                    allGridPosts,
                    loadingMore,
                    hasMore,
                    onSearchInput,
                    handleSearch,
                    clearSearch,
                    pageLocation,
                    trackPostClick,
                };
            },
            template: `
                <div>
                    <hero-section v-if="isHomepage" :site-name="siteName" :socials="socials" />
                    <div class="bg-base-100 pt-16 flex flex-col justify-between"
                        :class="!isHomepage ? 'min-h-[calc(100vh-12.54rem)]' : 'pb-12'">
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
                                    <search-bar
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
                                                <app-icon name="back" />
                                                Back Home
                                            </router-link>
                                        </div>
                                    </div>
                                </template>
                            </div>

                            <div v-if="loading && !payload" class="py-16 flex justify-center">
                                <span class="loading loading-spinner loading-lg text-accent" role="status" aria-label="Loading posts"></span>
                            </div>
                            <route-error-view v-else-if="fetchError && !payload" @retry="loadRouteData" />
                            <template v-else-if="payload">
                                <!-- Hero Post -->
                                <hero-post-card v-if="heroPost" :post="heroPost" />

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
                                        <post-grid-card
                                            v-for="(blog, index) in allGridPosts"
                                            :key="blog.id"
                                            :blog="blog"
                                            :is-lcp="!isHomepage && index === 0"
                                        />
                                        <div v-if="isHomepage" id="infinite-scroll-trigger" ref="infiniteTrigger" v-show="hasMore"
                                            class="col-span-full py-8 flex justify-center items-center w-full min-h-[4rem]"
                                            aria-live="polite">
                                            <span v-show="loadingMore"
                                                class="loading loading-spinner loading-lg text-accent"
                                                role="status"
                                                aria-label="Loading more posts"></span>
                                        </div>
                                    </div>
                                </template>
                            </template>
                        </div>

                        <pagination-nav
                            v-if="!isHomepage && !hasNoSearchResults && payload"
                            :current-page="currentPage"
                            :total-pages="totalPages"
                            :page-location="pageLocation"
                        />
                    </div>
                </div>
            `,
        };

        const BlogDetailView = {
            name: 'BlogDetailView',
            components: { NotFoundView, RouteErrorView, PostBadgeList, AppIcon, ProseContent, AdjacentPostsNav },
            props: {
                isClimbing: { type: Boolean, default: false },
            },
            setup(props) {
                const route = useRoute();
                const router = useRouter();
                const injectedConfig = inject('appConfig', {});
                const { loading, fetchError, runLoad } = useRouteLoader();
                const post = shallowRef(null);
                const notFound = ref(false);

                function applyDetailEntry(entry) {
                    const json = entry.data || {};
                    if (!entry.found) {
                        post.value = null;
                        notFound.value = true;
                        document.title = json.pageTitle || injectedConfig.siteName || DEFAULT_SITE_NAME;
                        return;
                    }
                    post.value = json.post;
                    notFound.value = false;
                    if (json.pageTitle) document.title = json.pageTitle;
                }

                function loadPost() {
                    return runLoad({
                        tryHydrate: () => {
                            const hydratedPost = consumeInitialPayload(
                                'post-detail',
                                (p) => !!p.post?.isClimbing === !!props.isClimbing
                            );
                            if (hydratedPost) {
                                post.value = hydratedPost.post;
                                notFound.value = false;
                                if (hydratedPost.pageTitle) document.title = hydratedPost.pageTitle;
                                return hydratedPost;
                            }
                            const hydratedNotFound = consumeInitialPayload('not-found');
                            if (hydratedNotFound) {
                                post.value = null;
                                notFound.value = true;
                                document.title = hydratedNotFound.pageTitle || injectedConfig.siteName || DEFAULT_SITE_NAME;
                                return hydratedNotFound;
                            }
                            return null;
                        },
                        tryPrefetch: () => {
                            const prefetched = consumeResolvedPayload(route.fullPath, 'post-detail');
                            if (prefetched && prefetched.entry) {
                                applyDetailEntry(prefetched.entry);
                                return prefetched;
                            }
                            return null;
                        },
                        fetchRemote: (signal) => {
                            notFound.value = false;
                            return fetchSinglePostPayload(props.isClimbing, route.params, signal);
                        },
                        onSuccess: (entry) => {
                            applyDetailEntry(entry);
                            const canonicalPath = entry.data?.canonicalPath;
                            if (
                                entry.found &&
                                canonicalPath &&
                                safeDecodePath(route.path) !== safeDecodePath(canonicalPath)
                            ) {
                                router.replace(canonicalPath);
                            }
                        },
                    });
                }

                function goBack() {
                    if (window.history.state && window.history.state.back) {
                        router.back();
                    } else {
                        router.push(post.value?.backLink || (props.isClimbing ? '/climbing' : '/blog/posts'));
                    }
                }

                watch(
                    () => [props.isClimbing, route.fullPath],
                    () => loadPost(),
                    { immediate: true }
                );

                function onImageError(e) {
                    if (typeof window !== 'undefined' && window.__imgFallback) window.__imgFallback(e?.target);
                }

                return {
                    siteName: injectedConfig.siteName || DEFAULT_SITE_NAME,
                    detailSizes: IMAGE_SIZES.detail,
                    loading,
                    fetchError,
                    post,
                    notFound,
                    loadPost,
                    goBack,
                    onImageError,
                };
            },
            template: `
                <not-found-view v-if="notFound" :site-name="siteName" />
                <route-error-view v-else-if="fetchError" @retry="loadPost" />
                <div v-else-if="loading && !post" class="bg-base-200 py-24 min-h-[calc(100vh-12.54rem)] flex justify-center items-start">
                    <span class="loading loading-spinner loading-lg text-accent" role="status" aria-label="Loading post"></span>
                </div>
                <div v-else-if="post" class="hero bg-base-200 py-12 min-h-[calc(100vh-12.54rem)] flex flex-col items-center justify-start blog-card-transition"
                    :style="'--blog-card-id: blog-card-' + post.id">
                    <div class="hero-content max-w-4xl 2xl:max-w-6xl flex flex-col w-full gap-0">
                        <img v-if="post.imageUrl" :src="post.imageUrl"
                            :srcset="post.imageSrcset || null"
                            :sizes="post.imageSrcset ? detailSizes : null"
                            @error="onImageError"
                            class="rounded-xl shadow-lg w-full h-auto max-h-96 2xl:max-h-[30rem] object-cover m-0 mb-6 blog-image-transition"
                            :style="'--blog-image-id: blog-image-' + post.id + '; aspect-ratio: 16/9;'"
                            :alt="post.coverImageAlt || post.title" width="896" height="504" fetchpriority="high" decoding="async" />

                        <div class="w-full pt-6 pb-8 border-b border-base-content/10 flex flex-col gap-4">
                            <h1 class="text-4xl md:text-5xl font-bold text-accent leading-tight blog-title-transition text-center mb-2"
                                :style="'--blog-title-id: blog-title-' + post.id">
                                {{ post.title }}
                            </h1>

                            <post-badge-list
                                :badges="post.badges || []"
                                :item-is-climbing="!!post.isClimbing"
                                size-class="badge-lg"
                                wrap-class="flex flex-wrap gap-2"
                                :stop-propagation="false"
                            />

                            <div class="flex justify-between items-center w-full text-sm text-base-content flex-wrap gap-4">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <button type="button" @click="goBack"
                                        class="btn btn-accent btn-sm gap-2 rounded-full transition-all duration-200">
                                        <app-icon name="back" />
                                        Back
                                    </button>
                                    <router-link :to="post.backLink"
                                        class="btn btn-accent btn-sm gap-2 rounded-full transition-all duration-200">
                                        <app-icon :name="post.isClimbing ? 'mountain' : 'code'" />
                                        {{ post.backLabel }}
                                    </router-link>
                                </div>
                                <div class="text-right flex flex-col items-end gap-1">
                                    <div>
                                        {{ post.dateLabel }}:
                                        <time v-if="post.dateIso" :datetime="post.dateIso"><strong>{{ post.formattedDate }}</strong></time>
                                        <strong v-else>{{ post.formattedDate }}</strong>
                                        <template v-if="post.readingTime">
                                            <span class="mx-1 text-base-content/40">•</span>
                                            <span class="inline-flex items-center gap-1 text-xs opacity-75">
                                                <app-icon name="clock" />
                                                {{ post.readingTime }}
                                            </span>
                                        </template>
                                    </div>
                                    <div v-if="post.formattedUpdated" class="text-xs text-base-content/70">
                                        Updated:
                                        <time v-if="post.updatedIso" :datetime="post.updatedIso"><strong>{{ post.formattedUpdated }}</strong></time>
                                        <strong v-else>{{ post.formattedUpdated }}</strong>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <prose-content :content="post.cleanContent" :secondary-content="post.cleanContent2 || ''" />

                        <adjacent-posts-nav
                            :prev-post="post.prevPost"
                            :next-post="post.nextPost"
                            :is-climbing="!!post.isClimbing"
                        />
                    </div>
                </div>
            `,
        };

        const siteTitle = appConfig.siteName || DEFAULT_SITE_NAME;
        const staticRoutes = (appConfig.staticPages || []).map(({ path, name, heading, sections }) => ({
            path,
            name,
            component: StaticPageView,
            meta: { title: `${heading} | ${siteTitle}` },
            props: { heading, sections, siteName: siteTitle, onEnter: () => consumeInitialPayload('static-page') },
        }));

        const routes = [
            { path: '/', name: 'home', component: BlogListView, props: { section: 'home' } },
            { path: '/blog', redirect: '/blog/posts' },
            { path: '/blog/posts', name: 'blog-list', component: BlogListView, props: { section: 'blog' } },
            { path: '/blog/posts/:title/:id', name: 'blog-detail', component: BlogDetailView, props: { isClimbing: false } },
            { path: '/blog/posts/:title', name: 'blog-legacy', component: BlogDetailView, props: { isClimbing: false } },
            { path: '/climbing', name: 'climbing-list', component: BlogListView, props: { section: 'climbing' } },
            { path: '/climbing/:title/:id', name: 'climbing-detail', component: BlogDetailView, props: { isClimbing: true } },
            { path: '/climbing/:title', name: 'climbing-legacy', component: BlogDetailView, props: { isClimbing: true } },
            ...staticRoutes,
            {
                path: '/pagenotfound',
                name: 'pagenotfound',
                component: NotFoundView,
                meta: { title: `404 - Page Not Found | ${siteTitle}` },
                props: { siteName: siteTitle, onEnter: () => consumeInitialPayload('not-found') },
            },
            {
                path: '/:pathMatch(.*)*',
                name: 'not-found',
                component: NotFoundView,
                meta: { title: `404 - Page Not Found | ${siteTitle}` },
                props: { siteName: siteTitle, onEnter: () => consumeInitialPayload('not-found') },
            },
        ];

        let pendingViewUpdateResolve = null;
        let pendingFallbackTimer = null;
        let navSeq = 0;
        let activeNavController = null;

        function resolvePendingViewUpdate() {
            if (pendingFallbackTimer) {
                clearTimeout(pendingFallbackTimer);
                pendingFallbackTimer = null;
            }
            if (pendingViewUpdateResolve) {
                const fn = pendingViewUpdateResolve;
                pendingViewUpdateResolve = null;
                fn();
            }
        }

        const router = createRouter({
            history: createWebHistory(),
            routes,
            scrollBehavior(to, from, savedPosition) {
                let target = { top: 0, behavior: 'instant' };
                if (savedPosition) target = Object.assign({}, savedPosition, { behavior: 'instant' });
                else if (to.hash) target = { el: to.hash, behavior: 'smooth' };
                queueMicrotask(() => {
                    queueMicrotask(resolvePendingViewUpdate);
                });
                return target;
            },
        });

        const drawerOpen = ref(false);
        const currentTheme = ref(document.documentElement.getAttribute('data-theme') === 'nord' ? 'nord' : 'dark');

        router.beforeResolve(async (to, from) => {
            if (from === VueRouter.START_LOCATION) {
                seedCacheFromInitial(to);
                return true;
            }

            const seq = ++navSeq;
            if (activeNavController) {
                activeNavController.abort();
            }
            const controller = new AbortController();
            activeNavController = controller;

            try {
                const redirectTarget = await prefetchTargetRoute(to, from, controller.signal);
                if (seq !== navSeq || controller.signal.aborted) {
                    return false;
                }
                if (redirectTarget) {
                    return redirectTarget;
                }
            } catch (err) {
                if (err && err.name === 'AbortError') return false;
                console.error('Error preparing route:', err);
            } finally {
                if (activeNavController === controller) {
                    activeNavController = null;
                }
            }

            if (seq !== navSeq) return false;

            const samePageHashOnly =
                to.path === from.path &&
                JSON.stringify(to.query) === JSON.stringify(from.query) &&
                to.hash !== from.hash;

            const reducedMotion =
                typeof window.matchMedia === 'function' &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;

            if (
                samePageHashOnly ||
                reducedMotion ||
                typeof document.startViewTransition !== 'function'
            ) {
                return true;
            }

            resolvePendingViewUpdate();

            await new Promise((allowCommit) => {
                let committed = false;
                const commitOnce = () => {
                    if (!committed) {
                        committed = true;
                        allowCommit();
                    }
                };
                const startTimer = setTimeout(commitOnce, 200);

                try {
                    const transition = document.startViewTransition(() => {
                        clearTimeout(startTimer);
                        const updateDone = new Promise((resolve) => {
                            pendingViewUpdateResolve = resolve;
                            pendingFallbackTimer = setTimeout(resolvePendingViewUpdate, 600);
                        });
                        commitOnce();
                        return updateDone;
                    });
                    if (transition && transition.finished) {
                        transition.finished.catch(() => { });
                    }
                } catch (_) {
                    clearTimeout(startTimer);
                    commitOnce();
                }
            });

            return true;
        });

        router.onError(() => {
            resolvePendingViewUpdate();
        });

        router.afterEach((to, from, failure) => {
            drawerOpen.value = false;
            if (failure) {
                resolvePendingViewUpdate();
                return;
            }
            if (to.meta && to.meta.title) {
                document.title = to.meta.title;
            }
            if (from !== VueRouter.START_LOCATION && typeof window.gtag === 'function') {
                nextTick(() => {
                    window.gtag('event', 'page_view', {
                        page_path: to.fullPath,
                        page_title: document.title,
                        page_location: window.location.href,
                    });
                });
            }
        });

        const syncThemeState = (evt) => {
            if (evt && typeof evt.detail === 'string') {
                currentTheme.value = evt.detail === 'nord' ? 'nord' : 'dark';
                return;
            }
            currentTheme.value = document.documentElement.getAttribute('data-theme') === 'nord' ? 'nord' : 'dark';
        };
        window.addEventListener('pageshow', syncThemeState);
        window.addEventListener('theme-change', syncThemeState);

        const app = createApp({
            components: { SiteNavbar, SiteSidebar, SiteFooter },
            setup() {
                function onToggleTheme() {
                    if (typeof window.toggleTheme === 'function') {
                        window.toggleTheme();
                    }
                    syncThemeState();
                }

                return {
                    navigation: appConfig.navigation || [],
                    socials: appConfig.socials || [],
                    currentYear: appConfig.currentYear || new Date().getFullYear(),
                    drawerOpen,
                    currentTheme,
                    onToggleTheme,
                };
            },
            template: `
                <a href="#main-content" class="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-4 focus:left-4 focus:p-4 focus:bg-primary focus:text-primary-content focus:rounded-md focus:shadow-lg">Skip to main content</a>
                <div class="drawer flex-1">
                    <input id="my-drawer-3" v-model="drawerOpen" type="checkbox" class="drawer-toggle" aria-label="Toggle navigation drawer" />
                    <div class="drawer-content flex min-h-full flex-col">
                        <site-navbar :navigation="navigation" :current-theme="currentTheme" @toggle-theme="onToggleTheme" />
                        <main id="main-content" tabindex="-1" class="prose max-w-none flex-1 pt-16">
                            <router-view :key="$route.name || $route.path"></router-view>
                        </main>
                    </div>
                    <site-sidebar :navigation="navigation" @close="drawerOpen = false" />
                </div>
                <site-footer :socials="socials" :current-year="currentYear" />
            `,
        });

        app.config.errorHandler = (err, _instance, info) => {
            console.error('Vue runtime error:', info, err);
        };
        app.provide('appConfig', appConfig);
        app.use(router);
        router.isReady().then(() => {
            app.mount(mountEl);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initApp);
    } else {
        initApp();
    }
})();
