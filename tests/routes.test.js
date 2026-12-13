const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");

const middleware = require("../pb_hooks/pages/+middleware.js");
const { handleSinglePostRoute } = require("../pb_hooks/pages/utils/blog.js");
const { sendDiscordMessage } = require("../pb_hooks/pages/utils/discord.js");
const { fetchAndNotifyCollectionSchedule } = require("../pb_hooks/pages/utils/collection.js");

describe("middleware & route controllers", () => {
    const origHttp = global.$http;
    const origApp = global.$app;
    const origDiscordToken = process.env.DISCORD_BOT_TOKEN;
    const origAddr = process.env.COLLECTION_SCHEDULE_ADDRESS;

    afterEach(() => {
        if (origHttp === undefined) delete global.$http;
        else global.$http = origHttp;

        if (origApp === undefined) delete global.$app;
        else global.$app = origApp;

        if (origDiscordToken === undefined) delete process.env.DISCORD_BOT_TOKEN;
        else process.env.DISCORD_BOT_TOKEN = origDiscordToken;

        if (origAddr === undefined) delete process.env.COLLECTION_SCHEDULE_ADDRESS;
        else process.env.COLLECTION_SCHEDULE_ADDRESS = origAddr;
    });

    it("sets security headers including Content-Security-Policy with frame-ancestors", () => {
        const headers = {};
        const ctx = middleware({
            request: {
                cookies: () => ({ theme: { value: "nord" } }),
                url: { pathname: "/blog/posts" },
            },
            response: {
                header(k, v) {
                    headers[k] = v;
                },
            },
        });

        assert.equal(ctx.theme, "nord");
        assert.equal(ctx.currentPath, "/blog/posts");
        assert.match(headers["Content-Security-Policy"], /frame-ancestors 'self'/);
        assert.match(headers["Content-Security-Policy"], /object-src 'none'/);
        assert.match(headers["Content-Security-Policy"], /base-uri 'self'/);
        assert.match(headers["Content-Security-Policy"], /form-action 'self'/);
        assert.ok(!headers["Content-Security-Policy"].includes("'unsafe-eval'"));
        assert.equal(headers["Permissions-Policy"], "camera=(), microphone=(), geolocation=()");
        assert.equal(headers["Vary"], "Cookie");

        const invalidThemeCtx = middleware({
            request: {
                cookies: () => ({ theme: { value: 'dark" onmouseover="alert(1)' } }),
                url: { pathname: "/" },
            },
            response: { header() {} },
        });
        assert.equal(invalidThemeCtx.theme, "dark");
    });

    it("handles RSS redirects and 404 not-found routes cleanly", () => {
        let redirectedTo = null;
        let redirectStatus = null;
        const rssResult = handleSinglePostRoute(
            true,
            { title: "rss.xml" },
            { metadata: [] },
            null,
            {},
            (target, status) => {
                redirectedTo = target;
                redirectStatus = status;
            }
        );
        assert.equal(redirectedTo, "/rss.xml?topic=climbing");
        assert.equal(redirectStatus, 301);
        assert.equal(rssResult.isLegacyPost, true);

        global.$app = {
            findFirstRecordByFilter: () => null,
            findRecordsByFilter: () => [],
        };
        const api = {};
        const data = { metadata: [] };
        const missingResult = handleSinglePostRoute(false, { title: "missing", id: "nonexistent" }, data, null, api);
        assert.equal(api.status, 404);
        assert.equal(data.initialRouteData.type, "not-found");
        assert.equal(missingResult.singleBlogView, null);
    });

    it("sets explicit timeouts on outbound Discord and collection HTTP requests", () => {
        const timeouts = [];
        process.env.DISCORD_BOT_TOKEN = "test-token";
        global.$http = {
            send(opts) {
                timeouts.push(opts.timeout);
                if (opts.url.includes("/channels")) {
                    return { statusCode: 200, body: JSON.stringify({ id: "chan_1" }) };
                }
                return { statusCode: 200, body: "{}" };
            },
        };
        sendDiscordMessage("hello", "user_1");
        assert.ok(timeouts.length >= 1 && timeouts.every((t) => typeof t === "number" && t > 0));

        const colTimeouts = [];
        process.env.COLLECTION_SCHEDULE_ADDRESS = "100 Queen St W";
        global.$http = {
            send(opts) {
                colTimeouts.push(opts.timeout);
                if (opts.url.includes("/suggest")) {
                    return { statusCode: 200, json: { result: { rows: [{ KEYSTRING: "K1" }] } } };
                }
                if (opts.url.includes("/findAddressCandidates")) {
                    return {
                        statusCode: 200,
                        json: {
                            result: {
                                rows: [
                                    {
                                        ADDRESS_FULL: "100 QUEEN ST W",
                                        AREACURSOR1: { array: [{ AREA_NAME: "Tuesday 1", AREA_DESC: "Tuesday" }] },
                                    },
                                ],
                            },
                        },
                    };
                }
                if (opts.url.includes("swm_collection_calendar_config")) {
                    return { statusCode: 200, json: {} };
                }
                return { statusCode: 200, body: "Calendar,WeekStarting,GreenBin,Garbage,Recycling\nTuesday1,2026-11-22,T,T,0\n" };
            },
        };
        fetchAndNotifyCollectionSchedule("", () => {});
        assert.equal(colTimeouts.length, 4);
        assert.ok(colTimeouts.every((t) => typeof t === "number" && t > 0));
    });
});
