const {
    HERO_CARDS,
    IMAGE_SIZES,
    POST_TYPE_CONFIG,
    STATIC_PAGES,
} = require("./constants.js");
const {
    getLatestBlogUpdateDate,
    getSitemapPosts,
} = require("./pocket.js");
const { getBaseUrl, slugifyTitle, getPostUrl } = require("./format.js");
const { applyStaticPageMetadata, buildJsonLdGraph } = require("./seo.js");
const {
    prepareBlogSingleViewData,
    serializeSinglePostPayload,
} = require("./viewModels.js");

/**
 * Shared route controller for `/blog/posts/[title]/[id]` and `/climbing/[title]/[id]`.
 */
function handleSinglePostRoute(isClimbing, params = {}, data = {}, req = null, api = {}, redirectFn = null) {
    if (!params.id && (params.title === "rss.xml" || params.title === "rss")) {
        if (typeof redirectFn === "function") {
            redirectFn(`/rss.xml?topic=${isClimbing ? "climbing" : "blog"}`, 301);
            return {
                isClimbing: !!isClimbing,
                isListView: false,
                isLegacyPost: true,
                isCanonicalPost: false,
                singleBlogView: null,
            };
        }
    }

    const isListView = !params.id && (!params.title || params.title === "index");
    const isLegacyPost = !params.id && Boolean(params.title) && params.title !== "index";
    const isCanonicalPost = Boolean(params.id);

    let viewForRedirect = null;
    let singleBlogView = null;

    if (isLegacyPost) {
        viewForRedirect = prepareBlogSingleViewData(null, !!isClimbing, params, data, req);
        if (viewForRedirect && viewForRedirect.rawBlog && typeof redirectFn === "function") {
            const rawBlog = viewForRedirect.rawBlog;
            redirectFn(getPostUrl(rawBlog.id, rawBlog.getString("title"), isClimbing), 301);
        }
    } else if (isCanonicalPost) {
        singleBlogView = prepareBlogSingleViewData(null, !!isClimbing, params, data, req);
    }

    if (!isListView && ((isCanonicalPost && singleBlogView == null) || (!isCanonicalPost && !viewForRedirect))) {
        api.status = 404;
        applyStaticPageMetadata(data?.metadata, "notfound");
        data.initialRouteData = serializeSinglePostPayload(null, !!isClimbing);
    } else if (isCanonicalPost && singleBlogView) {
        data.initialRouteData = serializeSinglePostPayload(singleBlogView, !!isClimbing);
    }

    return {
        isClimbing: !!isClimbing,
        isListView,
        isLegacyPost,
        isCanonicalPost,
        singleBlogView,
    };
}

/**
 * Fetch lightweight records and base URL for XML sitemap generation.
 */
function getSitemapData() {
    let blogposts = [];
    let climbingposts = [];
    try {
        blogposts = getSitemapPosts(false) || [];
    } catch (err) {
        console.error("Error fetching blog posts for sitemap:", err);
    }
    try {
        climbingposts = getSitemapPosts(true) || [];
    } catch (err) {
        console.error("Error fetching climbing logs for sitemap:", err);
    }
    return {
        blogposts,
        climbingposts,
        baseUrl: getBaseUrl(),
        slugifyTitle,
    };
}

/**
 * Lightweight data loader for sitemap-index.xml (LIMIT 1 instead of loading all posts).
 */
function getSitemapIndexData() {
    return {
        latestUpdateRaw: getLatestBlogUpdateDate(),
        baseUrl: getBaseUrl(),
    };
}

/**
 * Resolve LCP image preload metadata from an initial route payload.
 * @param {Object|null} initRoute
 * @returns {{ href: string, srcset: string|null, sizes: string|null }|null}
 */
function getLcpPreload(initRoute) {
    if (!initRoute) return null;
    if (initRoute.type === "post-detail" && initRoute.post?.imageUrl) {
        const srcset = initRoute.post.imageSrcset || null;
        return {
            href: initRoute.post.imageUrl,
            srcset,
            sizes: srcset ? IMAGE_SIZES.detail : null,
        };
    }
    if (initRoute.type === "posts-list") {
        if (initRoute.heroPost?.heroImageUrl) {
            const srcset = initRoute.heroPost.imageSrcset || null;
            return {
                href: initRoute.heroPost.heroImageUrl,
                srcset,
                sizes: srcset ? IMAGE_SIZES.hero : null,
            };
        }
        if (!initRoute.isHomepage && initRoute.gridPosts?.[0]?.gridImageUrl) {
            const srcset = initRoute.gridPosts[0].imageSrcset || null;
            return {
                href: initRoute.gridPosts[0].gridImageUrl,
                srcset,
                sizes: srcset ? IMAGE_SIZES.grid : null,
            };
        }
    }
    return null;
}

let cachedViteAssets = null;

/**
 * Resolve Vite dev server scripts or production manifest assets.
 * @returns {{ scripts: string[], styles: string[] }}
 */
function getViteAssets() {
    const isViteDev =
        (typeof process !== "undefined" && process?.env?.VITE_DEV === "true") ||
        (typeof $os !== "undefined" && typeof $os.getenv === "function" && $os.getenv("VITE_DEV") === "true");

    if (isViteDev) {
        return {
            scripts: ["http://localhost:5173/assets/@vite/client", "http://localhost:5173/assets/src/main.js"],
            styles: [],
        };
    }

    if (cachedViteAssets) return cachedViteAssets;

    try {
        let raw = "";
        const manifestRelPaths = ["../pb_public/assets/manifest.json", "../pb_public/assets/.vite/manifest.json"];
        if (typeof $os !== "undefined" && typeof $os.readFile === "function" && typeof __hooks !== "undefined") {
            for (const rel of manifestRelPaths) {
                try {
                    const manifestPath = $filepath.join(__hooks, rel);
                    raw = toString($os.readFile(manifestPath));
                    if (raw) break;
                } catch (_) {}
            }
        } else {
            const fs = require("node:fs");
            const path = require("node:path");
            for (const rel of ["../../../pb_public/assets/manifest.json", "../../../pb_public/assets/.vite/manifest.json"]) {
                const manifestPath = path.resolve(__dirname, rel);
                if (fs.existsSync(manifestPath)) {
                    raw = fs.readFileSync(manifestPath, "utf8");
                    if (raw) break;
                }
            }
        }
        if (raw) {
            const manifest = JSON.parse(raw);
            const entry = manifest["src/main.js"];
            if (entry) {
                cachedViteAssets = {
                    scripts: entry.file ? [`/assets/${entry.file}`] : [],
                    styles: Array.isArray(entry.css) ? entry.css.map((c) => `/assets/${c}`) : [],
                };
                return cachedViteAssets;
            }
        }
    } catch (_) {}

    return { scripts: [], styles: [] };
}

/**
 * Assemble structured data, LCP preload, and serialized appConfig for `+layout.ejs`.
 * @param {Object} [data]
 * @returns {{ jsonLd: Object|null, lcpPreload: Object|null, appConfig: Object, viteAssets: { scripts: string[], styles: string[] } }}
 */
function buildLayoutContext(data = {}) {
    const pickSectionMeta = (cfg) => ({
        heading: cfg.heading,
        subheading: cfg.subheading,
        searchPlaceholder: cfg.searchPlaceholder,
        searchLabel: cfg.searchLabel,
    });
    return {
        jsonLd: buildJsonLdGraph(data),
        lcpPreload: getLcpPreload(data?.initialRouteData),
        viteAssets: getViteAssets(),
        appConfig: {
            baseUrl: data.baseUrl || getBaseUrl(),
            siteName: data.siteName,
            currentYear: new Date().getFullYear(),
            navigation: data.navigation || [],
            socials: data.socials || [],
            heroCards: HERO_CARDS,
            sections: {
                blog: pickSectionMeta(POST_TYPE_CONFIG.blog),
                climbing: pickSectionMeta(POST_TYPE_CONFIG.climbing),
            },
            staticPages: Object.values(STATIC_PAGES),
        },
    };
}

module.exports = {
    handleSinglePostRoute,
    getSitemapData,
    getSitemapIndexData,
    getLcpPreload,
    getViteAssets,
    buildLayoutContext,
};
