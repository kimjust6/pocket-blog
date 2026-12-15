<script setup>
defineProps({
    navigation: { type: Array, default: () => [] },
});

defineEmits(['close']);
</script>

<template>
    <div class="drawer-side z-50">
        <label for="my-drawer-3" aria-label="Close sidebar navigation" class="drawer-overlay"></label>
        <nav
            aria-label="Mobile Navigation"
            class="min-h-full w-72 max-w-[82vw] bg-base-200/90 backdrop-blur-xl border-r border-base-content/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-3 shadow-2xl"
        >
            <div class="flex items-center justify-between pb-3 border-b border-base-content/10">
                <label
                    for="my-drawer-3"
                    aria-label="Close sidebar navigation"
                    @mousedown.prevent
                    class="hamburger-btn group flex items-center justify-center w-11 h-11 rounded-xl cursor-pointer bg-transparent text-base-content hover:text-accent focus:outline-none active:scale-95 transition-all duration-200"
                >
                    <svg class="hamburger-svg" viewBox="0 0 32 32" aria-hidden="true">
                        <path
                            class="hamburger-line hamburger-line-top-bottom"
                            d="M27 10 13 10C10.8 10 9 8.2 9 6 9 3.5 10.8 2 13 2 15.2 2 17 3.8 17 6L17 26C17 28.2 18.8 30 21 30 23.2 30 25 28.2 25 26 25 23.8 23.2 22 21 22L7 22"
                        />
                        <path class="hamburger-line" d="M7 16 27 16" />
                    </svg>
                </label>
                <span class="text-xs font-semibold uppercase tracking-wider text-base-content/50 pr-2">Menu</span>
            </div>
            <ul class="menu p-0 gap-1.5 w-full">
                <li>
                    <router-link
                        to="/"
                        @click="$emit('close')"
                        class="flex items-center min-h-[46px] px-4 py-3 rounded-xl text-base font-medium text-base-content hover:bg-base-content/10 hover:text-secondary active:scale-[0.98] transition-all duration-150"
                        :class="{ 'bg-accent/15 text-accent font-semibold': $route.path === '/' }"
                    >
                        Home
                    </router-link>
                </li>
                <li v-for="item in navigation" :key="item.url">
                    <router-link
                        :to="item.url"
                        @click="$emit('close')"
                        class="flex items-center min-h-[46px] px-4 py-3 rounded-xl text-base font-medium text-base-content hover:bg-base-content/10 hover:text-secondary active:scale-[0.98] transition-all duration-150"
                        active-class="bg-accent/15 text-accent font-semibold"
                    >
                        {{ item.title }}
                    </router-link>
                </li>
            </ul>
        </nav>
    </div>
</template>
