<script setup>
import { useRouter } from 'vue-router';
import AppIcon from '../layout/AppIcon.vue';
import PostBadgeList from './PostBadgeList.vue';
import { IMAGE_SIZES, applyImageFallback } from '../../services/blogService';
import { trackPostClick } from '../../services/analyticsService';

defineProps({
    blog: { type: Object, required: true },
    isLcp: { type: Boolean, default: false },
});

const router = useRouter();
const gridSizes = IMAGE_SIZES.grid;

function navigateToQuery(itemIsClimbing, query) {
    const path = itemIsClimbing ? '/climbing' : '/blog/posts';
    router.push({ path, query: { query } });
}

function onImageError(e) {
    applyImageFallback(e?.target);
}
</script>

<template>
    <router-link :to="blog.link" class="no-underline group" @click="trackPostClick(blog)">
        <div
            class="card glass-card shadow-xl blog-card-transition overflow-hidden rounded-xl"
            :style="'--blog-card-id: blog-card-' + blog.id"
        >
            <figure v-if="blog.gridImageUrl" class="h-auto md:h-48 overflow-hidden m-0 rounded-t-lg relative">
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
                    role="button"
                    tabindex="0"
                    @click.prevent.stop="navigateToQuery(blog.itemIsClimbing, blog.location)"
                    @keydown.enter.prevent.stop="navigateToQuery(blog.itemIsClimbing, blog.location)"
                    @keydown.space.prevent.stop="navigateToQuery(blog.itemIsClimbing, blog.location)"
                    class="location-pill"
                >
                    <AppIcon name="location" />
                    {{ blog.location }}
                </div>
            </figure>
            <div class="card-body blog-body-transition p-6">
                <h2
                    class="card-title text-xl font-bold text-secondary my-0 blog-title-transition"
                    :style="'--blog-title-id: blog-title-' + blog.id"
                >
                    {{ blog.title }}
                </h2>
                <PostBadgeList
                    :badges="blog.badges || []"
                    :item-is-climbing="!!blog.itemIsClimbing"
                    size-class="badge-sm h-auto"
                    :stop-propagation="true"
                />
                <p class="text-sm text-base-content line-clamp-3">{{ blog.previewText }}</p>
                <div class="text-xs text-base-content/60 mt-2 flex items-center gap-1.5">
                    <span>{{ blog.formattedDate }}</span>
                    <template v-if="blog.readingTime">
                        <span>•</span>
                        <span class="opacity-75">{{ blog.readingTime }}</span>
                    </template>
                </div>
            </div>
        </div>
    </router-link>
</template>
