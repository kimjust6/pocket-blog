import { defineStore } from 'pinia';
import { ref } from 'vue';

function readDomTheme() {
    if (typeof document === 'undefined') return 'dark';
    return document.documentElement.getAttribute('data-theme') === 'nord' ? 'nord' : 'dark';
}

export const useThemeStore = defineStore('theme', () => {
    const currentTheme = ref(readDomTheme());

    function syncFromDom(evt) {
        if (evt && typeof evt.detail === 'string') {
            currentTheme.value = evt.detail === 'nord' ? 'nord' : 'dark';
            return;
        }
        currentTheme.value = readDomTheme();
    }

    function toggleTheme() {
        if (typeof window !== 'undefined' && typeof window.toggleTheme === 'function') {
            const next = window.toggleTheme();
            currentTheme.value = next === 'nord' ? 'nord' : 'dark';
            return currentTheme.value;
        }
        const next = currentTheme.value === 'dark' ? 'nord' : 'dark';
        currentTheme.value = next;
        if (typeof document !== 'undefined') {
            document.documentElement.setAttribute('data-theme', next);
            document.documentElement.classList.toggle('dark', next === 'dark');
        }
        return next;
    }

    return {
        currentTheme,
        syncFromDom,
        toggleTheme,
    };
});
