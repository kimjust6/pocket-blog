<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AppIcon from './AppIcon.vue';

defineProps({
    navigation: { type: Array, default: () => [] },
    currentTheme: { type: String, default: 'dark' },
});

defineEmits(['toggle-theme']);

const route = useRoute();
const isHidden = ref(false);
let lastScrollY = 0;
let ticking = false;

function updateNavbarVisibility() {
    ticking = false;
    const currentY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    const drawer = document.getElementById('my-drawer-3');
    if (window.innerWidth >= 1024 || (drawer && drawer.checked) || currentY <= 64) {
        isHidden.value = false;
        lastScrollY = currentY;
        return;
    }

    const delta = currentY - lastScrollY;
    if (Math.abs(delta) < 8) return;

    isHidden.value = delta > 0;
    lastScrollY = currentY;
}

function onScroll() {
    if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateNavbarVisibility);
    }
}

watch(
    isHidden,
    (hidden) => {
        if (typeof document === 'undefined') return;
        if (hidden) {
            document.documentElement.setAttribute('data-navbar-hidden', 'true');
        } else {
            document.documentElement.removeAttribute('data-navbar-hidden');
        }
    },
    { immediate: true }
);

watch(
    () => route.fullPath,
    () => {
        isHidden.value = false;
        lastScrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    }
);

onMounted(() => {
    lastScrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    window.addEventListener('scroll', onScroll, { passive: true });
});

onBeforeUnmount(() => {
    window.removeEventListener('scroll', onScroll);
    if (typeof document !== 'undefined') {
        document.documentElement.removeAttribute('data-navbar-hidden');
    }
});
</script>

<template>
    <nav
        class="navbar glass-surface w-full fixed top-0 left-0 right-0 z-40 navbar-persistent transition-transform duration-300 ease-out"
        :class="{ '-translate-y-full lg:translate-y-0': isHidden }"
        aria-label="Main Navigation"
    >
        <div class="flex-none lg:hidden">
            <label
                for="my-drawer-3"
                aria-label="Open sidebar menu"
                @mousedown.prevent
                class="hamburger-btn group flex items-center justify-center w-10 h-10 rounded-xl cursor-pointer bg-transparent text-base-content hover:text-accent focus:outline-none active:scale-95 transition-all duration-200"
            >
                <svg class="hamburger-svg" viewBox="0 0 32 32" aria-hidden="true">
                    <path
                        class="hamburger-line hamburger-line-top-bottom"
                        d="M27 10 13 10C10.8 10 9 8.2 9 6 9 3.5 10.8 2 13 2 15.2 2 17 3.8 17 6L17 26C17 28.2 18.8 30 21 30 23.2 30 25 28.2 25 26 25 23.8 23.2 22 21 22L7 22"
                    />
                    <path class="hamburger-line" d="M7 16 27 16" />
                </svg>
            </label>
        </div>
        <div class="menu menu-horizontal mx-2 flex-1 px-2">
            <router-link
                to="/"
                class="font-medium hover:text-secondary transition-colors duration-200 no-underline text-base-content"
                :aria-current="$route.path === '/' ? 'page' : null"
            >
                Home
            </router-link>
        </div>
        <div class="hidden flex-none lg:flex items-center gap-6 px-2 text-sm">
            <router-link
                v-for="item in navigation"
                :key="item.url"
                :to="item.url"
                class="font-medium hover:text-secondary transition-colors duration-200 no-underline text-base-content"
                active-class="text-accent"
                :aria-current="$route.path.startsWith(item.url) ? 'page' : null"
            >
                {{ item.title }}
            </router-link>
        </div>
        <div class="flex-none ml-2">
            <button
                @mousedown.prevent
                @click="$emit('toggle-theme')"
                type="button"
                class="flex items-center justify-center group cursor-pointer bg-transparent p-2 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-base-300 transition-all duration-200"
                aria-label="Toggle theme"
            >
                <AppIcon name="sun" svg-id="theme-icon-sun" v-show="currentTheme === 'dark'" />
                <AppIcon name="moon" svg-id="theme-icon-moon" v-show="currentTheme === 'nord'" />
            </button>
        </div>
    </nav>
</template>
