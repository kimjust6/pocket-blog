<script setup>
import AppIcon from './AppIcon.vue';

defineProps({
    socials: { type: Array, default: () => [] },
    currentYear: { type: Number, required: true },
});
</script>

<template>
    <footer class="glass-surface border-t border-base-content/10">
        <div
            class="py-10 border-base-300 text-center text-sm text-base-content flex flex-col items-center justify-center px-14 gap-4"
        >
            <nav aria-label="Social media links">
                <ul class="text-base-content text-sm flex gap-6 flex-row flex-wrap justify-center items-center">
                    <li v-for="social in socials" :key="social.name">
                        <a
                            :href="social.url"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="font-medium text-base-content hover:text-secondary transition-colors duration-200 no-underline"
                        >
                            {{ social.name }}
                            <span class="sr-only">(opens in a new tab)</span>
                        </a>
                    </li>
                    <li>
                        <a
                            href="/rss.xml"
                            target="_blank"
                            rel="noopener alternate"
                            type="application/rss+xml"
                            class="font-medium text-base-content hover:text-secondary transition-colors duration-200 no-underline inline-flex items-center gap-1.5"
                            title="Subscribe via RSS"
                        >
                            <AppIcon name="rss" icon-class="w-4 h-4 inline-block text-secondary" />
                            RSS
                            <span class="sr-only">(RSS Feed)</span>
                        </a>
                    </li>
                </ul>
            </nav>
            <p class="opacity-60">&copy; {{ currentYear }} Justin K. All rights reserved.</p>
        </div>
    </footer>
</template>
