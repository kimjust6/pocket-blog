const {
    SITE_NAME,
    SITE_DESCRIPTION,
    AUTHOR_NAME,
    AUTHOR_SHORT_NAME,
    HERO_CARDS,
    POST_TYPE_CONFIG,
    STATIC_PAGES,
    getPostTypeConfig,
} = require("./constants.js");
const {
    getBlogPostById,
    getBlogPostsByTitlePrefix,
    getClimbingPostById,
    getClimbingLogsByTitlePrefix,
    getBlogPosts,
    getClimbingLogs,
    getCombinedHomepagePosts,
    getAllBlogPosts,
    getLatestBlogUpdateDate,
    getSitemapPosts,
    getAllClimbingLogs,
    isClimbingRecord,
    getAdjacentPosts,
} = require("./pocket.js");
const format = require("./format.js");
const analytics = require("./analytics.js");
const seo = require("./seo.js");

const {
    formatDateTime,
    safeToIsoString,
    getBaseUrl,
    getImageUrl,
    slugifyTitle,
    getPostUrl,
    getPostDateRaw,
    extractPreviewText,
    getReadingStats,
    toNoCookie,
    extractPostBadges,
    resolvePostImage,
    resolvePostImageSrcset,
    normalizePostRecord,
} = format;

const { sanitizeSearchTerm, trackGAEvent } = analytics;
const { setOrUpdateMeta, setMetaFields, applySectionMeta, applyStaticPageMetadata, applySinglePostMetadata, buildJsonLdGraph } = seo;

/**
 * Format a post record into a view-model object for cards (hero & grid).
 * @param {Object} post
 * @param {boolean} isHomepage
 * @param {boolean} isClimbing
 * @returns {Object|null}
 */
function formatPostViewModel(post, isHomepage = false, isClimbing = false) {
    if (!post) return null;
    const itemIsClimbing = isClimbing || isClimbingRecord(post);
    const normalized = normalizePostRecord(post, itemIsClimbing);
    const previewText = extractPreviewText(normalized.leadContent);
    const { wordCount, readingTime } = getReadingStats(post, itemIsClimbing, previewText);

    const heroImageUrl = resolvePostImage(post, itemIsClimbing, "800x0");
    const gridImageUrl = resolvePostImage(post, itemIsClimbing, "350x0");
    const imageSrcset = resolvePostImageSrcset(post);
    const link = getPostUrl(normalized.id, normalized.title, itemIsClimbing);
    const formattedDate = formatDateTime(new Date(normalized.dateRaw));
    const badges = extractPostBadges(post, itemIsClimbing, false);

    return {
        id: normalized.id,
        title: normalized.title,
        slug: normalized.slug,
        link,
        previewText,
        heroImageUrl,
        gridImageUrl,
        imageSrcset,
        formattedDate,
        readingTime,
        wordCount,
        itemIsClimbing,
        badges,
        location: normalized.location,
        rawRecord: post,
    };
}

/**
 * Prepare blog posts view data on the server.
 */
function prepareBlogPostsViewData(blogposts, isHomepage, isClimbing, params = {}, req = null, data = {}) {
    const rawQuery = params?.query || "";
    const query = sanitizeSearchTerm(rawQuery);
    const hasSearchQuery = !isHomepage && !!query;

    const items = (blogposts?.items || []).map((post) => formatPostViewModel(post, isHomepage, isClimbing));

    let heroPost = null;
    let gridPosts = items;
    if (isHomepage && gridPosts.length > 0) {
        heroPost = gridPosts[0];
        gridPosts = gridPosts.slice(1);
    }

    const hasPosts = !!heroPost || gridPosts.length > 0;
    const hasNoSearchResults = hasSearchQuery && !hasPosts;

    let fullParams = hasSearchQuery ? `&query=${encodeURIComponent(query)}` : "";
    if (isClimbing && params?.climbType) {
        fullParams += `&climbType=${encodeURIComponent(params.climbType)}`;
    }

    if (data?.metadata) {
        try {
            const cfg = getPostTypeConfig(isClimbing);
            const currentPage = Math.max(1, parseInt(params?.page, 10) || 1);
            if (isClimbing || !isHomepage) {
                const pageSuffix = !hasSearchQuery && currentPage > 1 ? ` - Page ${currentPage}` : "";
                const pageQuerySuffix = !hasSearchQuery && currentPage > 1 ? `?page=${currentPage}` : "";
                applySectionMeta(data.metadata, {
                    title: `${cfg.listTitle}${pageSuffix}`,
                    ogTitle: `${cfg.ogTitle}${pageSuffix}`,
                    description: cfg.listDescription,
                    url: `${getBaseUrl()}${cfg.routePrefix}${pageQuerySuffix}`,
                    siteName: cfg.listSiteName,
                });
            }

            if (hasSearchQuery) {
                const searchTitle = `Search: "${query}" | ${cfg.searchSiteName}`;
                setMetaFields(data.metadata, ["title", "og:title", "twitter:title"], searchTitle);
                setOrUpdateMeta(data.metadata, "robots", "noindex, follow");
            }
        } catch (err) {
            console.error("Error preparing blog posts view metadata: ", err);
        }
    }

    return {
        query,
        hasSearchQuery,
        heroPost,
        gridPosts,
        hasPosts,
        hasNoSearchResults,
        fullParams,
    };
}

/**
 * Prepare single blog view data on the server, including metadata updates and GA view_item tracking.
 */
function prepareBlogSingleViewData(singleBlog, isClimbing, params = {}, data = {}, req = null, options = {}) {
    const getById = options.getById || (isClimbing ? getClimbingPostById : getBlogPostById);
    const getByPrefix = options.getByPrefix || (isClimbing ? getClimbingLogsByTitlePrefix : getBlogPostsByTitlePrefix);
    const findAdjacent = options.getAdjacent || getAdjacentPosts;
    const trackEvent = options.trackEvent || trackGAEvent;

    if (!singleBlog && (params?.title || params?.id)) {
        try {
            if (params.id) {
                try {
                    singleBlog = getById(params.id);
                } catch (_) {
                    singleBlog = null;
                }
            }

            if (!singleBlog && params.title) {
                const titleParam = String(params.title);
                const firstWord = titleParam.split("-")[0];
                if (firstWord) {
                    const possibleBlogs = getByPrefix(firstWord);
                    const targetSlug = titleParam.toLowerCase();
                    singleBlog =
                        possibleBlogs.find((b) => slugifyTitle(b.getString("title")) === targetSlug) || null;
                }
            }
        } catch (error) {
            console.error("Error fetching single blog post: ", error);
        }
    }

    if (!singleBlog) {
        return null;
    }

    if (data?.metadata) {
        try {
            applySinglePostMetadata(singleBlog, isClimbing, data.metadata);
        } catch (err) {
            console.error("Error preparing single blog view metadata: ", err);
        }
    }

    const normalized = normalizePostRecord(singleBlog, !!isClimbing);
    if (!options?.skipAnalytics) {
        trackEvent(
            "view_item",
            {
                event_category: isClimbing ? "climbing_engagement" : "blog_engagement",
                item_id: normalized.id,
                item_name: normalized.title,
                item_category: isClimbing ? singleBlog.getString("climbType") || "" : singleBlog.getString("tags") || "",
                author: AUTHOR_SHORT_NAME,
            },
            req
        );
    }

    const cfg = getPostTypeConfig(isClimbing);
    const imageUrl = resolvePostImage(singleBlog, isClimbing, "1000x0");
    const imageSrcset = resolvePostImageSrcset(singleBlog);
    const badges = extractPostBadges(singleBlog, isClimbing, true);

    const formattedDate = formatDateTime(new Date(normalized.dateRaw));
    const formattedUpdated = normalized.updatedRaw ? formatDateTime(new Date(normalized.updatedRaw)) : null;

    const cleanContent = toNoCookie(normalized.leadContent);
    const cleanContent2 = normalized.secondaryContent ? toNoCookie(normalized.secondaryContent) : null;

    const coverImageAlt = normalized.coverImageAlt;
    const dateIso = safeToIsoString(normalized.dateRaw);
    const updatedIso = safeToIsoString(normalized.updatedRaw);
    const { wordCount, readingTime } = getReadingStats(singleBlog, isClimbing);

    const adjacent = findAdjacent(singleBlog, isClimbing);
    const formatAdjacent = (p) => {
        if (!p) return null;
        const t = p.getString("title") || "";
        return {
            id: p.id,
            title: t,
            slug: slugifyTitle(t),
            link: getPostUrl(p.id, t, isClimbing),
            formattedDate: formatDateTime(new Date(getPostDateRaw(p, isClimbing))),
        };
    };

    return {
        id: normalized.id,
        rawBlog: singleBlog,
        title: normalized.title,
        imageUrl,
        imageSrcset,
        coverImageAlt,
        badges,
        isClimbing,
        formattedDate,
        formattedUpdated,
        dateIso,
        updatedIso,
        cleanContent,
        cleanContent2,
        readingTime,
        wordCount,
        prevPost: formatAdjacent(adjacent.prev),
        nextPost: formatAdjacent(adjacent.next),
        backLink: cfg.routePrefix,
        backLabel: cfg.backLabel,
        dateLabel: cfg.dateLabel,
    };
}

/**
 * Strip raw PocketBase record from a formatted post card view model for JSON serialization.
 */
function serializePostCard(vm) {
    if (!vm) return null;
    return {
        id: vm.id,
        title: vm.title,
        slug: vm.slug,
        link: vm.link,
        previewText: vm.previewText,
        heroImageUrl: vm.heroImageUrl,
        gridImageUrl: vm.gridImageUrl,
        imageSrcset: vm.imageSrcset || null,
        formattedDate: vm.formattedDate,
        readingTime: vm.readingTime || null,
        wordCount: vm.wordCount || 0,
        itemIsClimbing: vm.itemIsClimbing,
        badges: vm.badges || [],
        location: vm.location || null,
    };
}

/**
 * Build a JSON-serializable view payload for list routes (homepage, dev blog, climbing).
 */
function buildBlogPostsPayload(isHomepage, isClimbing, params = {}, req = null, data = {}) {
    const currentPage = Math.max(1, parseInt(params?.page, 10) || 1);
    const perPage = Math.max(1, parseInt(params?.perPage, 10) || (isHomepage ? 7 : 6));

    const rawBlogPosts = isHomepage
        ? getCombinedHomepagePosts(currentPage, perPage, params?.query) ?? { items: [], totalPages: 1 }
        : isClimbing
            ? getClimbingLogs(currentPage, perPage, params?.query, params?.climbType) ?? { items: [], totalPages: 1 }
            : getBlogPosts(currentPage, perPage, params?.query) ?? { items: [], totalPages: 1 };
    const totalPages = rawBlogPosts?.totalPages || 1;

    const viewData = prepareBlogPostsViewData(rawBlogPosts, isHomepage, isClimbing, params, req, data);
    const pageTitle = isHomepage ? SITE_NAME : getPostTypeConfig(isClimbing).listTitle;

    return {
        type: "posts-list",
        isHomepage: !!isHomepage,
        isClimbing: !!isClimbing,
        currentPage,
        totalPages,
        query: viewData.query || "",
        rawQuery: params?.query ? String(params.query) : "",
        climbType: params?.climbType ? String(params.climbType) : "",
        hasSearchQuery: viewData.hasSearchQuery,
        hasPosts: viewData.hasPosts,
        hasNoSearchResults: viewData.hasNoSearchResults,
        fullParams: viewData.fullParams,
        pageTitle,
        heroPost: serializePostCard(viewData.heroPost),
        gridPosts: (viewData.gridPosts || []).map(serializePostCard),
    };
}

/**
 * Serialize a single post view model into a JSON-safe route payload.
 */
function serializeSinglePostPayload(view, isClimbing) {
    if (!view || !view.rawBlog) {
        return {
            type: "not-found",
            found: false,
            pageTitle: SITE_NAME,
        };
    }

    const postTitle = view.title || "";
    const canonicalPath = getPostUrl(view.id, postTitle, isClimbing);
    const pageTitle = isClimbing ? `${postTitle} | Climbing Blog` : `${postTitle} | ${SITE_NAME}`;

    return {
        type: "post-detail",
        found: true,
        canonicalPath,
        pageTitle,
        post: {
            id: view.id,
            title: view.title,
            imageUrl: view.imageUrl,
            imageSrcset: view.imageSrcset || null,
            coverImageAlt: view.coverImageAlt || null,
            badges: view.badges || [],
            isClimbing: !!view.isClimbing,
            formattedDate: view.formattedDate,
            formattedUpdated: view.formattedUpdated,
            dateIso: view.dateIso || null,
            updatedIso: view.updatedIso || null,
            readingTime: view.readingTime || null,
            wordCount: view.wordCount || 0,
            cleanContent: view.cleanContent,
            cleanContent2: view.cleanContent2,
            prevPost: view.prevPost || null,
            nextPost: view.nextPost || null,
            backLink: view.backLink,
            backLabel: view.backLabel,
            dateLabel: view.dateLabel,
        },
    };
}

/**
 * Build a JSON-serializable view payload for a single post or climbing log.
 */
function buildSinglePostPayload(isClimbing, params = {}, req = null, data = {}) {
    const metaCtx = data && data.metadata ? data : Object.assign({}, data || {}, { metadata: [] });
    const view = prepareBlogSingleViewData(null, !!isClimbing, params, metaCtx, req, { skipAnalytics: true });
    return serializeSinglePostPayload(view, isClimbing);
}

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
 * Fetch records and base URL for XML sitemap generation.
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
            sizes: srcset ? "(max-width: 1024px) 100vw, 896px" : null,
        };
    }
    if (initRoute.type === "posts-list") {
        if (initRoute.heroPost?.heroImageUrl) {
            const srcset = initRoute.heroPost.imageSrcset || null;
            return {
                href: initRoute.heroPost.heroImageUrl,
                srcset,
                sizes: srcset ? "(max-width: 1024px) 100vw, 50vw" : null,
            };
        }
        if (!initRoute.isHomepage && initRoute.gridPosts?.[0]?.gridImageUrl) {
            const srcset = initRoute.gridPosts[0].imageSrcset || null;
            return {
                href: initRoute.gridPosts[0].gridImageUrl,
                srcset,
                sizes: srcset ? "(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 350px" : null,
            };
        }
    }
    return null;
}

/**
 * Assemble structured data, LCP preload, and serialized appConfig for `+layout.ejs`.
 * @param {Object} [data]
 * @returns {{ jsonLd: Object|null, lcpPreload: Object|null, appConfig: Object }}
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
        appConfig: {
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

module.exports = Object.assign(
    {},
    format,
    analytics,
    seo,
    {
        prepareBlogPostsViewData,
        prepareBlogSingleViewData,
        handleSinglePostRoute,
        getSitemapData,
        getSitemapIndexData,
        getLcpPreload,
        buildLayoutContext,
        formatPostViewModel,
        serializePostCard,
        serializeSinglePostPayload,
        buildBlogPostsPayload,
        buildSinglePostPayload,
        getAdjacentPosts,
    }
);
