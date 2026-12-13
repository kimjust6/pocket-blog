<script setup>
import AppIcon from './AppIcon.vue';

defineProps({
    navigation: { type: Array, default: () => [] },
    currentTheme: { type: String, default: 'dark' },
});

defineEmits(['toggle-theme']);
</script>

<template>
    <nav class="navbar glass-surface w-full fixed top-0 left-0 right-0 z-40 navbar-persistent" aria-label="Main Navigation">
        <div class="flex-none lg:hidden">
            <label for="my-drawer-3" aria-label="Open sidebar menu" class="btn btn-square btn-ghost">
                <AppIcon name="menu" />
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
                @click="$emit('toggle-theme')"
                type="button"
                class="flex items-center justify-center group cursor-pointer bg-transparent p-2 rounded-xl border border-transparent hover:border-accent/50 transition-all duration-200"
                aria-label="Toggle theme"
            >
                <AppIcon name="sun" svg-id="theme-icon-sun" v-show="currentTheme === 'dark'" />
                <AppIcon name="moon" svg-id="theme-icon-moon" v-show="currentTheme === 'nord'" />
            </button>
        </div>
    </nav>
</template>
