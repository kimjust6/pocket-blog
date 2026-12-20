<script setup>
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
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
const articleRef = ref(null);
const scrollProgress = ref(0);
const linkCopied = ref(false);
const lightboxImage = ref(null);
let copyTimer = null;
let scrollTicking = false;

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

function updateScrollProgress() {
    scrollTicking = false;
    if (typeof window === 'undefined' || !articleRef.value) {
        scrollProgress.value = 0;
        return;
    }
    const rect = articleRef.value.getBoundingClientRect();
    const totalScrollable = rect.height - window.innerHeight;
    if (totalScrollable <= 0) {
        scrollProgress.value = 0;
        return;
    }
    const scrolled = Math.max(0, -rect.top);
    scrollProgress.value = Math.min(1, scrolled / totalScrollable);
}

function onScroll() {
    if (!scrollTicking) {
        scrollTicking = true;
        window.requestAnimationFrame(updateScrollProgress);
    }
}

function copyPostLink() {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(window.location.href).then(() => {
        linkCopied.value = true;
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
            linkCopied.value = false;
        }, 2000);
    }).catch(() => {});
}

function scrollToTop() {
    if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function setScrollLocked(locked) {
    if (typeof document === 'undefined') return;
    const value = locked ? 'hidden' : '';
    document.documentElement.style.overflow = value;
    if (document.body) {
        document.body.style.overflow = value;
    }
}

function openLightbox(img) {
    if (img && img.src) {
        lightboxImage.value = img;
    }
}

function closeLightbox() {
    lightboxImage.value = null;
}

function onKeydown(e) {
    if (e.key === 'Escape' && lightboxImage.value) {
        closeLightbox();
    }
}

onMounted(() => {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeydown);
    updateScrollProgress();
});

onBeforeUnmount(() => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('keydown', onKeydown);
    setScrollLocked(false);
    if (copyTimer) clearTimeout(copyTimer);
});

watch(lightboxImage, (img) => {
    setScrollLocked(Boolean(img));
});

watch(
    () => [props.isClimbing, route.fullPath],
    () => {
        scrollProgress.value = 0;
        lightboxImage.value = null;
        loadPost();
    },
    { immediate: true }
);
</script>

<template>
    <NotFoundView v-if="notFound" :site-name="configStore.siteName" />
    <RouteErrorView v-else-if="fetchError" @retry="loadPost" />
    <div v-else-if="loading && !post" class="bg-base-200 py-24 min-h-[calc(100vh-12.54rem)] flex justify-center items-start">
        <span class="loading loading-spinner loading-lg text-accent" role="status" aria-label="Loading post"></span>
    </div>
    <article
        v-else-if="post"
        ref="articleRef"
        class="hero bg-base-200 py-8 sm:py-12 min-h-[calc(100vh-12.54rem)] flex flex-col items-center justify-start blog-card-transition relative"
        :style="'--blog-card-id: blog-card-' + post.id"
    >
        <!-- Reading Progress Bar -->
        <div class="fixed top-16 left-0 right-0 z-30 h-0.5 bg-base-content/10 pointer-events-none reading-progress-bar transition-transform duration-300 ease-out" aria-hidden="true">
            <div
                class="h-full bg-accent origin-left transition-transform duration-75"
                :style="{ transform: `scaleX(${scrollProgress})` }"
            ></div>
        </div>

        <div class="hero-content max-w-5xl 2xl:max-w-6xl flex flex-col w-full gap-0">
            <img
                v-if="post.imageUrl"
                :src="post.imageUrl"
                :srcset="post.imageSrcset || null"
                :sizes="post.imageSrcset ? detailSizes : null"
                @error="onImageError"
                @click="openLightbox({ src: post.imageUrl, alt: post.coverImageAlt || post.title })"
                class="rounded-xl shadow-lg w-full h-auto max-h-96 2xl:max-h-[30rem] object-cover m-0 mb-6 blog-image-transition cursor-zoom-in"
                :style="'--blog-image-id: blog-image-' + post.id + '; aspect-ratio: 16/9;'"
                :alt="post.coverImageAlt || post.title"
                width="896"
                height="504"
                fetchpriority="high"
                decoding="async"
            />

            <header class="w-full pt-2 sm:pt-4 pb-6 sm:pb-8 border-b border-base-content/10 flex flex-col gap-4">
                <h1
                    class="text-3xl sm:text-4xl md:text-5xl font-bold text-base-content dark:text-accent leading-tight blog-title-transition text-center sm:text-left m-0"
                    :style="'--blog-title-id: blog-title-' + post.id"
                >
                    {{ post.title }}
                </h1>

                <div class="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1.5 text-sm text-base-content/75">
                    <span>
                        {{ post.dateLabel }}
                        <time v-if="post.dateIso" :datetime="post.dateIso" class="font-semibold text-base-content">
                            {{ post.formattedDate }}
                        </time>
                        <span v-else class="font-semibold text-base-content">{{ post.formattedDate }}</span>
                    </span>
                    <template v-if="post.formattedUpdated">
                        <span aria-hidden="true">•</span>
                        <span>
                            Updated
                            <time v-if="post.updatedIso" :datetime="post.updatedIso" class="font-semibold text-base-content">
                                {{ post.formattedUpdated }}
                            </time>
                            <span v-else class="font-semibold text-base-content">{{ post.formattedUpdated }}</span>
                        </span>
                    </template>
                    <template v-if="post.readingTime">
                        <span aria-hidden="true">•</span>
                        <span class="inline-flex items-center gap-1.5 text-base-content/75">
                            <AppIcon name="clock" />
                            {{ post.readingTime }}
                        </span>
                    </template>
                </div>

                <PostBadgeList
                    :badges="post.badges || []"
                    :item-is-climbing="!!post.isClimbing"
                    size-class="lg:badge-lg"
                    wrap-class="flex flex-wrap justify-center sm:justify-start gap-2"
                    :stop-propagation="false"
                />

                <!-- Navigation & Share Bar -->
                <div class="w-full flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div class="flex items-center gap-1.5">
                        <button
                            type="button"
                            @click="goBack"
                            class="btn btn-ghost btn-sm gap-1.5 rounded-full text-base-content/80 hover:text-base-content"
                        >
                            <AppIcon name="back" />
                            Back
                        </button>
                        <router-link
                            :to="post.backLink"
                            class="btn btn-ghost btn-sm gap-1.5 rounded-full text-accent hover:bg-accent/10"
                        >
                            <AppIcon :name="post.isClimbing ? 'mountain' : 'code'" />
                            {{ post.backLabel }}
                        </router-link>
                    </div>
                    <button
                        type="button"
                        @click="copyPostLink"
                        class="btn btn-ghost btn-sm gap-1.5 rounded-full text-base-content/80 hover:text-base-content"
                        :aria-label="linkCopied ? 'Link copied' : 'Copy link to post'"
                    >
                        <AppIcon :name="linkCopied ? 'check' : 'copy'" :icon-class="linkCopied ? 'h-4 w-4 text-success' : 'h-4 w-4'" />
                        <span class="hidden sm:inline">{{ linkCopied ? 'Copied' : 'Copy link' }}</span>
                    </button>
                </div>
            </header>

            <ProseContent
                :content="post.cleanContent"
                :secondary-content="post.cleanContent2 || ''"
                @image-click="openLightbox"
            />

            <div class="w-full flex justify-end pb-4">
                <button
                    type="button"
                    @click="scrollToTop"
                    class="btn btn-ghost btn-sm rounded-full gap-1.5 text-base-content/70 hover:text-base-content"
                >
                    ↑ Back to top
                </button>
            </div>

            <AdjacentPostsNav :prev-post="post.prevPost" :next-post="post.nextPost" :is-climbing="!!post.isClimbing" />
        </div>

        <!-- Image Lightbox Modal -->
        <div
            v-if="lightboxImage"
            role="dialog"
            aria-modal="true"
            aria-label="Image preview"
            class="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out overscroll-contain"
            @click="closeLightbox"
        >
            <button
                type="button"
                @click.stop="closeLightbox"
                class="btn btn-circle btn-sm bg-base-100/20 border-none text-white hover:bg-base-100/40 absolute top-4 right-4"
                aria-label="Close image preview"
            >
                <AppIcon name="close" />
            </button>
            <img
                :src="lightboxImage.src"
                :alt="lightboxImage.alt"
                class="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl cursor-default"
                @click.stop
            />
        </div>
    </article>
</template>
