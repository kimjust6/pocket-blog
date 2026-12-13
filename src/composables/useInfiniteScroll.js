import { nextTick, onBeforeUnmount } from 'vue';

export function useInfiniteScroll(triggerRef, { isEnabled, isLoading, onLoadMore }) {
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
