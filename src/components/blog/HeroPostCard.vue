<script setup>
import AppIcon from '../layout/AppIcon.vue';
import PostBadgeList from './PostBadgeList.vue';
import { IMAGE_SIZES, applyImageFallback } from '../../services/blogService';
import { trackPostClick } from '../../services/analyticsService';
import { usePostStore } from '../../stores/post';

const props = defineProps({
    post: { type: Object, required: true },
});

const postStore = usePostStore();
const heroSizes = IMAGE_SIZES.hero;

function prefetchPost() {
    postStore.prefetchPostOnIntent(props.post);
}

function onImageError(e) {
    applyImageFallback(e?.target);
}
</script>

<template>
    <div class="mb-24">
        <article
            class="card w-full lg:card-side glass-card shadow-2xl lg:shadow-xl blog-card-transition overflow-hidden rounded-xl relative group"
            :style="'--blog-card-id: blog-card-' + post.id"
            @pointerenter="prefetchPost"
            @focusin="prefetchPost"
        >
            <div v-if="post.heroImageUrl" class="lg:w-1/2 relative bg-base-100/80 dark:bg-black/40 border-b lg:border-b-0 lg:border-r border-secondary/20">
                <figure class="w-full h-full m-0 rounded-t-lg lg:rounded-t-none lg:rounded-l-lg overflow-hidden">
                    <img
                        :src="post.heroImageUrl"
                        :srcset="post.imageSrcset || null"
                        :sizes="post.imageSrcset ? heroSizes : null"
                        :alt="post.title"
                        @error="onImageError"
                        class="w-full h-full object-cover blog-image-transition rounded-t-lg lg:rounded-t-none lg:rounded-l-lg"
                        :style="'--blog-image-id: blog-image-' + post.id"
                        width="610"
                        height="407"
                        fetchpriority="high"
                        decoding="async"
                    />
                </figure>
                <span
                    class="absolute bottom-3 left-3 py-1 px-2.5 sm:py-1.5 sm:px-3.5 bg-accent/90 backdrop-blur-md border border-accent-content/20 shadow-lg text-accent-content text-xs md:text-sm font-semibold uppercase tracking-wide z-10 rounded-full pointer-events-none"
                    style="view-transition-name: latest-post-badge"
                >
                    Latest Post
                </span>
            </div>
            <div class="card-body lg:w-1/2 justify-center blog-body-transition p-8 md:p-12">
                <h2
                    class="card-title text-3xl md:text-4xl font-bold text-secondary mt-0 blog-title-transition"
                    :style="'--blog-title-id: blog-title-' + post.id"
                >
                    <router-link
                        :to="post.link"
                        class="no-underline text-inherit after:absolute after:inset-0 after:z-0"
                        @click="trackPostClick(post)"
                    >
                        <AppIcon
                            v-if="post.itemIsClimbing"
                            name="mountain"
                            icon-class="inline-block w-7 h-7 md:w-8 md:h-8 -mt-1 text-secondary dark:text-primary"
                        />
                        <span v-else class="font-mono text-secondary dark:text-primary" aria-hidden="true">$</span>
                        {{ post.title }}
                    </router-link>
                </h2>
                <PostBadgeList
                    :badges="post.badges || []"
                    :item-is-climbing="!!post.itemIsClimbing"
                    size-class="lg:badge-lg"
                    wrap-class="flex flex-wrap pb-4 gap-2"
                    :stop-propagation="false"
                    :max-tags="3"
                />
                <p class="text-lg text-base-content mt-4 line-clamp-4 grow-0">
                    {{ post.previewText }}
                </p>
                <div class="text-sm text-base-content/60 flex items-center gap-2 mt-2">
                    <span>{{ post.formattedDate }}</span>
                    <template v-if="post.readingTime">
                        <span>•</span>
                        <span class="inline-flex items-center gap-1 opacity-75">
                            <AppIcon name="clock" />
                            {{ post.readingTime }}
                        </span>
                    </template>
                </div>
            </div>
        </article>
    </div>
</template>
