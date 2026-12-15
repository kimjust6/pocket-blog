<script setup>
import { computed } from 'vue';
import AppIcon from '../layout/AppIcon.vue';

const props = defineProps({
    prevPost: { type: Object, default: null },
    nextPost: { type: Object, default: null },
    isClimbing: { type: Boolean, default: false },
});

const cards = computed(() => {
    const noun = props.isClimbing ? 'Log' : 'Post';
    return [
        { key: 'next', item: props.nextPost, label: `Newer ${noun}`, isRight: false },
        { key: 'prev', item: props.prevPost, label: `Older ${noun}`, isRight: true },
    ];
});
</script>

<template>
    <nav
        v-if="prevPost || nextPost"
        aria-label="Adjacent Posts"
        class="w-full mt-10 pt-8 border-t border-base-content/10 flex flex-col sm:flex-row justify-between items-stretch gap-4"
    >
        <template v-for="nav in cards" :key="nav.key">
            <router-link
                v-if="nav.item"
                :to="nav.item.link"
                class="w-full sm:w-80 card bg-base-100/60 backdrop-blur-md hover:bg-base-200 border border-accent/30 shadow-md p-5 rounded-xl no-underline transition-all duration-200 group flex flex-col justify-between"
                :class="nav.isRight ? 'sm:text-right' : ''"
            >
                <span
                    class="text-xs font-semibold uppercase tracking-wider text-accent flex items-center gap-1.5 mb-2"
                    :class="nav.isRight ? 'sm:justify-end' : ''"
                >
                    <AppIcon v-if="!nav.isRight" name="back" />
                    {{ nav.label }}
                    <AppIcon v-if="nav.isRight" name="next" />
                </span>
                <span class="text-base font-bold text-[#1B4368] dark:text-base-content group-hover:text-primary transition-colors duration-200 line-clamp-2">
                    {{ nav.item.title }}
                </span>
                <span class="text-xs text-base-content/60 mt-3">{{ nav.item.formattedDate }}</span>
            </router-link>
            <div v-else-if="!nav.isRight" class="hidden sm:block"></div>
        </template>
    </nav>
</template>
