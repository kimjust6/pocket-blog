<script setup>
import AppIcon from '../layout/AppIcon.vue';
import PostBadgeList from './PostBadgeList.vue';
import { IMAGE_SIZES, applyImageFallback } from '../../services/blogService';
import { trackPostClick } from '../../services/analyticsService';

defineProps({
    post: { type: Object, required: true },
});

const heroSizes = IMAGE_SIZES.hero;

function onImageError(e) {
    applyImageFallback(e?.target);
}
</script>

<template>
    <div class="mb-24">
        <router-link :to="post.link" class="no-underline group" @click="trackPostClick(post)">
            <div
                class="card w-full lg:card-side glass-card shadow-2xl lg:shadow-xl blog-card-transition overflow-hidden rounded-xl relative"
                :style="'--blog-card-id: blog-card-' + post.id"
            >
                <span
                    class="absolute py-1 px-2 sm:py-2 sm:px-4 bg-accent/90 backdrop-blur-md border border-accent-content/20 shadow-lg text-accent-content text-xs md:text-sm lg:text-base font-semibold uppercase tracking-wide z-10 rounded-full"
                    style="position-anchor: --blog-image; bottom: calc(anchor(bottom) + 0.75rem); left: calc(anchor(left) + 0.75rem); view-transition-name: latest-post-badge"
                >
                    Latest Post
                </span>
                <figure v-if="post.heroImageUrl" class="lg:w-1/2 h-auto m-0 rounded-t-lg lg:rounded-t-none lg:rounded-l-lg">
                    <img
                        :src="post.heroImageUrl"
                        :srcset="post.imageSrcset || null"
                        :sizes="post.imageSrcset ? heroSizes : null"
                        :alt="post.title"
                        @error="onImageError"
                        class="w-full h-full object-cover blog-image-transition rounded-t-lg lg:rounded-t-none lg:rounded-l-lg"
                        :style="'--blog-image-id: blog-image-' + post.id + '; anchor-name: --blog-image'"
                        width="610"
                        height="407"
                        fetchpriority="high"
                        decoding="async"
                    />
                </figure>
                <div class="card-body lg:w-1/2 justify-center blog-body-transition p-8 md:p-12">
                    <h2
                        class="card-title text-3xl md:text-4xl font-bold text-secondary mt-0 blog-title-transition"
                        :style="'--blog-title-id: blog-title-' + post.id"
                    >
                        {{ post.title }}
                    </h2>
                    <PostBadgeList
                        :badges="post.badges || []"
                        :item-is-climbing="!!post.itemIsClimbing"
                        size-class="lg:badge-lg"
                        wrap-class="flex flex-wrap pb-4 gap-2"
                        :stop-propagation="true"
                    />
                    <p class="text-lg text-base-content mt-4 line-clamp-4">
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
            </div>
        </router-link>
    </div>
</template>
