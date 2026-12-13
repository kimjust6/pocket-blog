<script setup>
import { ref } from 'vue';
import AppIcon from '../layout/AppIcon.vue';

defineProps({
    modelValue: { type: String, default: '' },
    action: { type: String, required: true },
    placeholder: { type: String, default: 'Search...' },
    label: { type: String, default: 'Search' },
    loading: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue', 'submit', 'clear']);
const inputRef = ref(null);

function focusInput(opts) {
    if (!inputRef.value) return;
    try {
        inputRef.value.focus(opts);
    } catch {
        inputRef.value.focus();
    }
}

defineExpose({ focusInput });

function onInput(e) {
    emit('update:modelValue', e.target.value);
}
</script>

<template>
    <form role="search" :action="action" method="get" @submit.prevent="emit('submit')" class="my-6 flex justify-center w-full">
        <div class="relative w-full max-w-xl">
            <label for="site-search-input" class="sr-only">{{ label }}</label>
            <input
                type="text"
                inputmode="search"
                role="searchbox"
                name="query"
                id="site-search-input"
                autocomplete="off"
                :value="modelValue"
                @input="onInput"
                ref="inputRef"
                class="input input-bordered w-full rounded-full bg-base-100 border border-base-content/30 pl-5 pr-24 text-base focus:outline-none focus:ring-2 focus:ring-primary shadow-sm [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden [&::-webkit-search-results-button]:hidden [&::-webkit-search-results-decoration]:hidden"
                :placeholder="placeholder"
                :aria-label="label"
            />
            <div class="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1" style="right: 0.75rem">
                <span v-if="loading && modelValue" class="loading loading-spinner loading-xs text-primary mr-1" aria-hidden="true"></span>
                <button
                    v-show="modelValue"
                    @click="emit('clear')"
                    class="btn btn-ghost btn-xs btn-circle opacity-70 hover:opacity-100 text-base-content"
                    type="button"
                    aria-label="Clear search"
                >
                    <AppIcon name="close" />
                </button>
                <button type="submit" class="btn btn-primary btn-sm btn-circle shrink-0" aria-label="Submit search">
                    <AppIcon name="search" />
                </button>
            </div>
        </div>
    </form>
</template>
