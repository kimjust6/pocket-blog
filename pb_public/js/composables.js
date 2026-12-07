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

    global.BlogComposables = {
        useAbortableAsync,
        useInfiniteScroll,
        useDebouncedSearch,
    };
})(typeof window !== 'undefined' ? window : globalThis);
