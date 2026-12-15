<script setup>
import { ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import NotFoundView from './NotFoundView.vue';
import RouteErrorView from './RouteErrorView.vue';
import PostBadgeList from '../components/blog/PostBadgeList.vue';
import AppIcon from '../components/layout/AppIcon.vue';
import ProseContent from '../components/blog/ProseContent.vue';
import AdjacentPostsNav from '../components/blog/AdjacentPostsNav.vue';
import { useRouteLoader } from '../composables/useRouteLoader';
import { IMAGE_SIZES, applyImageFallback, safeDecodePath } from '../services/blogService';
import { useConfigStore } from '../stores/config';
import { useFeedStore } from '../stores/feed';
import { usePostStore } from '../stores/post';

const props = defineProps({
    isClimbing: { type: Boolean, default: false },
});

const route = useRoute();
const router = useRouter();
const configStore = useConfigStore();
const feedStore = useFeedStore();
const postStore = usePostStore();

const { loading, fetchError, runLoad } = useRouteLoader();
const post = shallowRef(null);
const notFound = ref(false);
const detailSizes = IMAGE_SIZES.detail;

function applyDetailEntry(entry) {
    const json = entry.data || {};
    if (!entry.found) {
        post.value = null;
        notFound.value = true;
        if (typeof document !== 'undefined') {
            document.title = json.pageTitle || configStore.siteName;
        }
        return;
    }
    post.value = json.post;
    notFound.value = false;
    if (json.pageTitle && typeof document !== 'undefined') {
        document.title = json.pageTitle;
    }
}

function loadPost() {
    return runLoad({
        tryHydrate: () => {
            const hydratedPost = feedStore.consumeInitialPayload(
                'post-detail',
                (p) => !!p.post?.isClimbing === !!props.isClimbing
            );
            if (hydratedPost) {
                post.value = hydratedPost.post;
                notFound.value = false;
                if (hydratedPost.pageTitle && typeof document !== 'undefined') {
                    document.title = hydratedPost.pageTitle;
                }
                return hydratedPost;
            }
            const hydratedNotFound = feedStore.consumeInitialPayload('not-found');
            if (hydratedNotFound) {
                post.value = null;
                notFound.value = true;
                if (typeof document !== 'undefined') {
                    document.title = hydratedNotFound.pageTitle || configStore.siteName;
                }
                return hydratedNotFound;
            }
            return null;
        },
        tryPrefetch: () => {
            const prefetched = postStore.consumeResolvedPayload(route.fullPath);
            if (prefetched && prefetched.entry) {
                applyDetailEntry(prefetched.entry);
                return prefetched;
            }
            return null;
        },
        fetchRemote: (signal) => {
            notFound.value = false;
            return postStore.fetchSinglePost(props.isClimbing, route.params, signal);
        },
        onSuccess: (entry) => {
            applyDetailEntry(entry);
            const canonicalPath = entry.data?.canonicalPath;
            if (entry.found && canonicalPath && safeDecodePath(route.path) !== safeDecodePath(canonicalPath)) {
                router.replace(canonicalPath);
            }
        },
    });
}

function goBack() {
    if (typeof window !== 'undefined' && window.history.state && window.history.state.back) {
        router.back();
    } else {
        router.push(post.value?.backLink || (props.isClimbing ? '/climbing' : '/blog/posts'));
    }
}

function onImageError(e) {
    applyImageFallback(e?.target);
}

watch(
    () => [props.isClimbing, route.fullPath],
    () => loadPost(),
    { immediate: true }
);
</script>

<template>
    <NotFoundView v-if="notFound" :site-name="configStore.siteName" />
    <RouteErrorView v-else-if="fetchError" @retry="loadPost" />
    <div v-else-if="loading && !post" class="bg-base-200 py-24 min-h-[calc(100vh-12.54rem)] flex justify-center items-start">
        <span class="loading loading-spinner loading-lg text-accent" role="status" aria-label="Loading post"></span>
    </div>
    <div
        v-else-if="post"
        class="hero bg-base-200 py-12 min-h-[calc(100vh-12.54rem)] flex flex-col items-center justify-start blog-card-transition"
        :style="'--blog-card-id: blog-card-' + post.id"
    >
        <div class="hero-content max-w-4xl 2xl:max-w-6xl flex flex-col w-full gap-0">
            <img
                v-if="post.imageUrl"
                :src="post.imageUrl"
                :srcset="post.imageSrcset || null"
                :sizes="post.imageSrcset ? detailSizes : null"
                @error="onImageError"
                class="rounded-xl shadow-lg w-full h-auto max-h-96 2xl:max-h-[30rem] object-cover m-0 mb-6 blog-image-transition"
                :style="'--blog-image-id: blog-image-' + post.id + '; aspect-ratio: 16/9;'"
                :alt="post.coverImageAlt || post.title"
                width="896"
                height="504"
                fetchpriority="high"
                decoding="async"
            />

            <div class="w-full pt-4 sm:pt-6 pb-6 sm:pb-8 border-b border-base-content/10 flex flex-col gap-4">
                <div class="flex flex-col items-center gap-1.5">
                    <h1
                        class="text-3xl sm:text-4xl md:text-5xl font-bold text-accent leading-tight blog-title-transition text-center m-0"
                        :style="'--blog-title-id: blog-title-' + post.id"
                    >
                        {{ post.title }}
                    </h1>
                    <span
                        v-if="post.readingTime"
                        class="inline-flex sm:hidden items-center gap-1.5 text-xs text-base-content/70"
                    >
                        <AppIcon name="clock" />
                        {{ post.readingTime }}
                    </span>
                </div>

                <PostBadgeList
                    :badges="post.badges || []"
                    :item-is-climbing="!!post.isClimbing"
                    size-class="lg:badge-lg"
                    wrap-class="flex flex-wrap justify-center sm:justify-start gap-2"
                    :stop-propagation="false"
                />

                <div class="flex flex-col gap-3 w-full text-sm text-base-content">
                    <div class="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
                        <button
                            type="button"
                            @click="goBack"
                            class="btn btn-outline btn-accent h-10 min-h-[40px] sm:btn-sm sm:min-h-[2rem] gap-2 rounded-full transition-all duration-200"
                        >
                            <AppIcon name="back" />
                            Back
                        </button>
                        <router-link
                            :to="post.backLink"
                            class="btn btn-accent h-10 min-h-[40px] sm:btn-sm sm:min-h-[2rem] gap-2 rounded-full transition-all duration-200"
                        >
                            <AppIcon :name="post.isClimbing ? 'mountain' : 'code'" />
                            {{ post.backLabel }}
                        </router-link>
                    </div>
                    <div class="flex items-center justify-between gap-4 w-full text-xs text-base-content/75">
                        <span
                            v-if="post.readingTime"
                            class="hidden sm:inline-flex items-center gap-1.5 text-base-content/70"
                        >
                            <AppIcon name="clock" />
                            {{ post.readingTime }}
                        </span>
                        <div class="text-right flex flex-col items-end gap-1 ml-auto">
                            <div>
                                {{ post.dateLabel }}:
                                <time v-if="post.dateIso" :datetime="post.dateIso" class="font-semibold text-base-content">
                                    {{ post.formattedDate }}
                                </time>
                                <span v-else class="font-semibold text-base-content">{{ post.formattedDate }}</span>
                            </div>
                            <div v-if="post.formattedUpdated">
                                Updated:
                                <time v-if="post.updatedIso" :datetime="post.updatedIso" class="font-semibold text-base-content">
                                    {{ post.formattedUpdated }}
                                </time>
                                <span v-else class="font-semibold text-base-content">{{ post.formattedUpdated }}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <ProseContent :content="post.cleanContent" :secondary-content="post.cleanContent2 || ''" />

            <AdjacentPostsNav :prev-post="post.prevPost" :next-post="post.nextPost" :is-climbing="!!post.isClimbing" />
        </div>
    </div>
</template>
