<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppIcon from '../layout/AppIcon.vue';

const props = defineProps({
    badges: { type: Array, default: () => [] },
    itemIsClimbing: { type: Boolean, default: false },
    sizeClass: { type: String, default: '' },
    wrapClass: { type: String, default: 'flex flex-wrap gap-2' },
    stopPropagation: { type: Boolean, default: false },
    maxTags: { type: Number, default: 0 },
});

const expanded = ref(false);

const visibleBadges = computed(() =>
    props.maxTags > 0 && !expanded.value ? props.badges.slice(0, props.maxTags) : props.badges
);
const hiddenCount = computed(() =>
    expanded.value ? 0 : Math.max(0, props.badges.length - visibleBadges.value.length)
);

const router = useRouter();

function badgeLocation(badge) {
    return {
        path: props.itemIsClimbing ? '/climbing' : '/blog/posts',
        query: { query: badge.query || badge.text || badge },
    };
}

function onBadgeClick(badge) {
    router.push(badgeLocation(badge));
}
</script>

<template>
    <div :class="wrapClass">
        <template v-for="(badge, idx) in visibleBadges" :key="idx + '-' + (badge.text || badge)">
            <span
                v-if="stopPropagation"
                role="button"
                tabindex="0"
                @click.prevent.stop="onBadgeClick(badge)"
                @keydown.enter.prevent.stop="onBadgeClick(badge)"
                @keydown.space.prevent.stop="onBadgeClick(badge)"
                class="badge tag-pill"
                :class="sizeClass"
            >
                <AppIcon
                    v-if="badge.isLocation"
                    name="location"
                    icon-class="h-3.5 w-3.5 mr-1 inline-block transition-transform duration-200"
                />
                {{ badge.text || badge }}
            </span>
            <router-link v-else :to="badgeLocation(badge)" class="no-underline">
                <span class="badge tag-pill group" :class="sizeClass">
                    <AppIcon
                        v-if="badge.isLocation"
                        name="location"
                        icon-class="h-3.5 w-3.5 mr-1 inline-block transition-transform duration-200"
                    />
                    {{ badge.text || badge }}
                </span>
            </router-link>
        </template>
        <span
            v-if="hiddenCount > 0"
            role="button"
            tabindex="0"
            aria-expanded="false"
            :aria-label="`Show ${hiddenCount} more tag${hiddenCount === 1 ? '' : 's'}`"
            @click.prevent.stop="expanded = true"
            @keydown.enter.prevent.stop="expanded = true"
            @keydown.space.prevent.stop="expanded = true"
            class="badge tag-pill opacity-75"
            :class="sizeClass"
            :title="`${hiddenCount} more tag${hiddenCount === 1 ? '' : 's'}`"
        >
            +{{ hiddenCount }}
        </span>
    </div>
</template>
