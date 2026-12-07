(function (global) {
    'use strict';

    if (typeof Vue === 'undefined') return;

    const { ref, onBeforeUnmount, nextTick } = Vue;

    /**
     * Manage an AbortController for async route/data fetches and abort on unmount.
     */
    function useAbortableAsync() {
        let activeController = null;

        function abort() {
            if (activeController) {
                activeController.abort();
                activeController = null;
            }
        }

        function createSignal() {
            abort();
            activeController = new AbortController();
            return activeController;
        }

        function release(controller) {
            if (activeController === controller) {
                activeController = null;
            }
        }

        onBeforeUnmount(abort);

        return { abort, createSignal, release };
    }

    /**
     * Manage an IntersectionObserver for infinite scroll triggers.
     */
    function useInfiniteScroll(triggerRef, { isEnabled, isLoading, onLoadMore }) {
        let observer = null;

        function disconnect() {
            if (observer) {
                observer.disconnect();
                observer = null;
            }
        }

        function setup() {
            disconnect();
            if (!isEnabled()) return;

            observer = new IntersectionObserver(
                (entries) => {
                    if (entries[0] && entries[0].isIntersecting && isEnabled() && !isLoading()) {
                        onLoadMore();
                    }
                },
                { threshold: 0.1, rootMargin: '0px' }
            );

            nextTick(() => {
                if (triggerRef.value && observer) {
                    observer.observe(triggerRef.value);
                }
            });
        }

        onBeforeUnmount(disconnect);

        return { setup, disconnect };
    }

    /**
     * Manage a debounced search timer with clean cancellation on submit/clear/unmount.
     */
    function useDebouncedSearch(onTrigger, delayMs = 500) {
        let timer = null;

        function cancel() {
            if (timer) {
                clearTimeout(timer);
                timer = null;
            }
        }

        function schedule(value) {
            cancel();
            timer = setTimeout(() => {
                timer = null;
                onTrigger(value);
            }, delayMs);
        }

        onBeforeUnmount(cancel);

        return { schedule, cancel };
    }

    /**
     * Manage a unified SSR-hydrate -> prefetch -> abortable-fetch route loading waterfall.
     */
    function useRouteLoader() {
        const loading = ref(false);
        const fetchError = ref(false);
        const { abort, createSignal, release } = useAbortableAsync();

        async function runLoad({ onBefore, tryHydrate, tryPrefetch, fetchRemote, onSuccess, onError }) {
            if (typeof onBefore === 'function') onBefore();
            abort();
            fetchError.value = false;

            const hydrated = typeof tryHydrate === 'function' ? tryHydrate() : null;
            if (hydrated) {
                return hydrated;
            }

            const prefetched = typeof tryPrefetch === 'function' ? tryPrefetch() : null;
            if (prefetched) {
                loading.value = false;
                return prefetched;
            }

            loading.value = true;
            const controller = createSignal();
            try {
                const result = await fetchRemote(controller.signal);
                if (controller.signal.aborted) return null;
                if (typeof onSuccess === 'function') onSuccess(result);
                return result;
            } catch (err) {
                if (err && err.name !== 'AbortError') {
                    console.error('Error loading route data:', err);
                    fetchError.value = true;
                    if (typeof onError === 'function') onError(err);
                }
                return null;
            } finally {
                loading.value = false;
                release(controller);
            }
        }

        return { loading, fetchError, abort, runLoad };
    }

    global.BlogComposables = {
        useAbortableAsync,
        useRouteLoader,
        useInfiniteScroll,
        useDebouncedSearch,
    };
})(typeof window !== 'undefined' ? window : globalThis);
