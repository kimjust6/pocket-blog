<script setup>
defineEmits(['retry']);
</script>

<template>
    <section class="flex min-h-[calc(100vh-12rem)] flex-col items-center justify-center bg-base-200 px-6 py-16 text-center">
        <h1 class="mb-4 text-4xl font-bold text-accent">Unable to load content</h1>
        <p class="mb-6 text-lg text-base-content">
            Something went wrong while fetching this page. Please check your connection and try again.
        </p>
        <button type="button" @click="$emit('retry')" class="btn btn-primary">Retry</button>
    </section>
</template>
