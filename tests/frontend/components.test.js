import { describe, it, expect, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import PostGridCard from '../../src/components/blog/PostGridCard.vue';
import SiteNavbar from '../../src/components/layout/SiteNavbar.vue';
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
});
