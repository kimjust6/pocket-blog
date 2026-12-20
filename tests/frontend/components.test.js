import { describe, it, expect, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import PostGridCard from '../../src/components/blog/PostGridCard.vue';
import PostBadgeList from '../../src/components/blog/PostBadgeList.vue';
import SiteNavbar from '../../src/components/layout/SiteNavbar.vue';
import BlogDetailView from '../../src/views/BlogDetailView.vue';
import { useFeedStore } from '../../src/stores/feed';
import { useThemeStore } from '../../src/stores/theme';

function makeTestRouter() {
    return createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', component: { template: '<div />' } },
            { path: '/blog/posts', component: { template: '<div />' } },
            { path: '/blog/posts/:title/:id', component: { template: '<div />' } },
            { path: '/climbing', component: { template: '<div />' } },
        ],
    });
}

describe('Vue 3 SFC components & theme store', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        document.documentElement.setAttribute('data-theme', 'dark');
    });

    it('renders PostGridCard with title, preview, badges, and location', async () => {
        const router = makeTestRouter();
        await router.push('/');
        await router.isReady();

        const wrapper = mount(PostGridCard, {
            props: {
                blog: {
                    id: 'post-1',
                    title: 'Testing Vite SFCs',
                    link: '/blog/posts/testing-vite-sfcs/post-1',
                    gridImageUrl: '/api/files/blog/post-1/cover.webp',
                    location: 'Squamish',
                    badges: [{ text: 'vue' }, { text: 'vite' }],
                    previewText: 'Migrated to Vite and Pinia.',
                    formattedDate: 'Dec 13, 2026',
                    readingTime: '3 min read',
                    itemIsClimbing: false,
                },
            },
            global: {
                plugins: [router],
            },
        });

        expect(wrapper.text()).toContain('Testing Vite SFCs');
        expect(wrapper.text()).toContain('Squamish');
        expect(wrapper.text()).toContain('vue');
        expect(wrapper.text()).toContain('3 min read');
    });

    it('emits toggle-theme from SiteNavbar and updates theme store', async () => {
        const router = makeTestRouter();
        await router.push('/');
        await router.isReady();

        const themeStore = useThemeStore();
        expect(themeStore.currentTheme).toBe('dark');

        const wrapper = mount(SiteNavbar, {
            props: {
                navigation: [{ title: 'Development', url: '/blog/posts' }],
                currentTheme: themeStore.currentTheme,
            },
            global: {
                plugins: [router],
            },
        });

        await wrapper.find('button[aria-label="Toggle theme"]').trigger('click');
        expect(wrapper.emitted('toggle-theme')).toBeTruthy();

        themeStore.toggleTheme();
        expect(themeStore.currentTheme).toBe('nord');
    });

    it('sets data-navbar-hidden on documentElement when scrolling down on mobile', async () => {
        const router = makeTestRouter();
        await router.push('/blog/posts/test/1');
        await router.isReady();

        const origInnerWidth = window.innerWidth;
        const origScrollY = window.scrollY;
        const origRaf = window.requestAnimationFrame;

        window.innerWidth = 375;
        Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
        window.requestAnimationFrame = (cb) => {
            cb();
            return 1;
        };

        const wrapper = mount(SiteNavbar, {
            props: {
                navigation: [{ title: 'Development', url: '/blog/posts' }],
                currentTheme: 'dark',
            },
            global: {
                plugins: [router],
            },
        });

        try {
            expect(document.documentElement.hasAttribute('data-navbar-hidden')).toBe(false);

            window.scrollY = 150;
            window.dispatchEvent(new Event('scroll'));
            await wrapper.vm.$nextTick();

            expect(document.documentElement.getAttribute('data-navbar-hidden')).toBe('true');

            window.scrollY = 100;
            window.dispatchEvent(new Event('scroll'));
            await wrapper.vm.$nextTick();

            expect(document.documentElement.hasAttribute('data-navbar-hidden')).toBe(false);
        } finally {
            wrapper.unmount();
            window.innerWidth = origInnerWidth;
            Object.defineProperty(window, 'scrollY', { value: origScrollY, writable: true, configurable: true });
            window.requestAnimationFrame = origRaf;
        }
    });

    it('disables page scroll when BlogDetailView lightbox is open and restores on close', async () => {
        const router = makeTestRouter();
        await router.push('/blog/posts/test-post/post-1');
        await router.isReady();

        const scriptEl = document.createElement('script');
        scriptEl.id = 'initial-route-data';
        scriptEl.type = 'application/json';
        scriptEl.textContent = JSON.stringify({
            type: 'post-detail',
            post: {
                id: 'post-1',
                title: 'Test Post',
                isClimbing: false,
                imageUrl: '/api/files/blog/post-1/cover.webp',
                coverImageAlt: 'Cover image',
                formattedDate: 'Dec 17, 2026',
                readingTime: '2 min read',
                badges: [],
                content1: '<p>Hello world</p>',
                content2: '',
                backLink: '/blog/posts',
            },
            pageTitle: 'Test Post',
        });
        document.head.appendChild(scriptEl);
        useFeedStore();

        const wrapper = mount(BlogDetailView, {
            props: { isClimbing: false },
            global: {
                plugins: [router],
            },
        });

        try {
            await wrapper.vm.$nextTick();

            expect(document.documentElement.style.overflow).toBe('');
            expect(document.body.style.overflow).toBe('');

            const coverImg = wrapper.find('img[alt="Cover image"]');
            expect(coverImg.exists()).toBe(true);
            await coverImg.trigger('click');
            await wrapper.vm.$nextTick();

            expect(wrapper.find('[role="dialog"][aria-label="Image preview"]').exists()).toBe(true);
            expect(document.documentElement.style.overflow).toBe('hidden');
            expect(document.body.style.overflow).toBe('hidden');

            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            await wrapper.vm.$nextTick();

            expect(wrapper.find('[role="dialog"][aria-label="Image preview"]').exists()).toBe(false);
            expect(document.documentElement.style.overflow).toBe('');
            expect(document.body.style.overflow).toBe('');
        } finally {
            wrapper.unmount();
            scriptEl.remove();
            document.documentElement.style.overflow = '';
            document.body.style.overflow = '';
        }
    });

    it('caps tags on PostGridCard at 3 with a +N indicator while PostBadgeList shows all without maxTags', async () => {
        const router = makeTestRouter();
        await router.push('/');
        await router.isReady();

        const badges = [
            { text: 'Tag1' },
            { text: 'Tag2' },
            { text: 'Tag3' },
            { text: 'Tag4' },
            { text: 'Tag5' },
        ];

        const cardWrapper = mount(PostGridCard, {
            props: {
                blog: {
                    id: 'post-many-tags',
                    title: 'Many Tags Post',
                    link: '/blog/posts/many-tags/post-many-tags',
                    badges,
                    previewText: 'Preview',
                    formattedDate: 'Dec 20, 2026',
                    itemIsClimbing: false,
                },
            },
            global: { plugins: [router] },
        });

        expect(cardWrapper.text()).toContain('Tag1');
        expect(cardWrapper.text()).toContain('Tag3');
        expect(cardWrapper.text()).not.toContain('Tag4');
        expect(cardWrapper.text()).not.toContain('Tag5');
        expect(cardWrapper.text()).toContain('+2');

        const fullWrapper = mount(PostBadgeList, {
            props: { badges },
            global: { plugins: [router] },
        });

        expect(fullWrapper.text()).toContain('Tag4');
        expect(fullWrapper.text()).toContain('Tag5');
        expect(fullWrapper.text()).not.toContain('+2');
    });
});
