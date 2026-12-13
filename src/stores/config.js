import { defineStore } from 'pinia';
import { ref } from 'vue';
import { readJsonScript } from '../services/blogService';

export const DEFAULT_SITE_NAME = 'The Justin Blog';

export const DEFAULT_SECTION_META = {
    blog: {
        heading: 'The Dev Blog',
        subheading: 'Explore recent insights, retrospectives, and stories.',
        searchPlaceholder: 'Search blogs...',
        searchLabel: 'Search blog posts',
    },
    climbing: {
        heading: 'The Climbing Blog',
        subheading: 'A personal record of my falls, projects, and sends (on rock and in the gym).',
        searchPlaceholder: 'Search climbs or locations...',
        searchLabel: 'Search climbing logs',
    },
};

export const useConfigStore = defineStore('config', () => {
    const initialConfig = readJsonScript('app-config-data', {
        siteName: DEFAULT_SITE_NAME,
        currentYear: new Date().getFullYear(),
        navigation: [
            { title: 'Climbing', url: '/climbing' },
            { title: 'Development', url: '/blog/posts' },
        ],
        socials: [],
        staticPages: [],
    });

    const siteName = ref(initialConfig.siteName || DEFAULT_SITE_NAME);
    const currentYear = ref(initialConfig.currentYear || new Date().getFullYear());
    const navigation = ref(initialConfig.navigation || []);
    const socials = ref(initialConfig.socials || []);
    const staticPages = ref(initialConfig.staticPages || []);
    const heroCards = ref(initialConfig.heroCards || []);
    const sections = ref(initialConfig.sections || DEFAULT_SECTION_META);
    const baseUrl = ref(initialConfig.baseUrl || '');

    return {
        siteName,
        currentYear,
        navigation,
        socials,
        staticPages,
        heroCards,
        sections,
        baseUrl,
    };
});
