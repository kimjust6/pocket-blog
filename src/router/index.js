import { createRouter, createWebHistory, START_LOCATION } from 'vue-router';
import { nextTick, ref } from 'vue';
import { useConfigStore } from '../stores/config';
import { useFeedStore } from '../stores/feed';
import { usePostStore } from '../stores/post';
import { trackPageView } from '../services/analyticsService';

const BlogListView = () => import('../views/BlogListView.vue');
const BlogDetailView = () => import('../views/BlogDetailView.vue');
const StaticPageView = () => import('../views/StaticPageView.vue');
const NotFoundView = () => import('../views/NotFoundView.vue');

export const drawerOpen = ref(false);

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

export function createAppRouter() {
    const configStore = useConfigStore();
    const feedStore = useFeedStore();
    const postStore = usePostStore();

    const staticRoutes = (configStore.staticPages || []).map(({ path, name, heading, sections }) => ({
        path,
        name,
        component: StaticPageView,
        meta: { title: `${heading} | ${configStore.siteName}` },
        props: {
            heading,
            sections,
            siteName: configStore.siteName,
            onEnter: () => feedStore.consumeInitialPayload('static-page'),
        },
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
            meta: { title: `404 - Page Not Found | ${configStore.siteName}` },
            props: {
                siteName: configStore.siteName,
                onEnter: () => feedStore.consumeInitialPayload('not-found'),
            },
        },
        {
            path: '/:pathMatch(.*)*',
            name: 'not-found',
            component: NotFoundView,
            meta: { title: `404 - Page Not Found | ${configStore.siteName}` },
            props: {
                siteName: configStore.siteName,
                onEnter: () => feedStore.consumeInitialPayload('not-found'),
            },
        },
    ];

    const router = createRouter({
        history: createWebHistory(),
        routes,
        scrollBehavior(to, _from, savedPosition) {
            let target = { top: 0, behavior: 'instant' };
            if (savedPosition) target = { ...savedPosition, behavior: 'instant' };
            else if (to.hash) target = { el: to.hash, behavior: 'smooth' };
            queueMicrotask(() => {
                queueMicrotask(resolvePendingViewUpdate);
            });
            return target;
        },
    });

    router.beforeResolve(async (to, from) => {
        if (from === START_LOCATION) {
            feedStore.seedFromInitial(to);
            postStore.seedFromInitial();
            return true;
        }

        const seq = ++navSeq;
        if (activeNavController) {
            activeNavController.abort();
        }
        const controller = new AbortController();
        activeNavController = controller;

        try {
            let redirectTarget = null;
            if (to.name === 'home' || to.name === 'blog-list' || to.name === 'climbing-list') {
                redirectTarget = await feedStore.prefetchRoute(to, from, controller.signal);
            } else if (
                to.name === 'blog-detail' ||
                to.name === 'blog-legacy' ||
                to.name === 'climbing-detail' ||
                to.name === 'climbing-legacy'
            ) {
                redirectTarget = await postStore.prefetchRoute(to, controller.signal);
            }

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
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (samePageHashOnly || reducedMotion || typeof document === 'undefined' || typeof document.startViewTransition !== 'function') {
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
                    transition.finished.catch(() => {});
                }
            } catch {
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
        if (to.meta?.title && typeof document !== 'undefined') {
            document.title = to.meta.title;
        }
        if (from !== START_LOCATION && typeof window !== 'undefined') {
            nextTick(() => {
                trackPageView(to.fullPath, document.title, window.location.href);
            });
        }
    });

    return router;
}
