import { onBeforeUnmount } from 'vue';

export function useAbortableAsync() {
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
