<script setup>
import AppIcon from '../layout/AppIcon.vue';
import PostBadgeList from './PostBadgeList.vue';
import { IMAGE_SIZES, applyImageFallback } from '../../services/blogService';
import { trackPostClick } from '../../services/analyticsService';
import { usePostStore } from '../../stores/post';

const props = defineProps({
    blog: { type: Object, required: true },
    isLcp: { type: Boolean, default: false },
});

const postStore = usePostStore();
const gridSizes = IMAGE_SIZES.grid;

function prefetchPost() {
    postStore.prefetchPostOnIntent(props.blog);
}

function locationRoute(itemIsClimbing, query) {
    return {
        path: itemIsClimbing ? '/climbing' : '/blog/posts',
        query: { query },
    };
}

function onImageError(e) {
    applyImageFallback(e?.target);
}
</script>

<template>
    <article
        class="card h-full flex flex-col glass-card blog-grid-card shadow-xl blog-card-transition overflow-hidden rounded-xl relative group"
        :style="'--blog-card-id: blog-card-' + blog.id"
        @pointerenter="prefetchPost"
        @focusin="prefetchPost"
    >
        <figure v-if="blog.gridImageUrl" class="h-auto md:h-48 overflow-hidden m-0 rounded-t-lg relative shrink-0 bg-base-100/80 dark:bg-black/40 border-b border-secondary/20">
            <img
                :src="blog.gridImageUrl"
                :srcset="blog.imageSrcset || null"
                :sizes="blog.imageSrcset ? gridSizes : null"
                :alt="blog.title"
                @error="onImageError"
                class="w-full h-auto md:h-48 object-cover blog-image-transition rounded-t-lg"
                :style="'--blog-image-id: blog-image-' + blog.id"
                width="350"
                height="192"
                decoding="async"
                :fetchpriority="isLcp ? 'high' : null"
                :loading="isLcp ? null : 'lazy'"
            />
            <div
                v-if="blog.location"
                class="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none"
                aria-hidden="true"
            ></div>
            <router-link
                v-if="blog.location"
                :to="locationRoute(blog.itemIsClimbing, blog.location)"
                class="location-pill no-underline"
            >
                <AppIcon name="location" />
                {{ blog.location }}
            </router-link>
        </figure>
        <div class="card-body blog-body-transition p-6 flex-1 flex flex-col">
            <h2
                class="card-title text-xl font-bold text-secondary my-0 blog-title-transition"
                :style="'--blog-title-id: blog-title-' + blog.id"
            >
                <router-link
                    :to="blog.link"
                    class="no-underline text-inherit after:absolute after:inset-0 after:z-0"
                    @click="trackPostClick(blog)"
                >
                    <AppIcon
                        v-if="blog.itemIsClimbing"
                        name="mountain"
                        icon-class="inline-block w-5 h-5 -mt-0.5 text-secondary dark:text-primary"
                    />
                    <span v-else class="font-mono text-secondary dark:text-primary" aria-hidden="true">$</span>
                    {{ blog.title }}
                </router-link>
            </h2>
            <PostBadgeList
                :badges="blog.badges || []"
                :item-is-climbing="!!blog.itemIsClimbing"
                size-class="badge-sm h-auto"
                :stop-propagation="false"
                :max-tags="3"
            />
            <p class="text-sm text-base-content line-clamp-3 grow-0">{{ blog.previewText }}</p>
            <div class="text-xs text-base-content/60 mt-auto pt-3 flex items-center gap-1.5">
                <span>{{ blog.formattedDate }}</span>
                <template v-if="blog.readingTime">
                    <span>•</span>
                    <span class="opacity-75">{{ blog.readingTime }}</span>
                </template>
            </div>
        </div>
    </article>
</template>
