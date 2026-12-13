import { ref } from 'vue';
import { useAbortableAsync } from './useAbortableAsync';

export function useRouteLoader() {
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
