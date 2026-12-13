<script setup>
import { computed } from 'vue';
import AppIcon from '../layout/AppIcon.vue';
import { DEFAULT_SITE_NAME, useConfigStore } from '../../stores/config';

defineProps({
    siteName: { type: String, default: DEFAULT_SITE_NAME },
    socials: { type: Array, default: () => [] },
});

const DEFAULT_HERO_CARDS = [
    {
        href: '/blog/posts',
        cardClass: 'mockup-code text-primary',
        prefixText: '$',
        iconName: null,
        description: 'read about the lessons I have learned (from the mistakes I have made).',
    },
    {
        href: '/climbing',
        cardClass: 'card text-secondary',
        prefixText: null,
        iconName: 'mountain',
        description: 'read about my climbing progression, projects, and (hopefully) sends',
    },
];

const configStore = useConfigStore();
const heroCards = computed(() =>
    Array.isArray(configStore.heroCards) && configStore.heroCards.length > 0
        ? configStore.heroCards
        : DEFAULT_HERO_CARDS
);
</script>

<template>
    <div class="hero bg-base-100 not-prose bg-cover bg-center -mt-16">
        <div class="hero-content pt-24 lg:pt-36 text-center text-base-content">
            <div class="max-w-4xl bg-base-100/60 backdrop-blur-lg md:p-8 rounded-xl">
                <router-link to="/" class="no-underline" aria-label="Go to Homepage">
                    <h1 class="text-5xl font-bold text-accent">
                        {{ siteName }}
                    </h1>
                </router-link>
                <nav class="py-6 lg:py-12" aria-label="Social links">
                    <ul class="flex flex-row flex-wrap justify-center gap-4">
                        <li v-for="social in socials" :key="social.name">
                            <div class="tooltip tooltip-bottom" :data-tip="social.name">
                                <a
                                    :href="social.url"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="w-12 h-12 flex items-center justify-center rounded-full border border-base-content/30 hover:border-secondary hover:text-secondary transition-all duration-200 group"
                                    :aria-label="social.name"
                                >
                                    <AppIcon :name="social.name.toLowerCase()" />
                                    <span class="sr-only">{{ social.name }} (opens in a new tab)</span>
                                </a>
                            </div>
                        </li>
                    </ul>
                </nav>
                <div class="flex flex-col lg:flex-row items-stretch justify-center w-full gap-2 lg:gap-0">
                    <template v-for="(card, idx) in heroCards" :key="card.href">
                        <div v-if="idx > 0" class="divider lg:divider-horizontal my-0 lg:mx-4"></div>
                        <router-link :to="card.href" class="no-underline flex-1 flex flex-col w-full max-w-xl mx-auto group">
                            <div
                                :class="card.cardClass"
                                class="text-left glass-card px-4 sm:px-12 py-8 flex-1 flex flex-col justify-center blog-card-transition"
                            >
                                <div class="flex py-4 text-base transition-all text-base-content font-mono items-start">
                                    <span v-if="card.prefixText" class="mr-4 select-none text-accent font-bold">{{ card.prefixText }}</span>
                                    <span
                                        v-else-if="card.iconName"
                                        class="mr-4 select-none text-accent shrink-0 inline-flex items-center justify-center h-6"
                                    >
                                        <AppIcon :name="card.iconName" icon-class="w-4 h-4 translate-y-1" />
                                    </span>
                                    <span class="text-wrap break-words">{{ card.description }}</span>
                                </div>
                            </div>
                        </router-link>
                    </template>
                </div>
            </div>
        </div>
    </div>
</template>
