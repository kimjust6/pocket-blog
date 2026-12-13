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
});
