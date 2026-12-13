<script setup>
import { DEFAULT_SITE_NAME, useConfigStore } from '../stores/config';

const props = defineProps({
    siteName: { type: String, default: DEFAULT_SITE_NAME },
    onEnter: { type: Function, default: null },
});

const configStore = useConfigStore();
const resolvedSiteName = props.siteName || configStore.siteName || DEFAULT_SITE_NAME;
if (typeof props.onEnter === 'function') props.onEnter();
if (typeof document !== 'undefined') {
    document.title = `404 - Page Not Found | ${resolvedSiteName}`;
}
</script>

<template>
    <section class="flex min-h-[calc(100vh-12rem)] flex-col items-center justify-center bg-base-200 px-6 py-16 text-center">
        <h1 class="mb-4 text-5xl font-bold text-accent">404 - Page Not Found</h1>
        <p class="mb-6 text-lg text-base-content">Oops! The page you're looking for doesn't exist.</p>
        <router-link to="/" class="btn btn-accent">Go Back to Home</router-link>
    </section>
</template>
