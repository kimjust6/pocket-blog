<script setup>
defineProps({
    currentPage: { type: Number, required: true },
    totalPages: { type: Number, required: true },
    pageLocation: { type: Function, required: true },
});
</script>

<template>
    <nav aria-label="Pagination" class="flex justify-center my-12">
        <div class="join">
            <button
                v-if="currentPage <= 1"
                class="join-item btn btn-sm btn-disabled"
                aria-label="Previous page"
                disabled
                aria-disabled="true"
            >
                «
            </button>
            <router-link v-else :to="pageLocation(currentPage - 1)" class="join-item btn btn-sm" aria-label="Previous page">
                «
            </router-link>

            <router-link
                v-for="i in totalPages"
                :key="i"
                :to="pageLocation(i)"
                class="join-item btn btn-sm"
                :class="{ 'btn-active btn-accent text-accent-content font-bold shadow-md dark:shadow-accent/30': currentPage === i }"
                :aria-current="currentPage === i ? 'page' : null"
                :aria-label="'Page ' + i"
            >
                {{ i }}
            </router-link>

            <button
                v-if="currentPage >= totalPages"
                class="join-item btn btn-sm btn-disabled"
                aria-label="Next page"
                disabled
                aria-disabled="true"
            >
                »
            </button>
            <router-link v-else :to="pageLocation(currentPage + 1)" class="join-item btn btn-sm" aria-label="Next page">
                »
            </router-link>
        </div>
    </nav>
</template>
