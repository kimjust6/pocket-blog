<script setup>
import { nextTick, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { enhanceCodeBlocks } from '../../utils/codeBlocks';

const props = defineProps({
    content: { type: String, default: '' },
    secondaryContent: { type: String, default: '' },
});

const emit = defineEmits(['image-click']);

const router = useRouter();
const proseRef = ref(null);

function runEnhancements() {
    nextTick(() => {
        if (proseRef.value) {
            enhanceCodeBlocks(proseRef.value);
        }
    });
}

onMounted(runEnhancements);
watch(() => [props.content, props.secondaryContent], runEnhancements);

function handleProseClick(event) {
    const img = event.target?.closest ? event.target.closest('img') : null;
    if (img && !img.closest('a')) {
        emit('image-click', {
            src: img.currentSrc || img.src,
            alt: img.alt || '',
        });
        return;
    }

    const anchor = event.target?.closest ? event.target.closest('a') : null;
    if (!anchor || !anchor.href) return;
    if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;

    try {
        const url = new URL(anchor.href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        if (
            url.pathname.startsWith('/api/') ||
            url.pathname.startsWith('/_/') ||
            url.pathname.startsWith('/clippy/') ||
            url.pathname.endsWith('.xml') ||
            url.pathname.endsWith('.txt')
        ) {
            return;
        }
        event.preventDefault();
        router.push(url.pathname + url.search + url.hash);
    } catch {
        // Ignore invalid URLs
    }
}
</script>

<template>
    <div ref="proseRef" class="w-full px-0 sm:px-4 pt-8 pb-8 rounded-xl" @click="handleProseClick">
        <div class="prose max-w-none text-base-content min-w-0 w-full font-normal leading-relaxed prose-img:rounded-xl prose-img:cursor-zoom-in" v-html="content"></div>
        <div
            v-if="secondaryContent"
            class="prose max-w-none text-base-content mt-6 min-w-0 w-full font-normal leading-relaxed prose-img:rounded-xl prose-img:cursor-zoom-in"
            v-html="secondaryContent"
        ></div>
    </div>
</template>
