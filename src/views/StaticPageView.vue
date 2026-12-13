<script setup>
import { watch } from 'vue';
import { DEFAULT_SITE_NAME, useConfigStore } from '../stores/config';

const props = defineProps({
    heading: { type: String, default: '' },
    sections: { type: Array, default: () => [] },
    siteName: { type: String, default: DEFAULT_SITE_NAME },
    onEnter: { type: Function, default: null },
});

const configStore = useConfigStore();
const resolvedSiteName = props.siteName || configStore.siteName || DEFAULT_SITE_NAME;
if (typeof props.onEnter === 'function') props.onEnter();

watch(
    () => props.heading,
    () => {
        if (typeof document !== 'undefined') {
            document.title = props.heading ? `${props.heading} | ${resolvedSiteName}` : resolvedSiteName;
        }
    },
    { immediate: true }
);
</script>

<template>
    <div class="mx-auto max-w-4xl px-4 py-12">
        <h1 v-if="heading" class="text-3xl font-bold mb-6 text-accent">{{ heading }}</h1>
        <div class="space-y-6 text-base-content">
            <section v-for="sec in sections" :key="sec.title">
                <h2 class="text-xl font-semibold text-secondary mb-2">{{ sec.title }}</h2>
                <p class="leading-relaxed">{{ sec.body }}</p>
            </section>
        </div>
    </div>
</template>
