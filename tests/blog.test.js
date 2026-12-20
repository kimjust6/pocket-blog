const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const {
    getReadingStats,
    extractPostBadges,
    resolvePostImage,
    resolvePostImageSrcset,
    normalizePostRecord,
} = require("../pb_hooks/pages/utils/format.js");
const { getPostTypeConfig } = require("../pb_hooks/pages/utils/constants.js");
const {
    formatPostViewModel,
    serializePostCard,
    prepareBlogPostsViewData,
    prepareBlogSingleViewData,
    buildLayoutContext,
} = require("../pb_hooks/pages/utils/blog.js");
const { applySinglePostMetadata } = require("../pb_hooks/pages/utils/seo.js");
const { isClimbingRecord } = require("../pb_hooks/pages/utils/pocket.js");

function makeRecord(id, fields, collectionName = "blog_posts") {
    return {
        id,
        collectionName,
        collectionId: "col_1",
        getString(key) {
            return fields[key] != null ? String(fields[key]) : "";
        },
    };
}

describe("blog format & view-model helpers", () => {
    it("computes reading stats across blog content1/content2 and climbing content", () => {
        const words250 = Array(250).fill("word").join(" ");
        const blogRec = makeRecord("b1", { content1: `<p>${words250}</p>`, content2: `<p>${words250}</p>` });
        const stats = getReadingStats(blogRec, false);
        assert.equal(stats.wordCount, 500);
        assert.equal(stats.readingTime, "3 min read");
        assert.deepEqual(getReadingStats(blogRec, false, words250), stats);

        const emptyClimb = makeRecord("c1", { content: "" }, "climbing_posts");
        assert.equal(getReadingStats(emptyClimb, true).readingTime, "1 min read");
    });

    it("extracts badges for blog tags and climbing attributes", () => {
        const blogRec = makeRecord("b1", { tags: "JS ; PocketBase ; " });
        assert.deepEqual(extractPostBadges(blogRec, false), [
            { text: "JS", query: "JS" },
            { text: "PocketBase", query: "PocketBase" },
        ]);

        const climbRec = makeRecord(
            "c1",
            { climbType: "Bouldering", grade: "V5", style: "Send", location: "Joe Rockhead" },
            "climbing_posts"
        );
        assert.deepEqual(extractPostBadges(climbRec, true, true), [
            { text: "Bouldering", query: "Bouldering" },
            { text: "V5", query: "V5" },
            { text: "Send", query: "Send" },
            { text: "Joe Rockhead", query: "Joe Rockhead", isLocation: true },
        ]);
    });

    it("resolves post images with thumb spec or fallbacks", () => {
        const withCover = makeRecord("b1", { coverImage: "hero.webp" });
        assert.equal(resolvePostImage(withCover, false, "350x0"), "/api/files/col_1/b1/hero.webp?thumb=350x0");

        const climbNoCover = makeRecord("c1", {}, "climbing_posts");
        assert.equal(resolvePostImage(climbNoCover, true, "800x0"), "/background.webp");
        assert.equal(resolvePostImageSrcset(climbNoCover), null);

        const blogNoCoverWithAlt = makeRecord("b2", { coverImageAlt: "Terminal screenshot" });
        assert.equal(resolvePostImage(blogNoCoverWithAlt, false, "800x0"), null);

        const srcset = resolvePostImageSrcset(withCover);
        assert.match(srcset, /^\/api\/files\/col_1\/b1\/hero\.webp\?thumb=350x0 350w/);
        assert.match(srcset, /800x0 800w/);
        assert.match(srcset, /1000x0 1000w/);
    });

    it("formats view models, strips rawRecord on serializePostCard, and splits homepage hero/grid", () => {
        const p1 = makeRecord("id1", { title: "First Post", content1: "<p>Alpha</p>", manualPublishDate: "2026-11-01 10:00:00" });
        const p2 = makeRecord("id2", { title: "Second Post", content1: "<p>Beta</p>", manualPublishDate: "2026-10-01 10:00:00" });

        const vm = formatPostViewModel(p1, true, false);
        assert.ok(vm.rawRecord);
        const card = serializePostCard(vm);
        assert.equal(card.rawRecord, undefined);
        assert.equal(card.link, "/blog/posts/first-post/id1");

        const metadata = [];
        const homeView = prepareBlogPostsViewData({ items: [p1, p2] }, true, false, {}, null, { metadata });
        assert.equal(homeView.heroPost.id, "id1");
        assert.equal(homeView.gridPosts.length, 1);
        assert.equal(homeView.gridPosts[0].id, "id2");

        const homePage2View = prepareBlogPostsViewData({ items: [p1, p2] }, true, false, { page: "2" }, null, { metadata: [] });
        assert.equal(homePage2View.heroPost, null);
        assert.equal(homePage2View.gridPosts.length, 2);
        assert.equal(homePage2View.gridPosts[0].id, "id1");
        assert.equal(homePage2View.gridPosts[1].id, "id2");

        const searchMeta = [];
        const emptySearch = prepareBlogPostsViewData({ items: [] }, false, true, { query: "v10" }, null, { metadata: searchMeta });
        assert.equal(emptySearch.hasNoSearchResults, true);
        assert.equal(searchMeta.find((m) => m.name === "robots")?.content, "noindex, follow");
        assert.equal(searchMeta.find((m) => m.name === "og:site_name")?.content, "The Climbing Blog");
        assert.equal(searchMeta.find((m) => m.name === "title")?.content, 'Search: "v10" | The Climbing Blog');

        const devMeta = [];
        const pTagged = makeRecord("id3", { title: "Tagged Post", content1: "<p>Gamma</p>", tags: "Node ; SEO", manualPublishDate: "2026-11-01 10:00:00" });
        prepareBlogPostsViewData({ items: [p1, pTagged] }, false, false, {}, null, { metadata: devMeta });
        assert.equal(devMeta.find((m) => m.name === "og:title")?.content, "The Development Blog");
        assert.equal(devMeta.find((m) => m.name === "keywords")?.content, "Node, SEO");

        const page2Meta = [];
        prepareBlogPostsViewData({ items: [p1] }, false, false, { page: "2" }, null, { metadata: page2Meta });
        assert.equal(page2Meta.find((m) => m.name === "title")?.content, "The Dev Blog | Justin Kim - Page 2");
        assert.match(page2Meta.find((m) => m.name === "og:url")?.content || "", /\/blog\/posts\?page=2$/);
    });

    it("applies single post metadata cleanly without duplicate article:tag entries", () => {
        const longText = Array(40).fill("climbing").join(" ");
        const rec = makeRecord(
            "c9",
            {
                title: "Outdoor Send",
                content: `<p>${longText}</p>`,
                climbType: "Sport",
                grade: "5.11a",
                date: "2026-11-20T12:00:00Z",
                updated: "2026-11-21T12:00:00Z",
            },
            "climbing_posts"
        );
        const metadata = [{ name: "article:tag", content: "stale-tag" }];
        applySinglePostMetadata(rec, true, metadata);

        const tags = metadata.filter((m) => m.name === "article:tag").map((m) => m.content);
        assert.deepEqual(tags, ["Sport", "5.11a"]);
        assert.equal(metadata.find((m) => m.name === "keywords")?.content, "Sport, 5.11a");
        const desc = metadata.find((m) => m.name === "description")?.content;
        assert.ok(desc.length <= 158 && desc.endsWith("..."));

        const blogRec = makeRecord(
            "b9",
            {
                title: "Tagged Post",
                content1: "<p>Hello world</p>",
                tags: "JS ; PocketBase ; SEO",
                manualPublishDate: "2026-11-20T12:00:00Z",
            },
            "blog_posts"
        );
        const blogMeta = [];
        applySinglePostMetadata(blogRec, false, blogMeta);
        assert.deepEqual(
            blogMeta.filter((m) => m.name === "article:tag").map((m) => m.content),
            ["JS", "PocketBase", "SEO"]
        );
        assert.equal(blogMeta.find((m) => m.name === "keywords")?.content, "JS, PocketBase, SEO");

        const badDateRec = makeRecord("c10", { title: "Bad Date", content: "<p>Hi</p>", date: "not-a-date", updated: "bad" }, "climbing_posts");
        assert.doesNotThrow(() => applySinglePostMetadata(badDateRec, true, []));
    });

    it("normalizes blog and climbing records uniformly and supports postType keys", () => {
        assert.equal(getPostTypeConfig("climbing").collection, "climbing_posts");
        assert.equal(getPostTypeConfig("blog").collection, "blog_posts");

        const blogRec = makeRecord("b2", { title: "Typed Post", content1: "<p>One</p>", content2: "<p>Two</p>", manualPublishDate: "2026-12-01" });
        const normBlog = normalizePostRecord(blogRec, "blog");
        assert.equal(normBlog.postType, "blog");
        assert.equal(normBlog.isClimbing, false);
        assert.equal(normBlog.secondaryContent, "<p>Two</p>");

        const climbRec = makeRecord("c2", { title: "Slab", content: "<p>Beta</p>", date: "2026-12-02", location: "Basecamp" }, "climbing_posts");
        const normClimb = normalizePostRecord(climbRec, "climbing");
        assert.equal(normClimb.postType, "climbing");
        assert.equal(normClimb.isClimbing, true);
        assert.equal(normClimb.location, "Basecamp");

        // PocketBase JSVM records expose collection() as a method rather than a plain object
        const jsvmClimbRec = {
            id: "c3",
            collection: () => ({ id: "col_climb", name: "climbing_posts" }),
            getString: (k) => ({ title: "No Type", content: "<p>Solo</p>", date: "2026-12-03" }[k] || ""),
        };
        assert.equal(isClimbingRecord(jsvmClimbRec), true);
        const normJsvmClimb = normalizePostRecord(jsvmClimbRec);
        assert.equal(normJsvmClimb.isClimbing, true);
        assert.equal(normJsvmClimb.leadContent, "<p>Solo</p>");
    });

    it("supports dependency injection in prepareBlogSingleViewData without global $app", () => {
        const rec = makeRecord("b99", { title: "Injected Post", content1: "<p>Hello</p>", manualPublishDate: "2026-12-01T10:00:00Z" });
        const tracked = [];
        const view = prepareBlogSingleViewData(
            null,
            false,
            { id: "b99" },
            { metadata: [] },
            null,
            {
                getById: (id) => (id === "b99" ? rec : null),
                getAdjacent: () => ({ prev: null, next: null }),
                trackEvent: (name, params) => tracked.push({ name, params }),
            }
        );

        assert.equal(view.id, "b99");
        assert.equal(view.title, "Injected Post");
        assert.equal(tracked.length, 1);
        assert.equal(tracked[0].name, "view_item");
    });

    it("assembles layout context with LCP preload and appConfig", () => {
        const ctx = buildLayoutContext({
            siteName: "The Justin Blog",
            metadata: [],
            initialRouteData: {
                type: "post-detail",
                post: { imageUrl: "/img.webp?thumb=1000x0", imageSrcset: "/img.webp?thumb=350x0 350w" },
            },
        });
        assert.equal(ctx.lcpPreload.href, "/img.webp?thumb=1000x0");
        assert.equal(ctx.lcpPreload.sizes, "(max-width: 1024px) 100vw, 896px");
        assert.equal(ctx.appConfig.heroCards.length, 2);
        assert.equal(ctx.appConfig.staticPages.length, 3);
        assert.ok(ctx.appConfig.baseUrl);
    });
});
