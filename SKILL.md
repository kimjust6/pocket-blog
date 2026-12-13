# skills.md - Project Capabilities, Architecture & Workflows

> [!NOTE]
> **How this file differs from `AGENTS.md` and `.agents/skills/*/SKILL.md`:**
> - **[AGENTS.md](AGENTS.md)** (symlinked at `.agents/AGENTS.md`) contains **always-on** project rules, coding standards, privacy requirements, and verification commands loaded automatically into every agent session.
> - **`.agents/skills/<skill-name>/SKILL.md`** is the standard path for **on-demand** agent skills (with `name` and `description` YAML frontmatter) that agents load only when a matching task arises.
> - **This file (`skills.md`)** is an **on-demand project reference & workflow guide** for `pocket-blog` ("The Justin Blog")—documenting architecture, modules, routes, schemas, and repeatable workflows without duplicating the always-on rules in `AGENTS.md`.

---

## 1. Tech Stack & Runtime

- **Backend / SSR**: [PocketBase](https://pocketbase.io/) (`^0.26.6`) + [PocketPages](https://pocketpages.dev/) (`>=0.22.3`, `pocketpages-plugin-js-sdk`, `pocketpages-plugin-ejs`)
- **Frontend SPA**: Vue 3 (`^3.5.47` runtime + precompiled templates) + Vue Router (`pb_public/js/vue-router.global.prod.js`), bundled via `esbuild` (`scripts/build-js.mjs`)
- **Styling**: Tailwind CSS (`^3.4.17`), `@tailwindcss/typography` (`^0.5.16`), DaisyUI (`^4.12.23`)
- **Deployment**: `phio` (`^0.4.0`, patched by `scripts/patch-phio.mjs` for recursive SFTP folder deletion)
- **Testing & Formatting**: Node.js built-in test runner (`node --test tests/*.test.js`), Prettier (`^3.6.2` with `prettier-plugin-ejs` & `prettier-plugin-tailwindcss`)

---

## 2. Project Structure

```text
.
├── AGENTS.md                       # Agent coding standards & privacy rules
├── package.json                    # Scripts, dependencies, build/deploy config
├── tailwind.config.js              # Themes (nord, dark, mintGarden) & plugins
├── pb_hooks/
│   ├── main.pb.js                  # Global middleware, redirects, webhooks, crons
│   ├── pocketpages.pb.js           # PocketPages bootstrap & custom 404 handler
│   ├── lib/pocketbase-types.ts     # Generated PocketBase TypeScript definitions
│   └── pages/
│       ├── +config.js              # PocketPages plugins & status-responder
│       ├── +middleware.js          # CSP, theme cookie, base metadata & nav context
│       ├── (navbarLayout)/         # Main SSR + SPA-hydrated pages
│       │   ├── +layout.ejs
│       │   ├── index.ejs           # Homepage (combined blog + climbing feed)
│       │   ├── blog/index.ejs      # Dev blog listing
│       │   ├── blog/posts/[title]/[id].ejs
│       │   ├── climbing/[title]/[id].ejs
│       │   ├── faq.ejs, privacy.ejs, terms.ejs, pagenotfound.ejs
│       ├── api/
│       │   ├── posts/index.ejs     # JSON list endpoint (?section=home|blog|climbing)
│       │   └── post/index.ejs      # JSON single post endpoint (?type=blog|climbing)
│       ├── _private/               # Shared EJS partials (navbar, footer, hero, etc.)
│       ├── utils/                  # Modular server-side helpers (see Section 3)
│       ├── robots.txt/index.ejs
│       ├── rss.xml/index.ejs
│       ├── sitemap.xml/index.ejs
│       └── sitemap-index.xml/index.ejs
├── pb_public/
│   ├── js/
│   │   ├── api.js                  # BlogApi client, bounded caches, image preloading
│   │   ├── composables.js          # useRouteLoader, useInfiniteScroll, useDebouncedSearch
│   │   ├── components.js           # Vue components (AppIcon, PostGridCard, etc.)
│   │   ├── app.js                  # Vue Router setup, BlogListView, BlogDetailView
│   │   └── app.bundle.min.js       # Precompiled & minified frontend bundle
│   ├── icons/icons.json            # Shared SVG icon definitions (SSR & client)
│   └── sw.js                       # Service worker (static assets & /api/files/ only)
├── pb_migrations/                  # PocketBase schema & index migrations
├── scripts/
│   ├── build-js.mjs                # Precompiles Vue templates + bundles JS via esbuild
│   ├── patch-phio.mjs              # Postinstall patch for phio SFTP rmdir
│   └── typegen.mjs                 # Runs pocketbase-typegen from .env credentials
└── tests/                          # Unit & integration tests (node --test)
```

---

## 3. Server-Side Modules (`pb_hooks/pages/utils/`)

| Module | Purpose & Key Exports |
| :--- | :--- |
| `common.js` | Barrel module re-exporting `discord.js`, `zendesk.js`, `blog.js`, and `http.js` |
| `blog.js` | Facade re-exporting `format.js`, `analytics.js`, `seo.js`, `viewModels.js`, `routeHandlers.js`, and `getAdjacentPosts` |
| `pocket.js` | PocketBase `$app` queries (`getPostsByType`, `getCombinedHomepagePosts`, `getClimbingLogs`, `getAdjacentPosts`, `getSitemapPosts`, `getLatestBlogUpdateDate`), `getAdminSetting` (60s TTL cache), `getConfigValue` |
| `viewModels.js` | View model & API payload builders (`formatPostViewModel`, `prepareBlogPostsViewData`, `prepareBlogSingleViewData`, `serializePostCard`, `buildBlogPostsPayload`, `buildSinglePostPayload`) |
| `routeHandlers.js` | Route controllers (`handleSinglePostRoute`, `getSitemapData`, `getSitemapIndexData`, `getLcpPreload`, `buildLayoutContext`) |
| `format.js` | Formatting & sanitization (`formatDateTime`, `getBaseUrl`, `getImageUrl`, `slugifyTitle`, `getPostUrl`, `extractPreviewText`, `getReadingStats`, `sanitizeHtml`, `toNoCookie`, `extractPostTags`, `extractPostBadges`, `normalizePostRecord`) |
| `seo.js` | Meta tags & JSON-LD (`STATIC_PAGE_METADATA`, `applyStaticPageMetadata`, `applySinglePostMetadata`, `buildJsonLdGraph`) |
| `analytics.js` | Privacy-safe GA4 Measurement Protocol (`sanitizeSearchTerm`, `trackGAEvent` with `anonymize_ip: true` & `allow_google_signals: false`) |
| `http.js` | Security & HTTP helpers (`constantTimeEqual`, `verifyConfiguredSecret`, `decodeHttpBody`, `getHttpJson`) |
| `icons.js` | Server-side SVG rendering from `pb_public/icons/icons.json` (`ICON_DEFS`, `renderIconSvg`) |
| `constants.js` | Site metadata, navigation, socials, `POST_TYPE_CONFIG`, `IMAGE_SIZES`, `HERO_CARDS`, `STATIC_PAGES`, Toronto collection & Discord constants |
| `discord.js` | Discord DM notifications (`sendDiscordMessage`, `sendDiscordMessage2`, proxy + direct fallback) |
| `zendesk.js` | Zendesk webhook processing (`saveZendeskRecord`, `processZendeskTicketEvent`) |
| `collection.js` | Toronto Solid Waste collection schedule lookup & Discord notification (`fetchAndNotifyCollectionSchedule`, `buildCollectionScheduleResponse`, `formatCollectionDiscordMessage`) |

---

## 4. Database Collections (`pb_hooks/lib/pocketbase-types.ts`)

- `blog_posts`: Technical/dev blog posts (`content1`, `content2`, tags, images, `isDeleted`, timestamps)
- `climbing_posts`: Climbing logs (`climb_type`, `style`, grade, location, content, `isDeleted`, timestamps)
- `admin_settings`: Key/value runtime configuration & secrets (cached in `pocket.js`)
- `zendesk_tickets`: Stored Zendesk webhook payloads (auto-pruned after 90 days)
- `zendesk_organizations`, `zendeskuser_discorduser`: Zendesk-to-Discord routing mappings
- `users`, `huggies`: Auth and auxiliary collections

---

## 5. Routes, Webhooks & Cron Jobs

### Page & Feed Routes (`pb_hooks/pages/` & `pb_hooks/main.pb.js`)
- `GET /` — Combined homepage feed (blog + climbing)
- `GET /blog` → redirects to `/blog/posts`; `GET /blog/posts` & `GET /blog/posts/:title/:id`
- `GET /climbing` & `GET /climbing/:title/:id`
- `GET /faq`, `/privacy`, `/terms`, `/pagenotfound`
- `GET /rss.xml` (plus 301 aliases `/blog/rss.xml` → `/rss.xml?topic=blog`, `/climbing/rss.xml` → `/rss.xml?topic=climbing`)
- `GET /sitemap.xml` (alias `/sitemap`), `GET /sitemap-index.xml` (alias `/sitemap_index.xml`), `GET /robots.txt`

### JSON API & Webhook Endpoints
- `GET /api/posts` — Paginated/filtered list JSON (`section=home|blog|climbing`)
- `GET /api/post` — Single post JSON (`type=blog|climbing`)
- `GET /api/collection-schedule` — Secret-protected (`COLLECTION_CRON_SECRET`) Toronto waste collection check & Discord notification
- `POST /clippy/zendesk` — Secret-protected (`ZENDESK_WEBHOOK_SECRET`) Zendesk webhook receiver (`onRecordAfterCreateSuccess` triggers `processZendeskTicketEvent`)

### Scheduled Crons (`pb_hooks/main.pb.js`)
- `toronto_collection_weekly` (`0 22 * * 1`): Weekly Toronto collection schedule Discord notification
- `purge_old_zendesk_tickets` (`0 3 * * 0`): Deletes `zendesk_tickets` records older than 90 days

---

## 6. Frontend Architecture (`pb_public/js/` & `pb_public/sw.js`)

- **Hydration & SPA**: Server renders initial HTML + `#initial-route-data` and `#app-config-data` JSON scripts; `app.js` mounts Vue 3 + Vue Router (`createWebHistory`), consuming initial payloads without duplicate fetches.
- **Caching**: `api.js` maintains bounded in-memory `listCache` and `postCache` and preloads route images.
- **Themes**: Configured in `tailwind.config.js` (`nord`, `dark`, `mintGarden`) with cookie-backed theme selection in `+middleware.js`.
- **Service Worker (`pb_public/sw.js`)**: Never caches HTML documents or `/api/` JSON; uses Stale-While-Revalidate for `.css`/`.js` and Cache-First for fonts, icons, and `/api/files/` images.

---

## 7. Common Commands & Verification

| Command | Description |
| :--- | :--- |
| `npm run dev` | Build JS bundle, watch Tailwind CSS, and run PocketBase dev server |
| `npm run build` | Build minified Tailwind CSS (`app.css`) and precompiled JS (`app.bundle.min.js`) |
| `npm run check` | Run `node -c` syntax checks across `main.pb.js`, `+middleware.js`, `utils/*.js`, and `pb_public/js/*.js` |
| `npm test` | Run all 12 test suites (`node --test tests/*.test.js`) |
| `npm run format` / `npm run format:check` | Format or verify formatting with Prettier |
| `npm run typegen` | Regenerate `pb_hooks/lib/pocketbase-types.ts` (requires `.env` `PB_TYPEGEN_*` vars) |
| `npm run push` | Build, patch `phio`, and deploy to `mlt-blog` |

---

## 8. Environment Variables (`.env.example`)

- `DISCORD_BOT_TOKEN`
- `ZENDESK_WEBHOOK_SECRET`
- `COLLECTION_CRON_SECRET`
- `COLLECTION_SCHEDULE_ADDRESS`
- `PB_TYPEGEN_URL`, `PB_TYPEGEN_USERNAME`, `PB_TYPEGEN_PASSWORD`

---

## 9. Task Playbooks (Repeatable Workflows)

> If any of these workflows grow into standalone agent skills, extract them into `.agents/skills/<skill-name>/SKILL.md` with `name` and `description` frontmatter.

### Add or Modify a Page / API Route
1. Add query/data logic in `pb_hooks/pages/utils/pocket.js` and view-model/payload assembly in `pb_hooks/pages/utils/viewModels.js` or `routeHandlers.js`.
2. Add or update the EJS template under `pb_hooks/pages/(navbarLayout)/` (SSR pages) or `pb_hooks/pages/api/` (JSON endpoints).
3. If the route is part of the SPA, register it in `pb_public/js/app.js` and add any new UI components in `pb_public/js/components.js`.
4. Run `npm run check` and `npm test`.

### Update Frontend JS, Icons, or Tailwind Styles
1. Edit `pb_public/js/*.js`, `pb_public/icons/icons.json`, or Tailwind/DaisyUI classes in `pb_hooks/pages/**/*.ejs` (supporting `nord`, `dark`, and `mintGarden` themes).
2. Run `npm run build` to regenerate `pb_hooks/pages/app.css` and `pb_public/js/app.bundle.min.js` (with precompiled Vue templates).
3. If static assets changed in a way that requires cache busting, bump `CACHE_VERSION` in `pb_public/sw.js`.
4. Run `npm run check` and `npm test`.

### Update Database Schema & Types
1. Add or update a PocketBase migration in `pb_migrations/`.
2. Run `npm run typegen` (requires `PB_TYPEGEN_*` in `.env`) to refresh `pb_hooks/lib/pocketbase-types.ts`.

### Deploy
1. Verify formatting and tests: `npm run format:check && npm run check && npm test`.
2. Deploy with `npm run push` (builds assets, runs `scripts/patch-phio.mjs`, and deploys to `mlt-blog`).
