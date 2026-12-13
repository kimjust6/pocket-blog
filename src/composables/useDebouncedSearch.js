import { onBeforeUnmount } from 'vue';

export function useDebouncedSearch(onTrigger, delayMs = 500) {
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
