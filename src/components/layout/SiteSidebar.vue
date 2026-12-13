<script setup>
defineProps({
    navigation: { type: Array, default: () => [] },
});

defineEmits(['close']);
</script>

<template>
    <div class="drawer-side z-50">
        <label for="my-drawer-3" aria-label="Close sidebar navigation" class="drawer-overlay"></label>
        <nav aria-label="Mobile Navigation" class="min-h-full w-80 bg-base-200/80 backdrop-blur-md p-4">
            <ul class="menu">
                <li v-for="item in navigation" :key="item.url">
                    <router-link :to="item.url" @click="$emit('close')">
                        {{ item.title }}
                    </router-link>
                </li>
            </ul>
        </nav>
    </div>
</template>
