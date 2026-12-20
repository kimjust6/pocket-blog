const {
    DEFAULT_BASE_URL,
    resolvePostType,
    getPostTypeConfig,
} = require("./constants.js");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Format a Date as `Mon DD, YYYY`, returning `""` for invalid dates.
 * @param {Date} date
 * @returns {string}
 */
function formatDateTime(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        return "";
    }
    const month = MONTHS[date.getMonth()];
    const day = date.getDate().toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${month} ${day}, ${year}`;
}

const BASE_URL_TTL_MS = 60 * 1000;
let cachedBaseUrl = null;
let cachedBaseUrlTs = 0;

/**
 * Resolve the canonical site base URL from PocketBase settings or fallback constant (with 60s TTL cache).
 * @returns {string}
 */
function getBaseUrl() {
    const now = Date.now();
    if (cachedBaseUrl && now - cachedBaseUrlTs < BASE_URL_TTL_MS) {
        return cachedBaseUrl;
    }
    try {
        if (typeof $app !== "undefined" && $app?.settings) {
            const meta = $app.settings()?.meta;
            const appUrl = meta?.appURL || meta?.appUrl;
            if (appUrl) {
                cachedBaseUrl = appUrl.replace(/\/+$/, "");
                cachedBaseUrlTs = now;
                return cachedBaseUrl;
            }
        }
    } catch (err) {
        if (typeof $app !== "undefined" && $app?.logger) {
            $app.logger().error("Error getting appURL from settings", "error", err);
        }
    }
    return DEFAULT_BASE_URL;
}

/**
 * Build the relative PocketBase file path for a record's cover image, or `null`.
 * @param {Object} blog
 * @returns {string|null}
 */
function getImageUrl(blog) {
    if (!blog) return null;

    if (typeof blog.getString === "function") {
        const coverImage = blog.getString("coverImage");
        const collectionId = blog.collectionId || blog.getString("collectionId") || blog.collection?.()?.id;
        const id = blog.id;

        if (coverImage && collectionId && id) {
            return `/api/files/${collectionId}/${id}/${coverImage}`;
        }
        return null;
    }

    if (blog.coverImage && blog.collectionId && blog.id) {
        return `/api/files/${blog.collectionId}/${blog.id}/${blog.coverImage}`;
    }
    return null;
}

/**
 * Convert a post title to a URL-safe slug.
 * @param {string} title
 * @returns {string}
 */
function slugifyTitle(title) {
    if (!title) return "";
    return title
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase();
}

/**
 * Build the canonical relative URL path for a blog post or climbing log.
 * @param {string} id
 * @param {string} title
 * @param {boolean} isClimbing
 * @returns {string}
 */
function getPostUrl(id, title, isClimbing) {
    const slug = slugifyTitle(title);
    const { routePrefix } = getPostTypeConfig(isClimbing);
    return `${routePrefix}/${encodeURIComponent(slug)}/${id}`;
}

/**
 * Resolve the primary publish/log date string for a post record.
 * @param {Object} record
 * @param {boolean} isClimbing
 * @returns {string}
 */
function getPostDateRaw(record, isClimbing) {
    const { dateField } = getPostTypeConfig(isClimbing);
    return record.getString(dateField) || record.getString("created");
}

/**
 * Escape special XML characters for safe embedding outside CDATA.
 * @param {string} value
 * @returns {string}
 */
function escapeXml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

/**
 * Safely embed arbitrary text/HTML inside an XML CDATA section by splitting `]]>`.
 * @param {string} value
 * @returns {string}
 */
function escapeCdata(value) {
    return String(value ?? "").replace(/\]\]>/g, "]]]]><![CDATA[>");
}

/**
 * Clean HTML for card previews and meta descriptions.
 * @param {string} html
 * @returns {string}
 */
function extractPreviewText(html) {
    if (!html || typeof html !== "string") return "";

    let clean = html;
    let prev = "";
    while (clean !== prev) {
        prev = clean;
        clean = clean.replace(/^\s*(?:<\/?(?:p|div|br)\b[^>]*>\s*)*<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/i, "");
        clean = clean.replace(
            /^\s*(?:<\/?(?:p|div|br)\b[^>]*>\s*)*<(strong|b|em|i|u|s|strike|del|ins|mark|small|big|sub|sup|code|kbd|samp|var|span|font)\b[^>]*>[\s\S]*?<\/\1>\s*:?\s*/i,
            ""
        );
    }

    clean = clean.replace(/<[^>]*>/g, "");

    clean = clean
        .replace(/&nbsp;/gi, " ")
        .replace(/&#160;/g, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/g, "'")
        .replace(/&[a-z0-9#]+;/gi, " ");

    return clean.replace(/\s+/g, " ").trim();
}

/**
 * Compute word count and formatted reading time from a post record's content fields.
 * @param {Object} record
 * @param {boolean} isClimbing
 * @returns {{ wordCount: number, readMinutes: number, readingTime: string }}
 */
function getReadingStats(record, isClimbing, precomputedLeadText = null) {
    const { contentFields } = getPostTypeConfig(isClimbing);
    let cleanFull = "";
    if (precomputedLeadText !== null) {
        const extraFields = contentFields.slice(1);
        const extraClean = extraFields.length
            ? extractPreviewText(extraFields.map((field) => record.getString(field) || "").join(" "))
            : "";
        cleanFull = extraClean ? `${precomputedLeadText} ${extraClean}` : precomputedLeadText;
    } else {
        const rawContent = contentFields.map((field) => record.getString(field) || "").join(" ");
        cleanFull = extractPreviewText(rawContent);
    }
    const wordCount = cleanFull ? cleanFull.trim().split(/\s+/).filter(Boolean).length : 0;
    const readMinutes = Math.max(1, Math.ceil(wordCount / 200));
    return {
        wordCount,
        readMinutes,
        readingTime: `${readMinutes} min read`,
    };
}

/**
 * Safely convert a date value to an ISO-8601 string, returning `null` if invalid.
 * @param {string|Date|number|null|undefined} rawDate
 * @returns {string|null}
 */
function safeToIsoString(rawDate) {
    if (!rawDate) return null;
    const d = rawDate instanceof Date ? rawDate : new Date(rawDate);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Check whether an HTML attribute value uses a dangerous URI scheme after
 * normalizing ASCII control characters, whitespace, and numeric entities.
 * @param {string} rawVal
 * @returns {boolean}
 */
function isDangerousUriValue(rawVal) {
    if (!rawVal || typeof rawVal !== "string") return false;
    const decoded = rawVal
        .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
            const code = parseInt(hex, 16);
            return Number.isFinite(code) ? String.fromCharCode(code) : "";
        })
        .replace(/&#(\d+);?/g, (_, dec) => {
            const code = parseInt(dec, 10);
            return Number.isFinite(code) ? String.fromCharCode(code) : "";
        });
    const normalized = decoded.replace(/[\u0000-\u0020\s]+/g, "").toLowerCase();
    return (
        normalized.startsWith("javascript:") ||
        normalized.startsWith("vbscript:") ||
        /^data:(?:text\/html|image\/svg\+xml|application\/)/i.test(normalized)
    );
}

/**
 * Strip dangerous tags, inline event handlers, and unsafe URI schemes from post HTML.
 * Loops until a fixed point to prevent nested-tag reconstruction bypasses.
 * @param {string} html
 * @returns {string}
 */
function sanitizeHtml(html) {
    if (!html || typeof html !== "string") return "";
    let clean = html;
    let prev = "";
    let iterations = 0;

    while (clean !== prev && iterations < 10) {
        prev = clean;
        iterations += 1;

        clean = clean
            .replace(/<(script|style|object|form|svg|math|template|applet)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
            .replace(/<\/?(script|style|object|embed|form|svg|math|template|applet|link|meta|base)\b[^>]*>/gi, "")
            .replace(/<iframe\b([^>]*)>([\s\S]*?<\/iframe\s*>)?/gi, (match, attrs) => {
                const srcMatch = attrs.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
                const src = srcMatch ? (srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? "").trim() : "";
                if (/^https?:\/\/(www\.)?youtube(-nocookie)?\.com\/embed\/[a-zA-Z0-9_-]+/i.test(src)) {
                    return match;
                }
                return "";
            })
            .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
            .replace(/\/on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, " ")
            .replace(
                /\b(href|src|xlink:href|action|formaction|poster)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
                (match, attr, dq, sq, uq) => {
                    const val = dq ?? sq ?? uq ?? "";
                    if (isDangerousUriValue(val)) {
                        return `${attr}="#"`;
                    }
                    return match;
                }
            );
    }

    return clean;
}

/**
 * Rewrite YouTube embeds to youtube-nocookie with responsive aspect-ratio styles.
 * @param {string} s
 * @returns {string}
 */
function toNoCookie(s) {
    if (!s || typeof s !== "string") return "";
    return sanitizeHtml(s)
        .replace(/https?:\/\/(www\.)?youtube\.com\/embed\//g, "https://www.youtube-nocookie.com/embed/")
        .replace(/<iframe([^>]*?)>/gi, (match, attrs) => {
            const isYT = /youtube(-nocookie)?\.com\/embed\//.test(match);
            if (!isYT) return match;

            let cleanAttrs = attrs.replace(/\s+sandbox="[^"]*"/gi, "");
            cleanAttrs += ' sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"';

            const wMatch = cleanAttrs.match(/\bwidth=["']?(\d+)/i);
            const hMatch = cleanAttrs.match(/\bheight=["']?(\d+)/i);
            const width = wMatch ? parseInt(wMatch[1], 10) : null;
            const height = hMatch ? parseInt(hMatch[1], 10) : null;

            let isVertical = false;
            let aspectRatio = "16 / 9";
            if (width && height && height > width) {
                isVertical = true;
                aspectRatio = `${width} / ${height}`;
            } else if (width && height) {
                aspectRatio = `${width} / ${height}`;
            }

            if (!/\btitle=/i.test(cleanAttrs)) {
                cleanAttrs = ' title="YouTube video player"' + cleanAttrs;
            }
            if (!/\ballow=/i.test(cleanAttrs)) {
                cleanAttrs +=
                    ' allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"';
            }
            if (!/\ballowfullscreen\b/i.test(cleanAttrs)) {
                cleanAttrs += " allowfullscreen";
            }
            if (!/\bloading=/i.test(cleanAttrs)) {
                cleanAttrs += ' loading="lazy"';
            }

            const styleMatch = cleanAttrs.match(/\bstyle=["']([^"']*)["']/i);
            let styleContent = styleMatch ? styleMatch[1].trim() : "";
            if (styleContent && !styleContent.endsWith(";")) styleContent += ";";

            styleContent = styleContent
                .replace(/(?:^|;)\s*display:[^;]+;?/gi, ";")
                .replace(/(?:^|;)\s*margin-left:[^;]+;?/gi, ";")
                .replace(/(?:^|;)\s*margin-right:[^;]+;?/gi, ";")
                .replace(/(?:^|;)\s*max-width:[^;]+;?/gi, ";")
                .replace(/(?:^|;)\s*width:[^;]+;?/gi, ";")
                .replace(/(?:^|;)\s*height:[^;]+;?/gi, ";")
                .replace(/(?:^|;)\s*aspect-ratio:[^;]+;?/gi, ";")
                .replace(/;+/g, ";")
                .trim();
            if (styleContent.startsWith(";")) styleContent = styleContent.slice(1).trim();

            const maxWidthVal = isVertical ? `min(100%, ${width || 400}px)` : "100%";
            const responsiveStyles = `max-width: ${maxWidthVal}; width: 100%; height: auto; aspect-ratio: ${aspectRatio}; display: block; margin-left: auto; margin-right: auto;`;
            const finalStyle = styleContent ? `${styleContent} ${responsiveStyles}` : responsiveStyles;

            if (styleMatch) {
                cleanAttrs = cleanAttrs.replace(/\bstyle=["'][^"']*["']/i, `style="${finalStyle}"`);
            } else {
                cleanAttrs += ` style="${finalStyle}"`;
            }

            return `<iframe${cleanAttrs}>`;
        });
}

/**
 * Extract raw tag/attribute strings from a blog post or climbing log record.
 * @param {Object} record
 * @param {boolean} itemIsClimbing
 * @param {boolean} [includeLocation=false]
 * @returns {string[]}
 */
function extractPostTags(record, itemIsClimbing, includeLocation = false) {
    if (!record) return [];
    if (itemIsClimbing) {
        const fields = includeLocation
            ? ["climbType", "grade", "style", "location"]
            : ["climbType", "grade", "style"];
        return fields
            .map((f) => record.getString(f))
            .map((v) => (v ? v.trim() : ""))
            .filter(Boolean);
    }
    const blogTags = record.getString("tags");
    if (!blogTags) return [];
    return blogTags
        .split(";")
        .map((t) => t.trim())
        .filter(Boolean);
}

/**
 * Extract structured tag/attribute badges from a blog post or climbing log record.
 * @param {Object} record
 * @param {boolean} itemIsClimbing
 * @param {boolean} includeLocation
 * @returns {Array<{text: string, query: string, isLocation?: boolean}>}
 */
function extractPostBadges(record, itemIsClimbing, includeLocation = false) {
    const location = itemIsClimbing && includeLocation ? record.getString("location")?.trim() : "";
    return extractPostTags(record, itemIsClimbing, includeLocation).map((tag) => {
        if (location && tag === location) {
            return { text: tag, query: tag, isLocation: true };
        }
        return { text: tag, query: tag };
    });
}

/**
 * Resolve a thumbnail or full-size image URL for a post record.
 * @param {Object} record
 * @param {boolean} itemIsClimbing
 * @param {string} thumbSpec
 * @returns {string|null}
 */
function resolvePostImage(record, itemIsClimbing, thumbSpec) {
    const rawImg = getImageUrl(record);
    if (rawImg) {
        return `${rawImg}?thumb=${thumbSpec}`;
    }
    return itemIsClimbing ? "/background.webp" : null;
}

/**
 * Build a responsive `srcset` string from PocketBase's registered thumbnail widths.
 * @param {Object} record
 * @returns {string|null}
 */
function resolvePostImageSrcset(record) {
    const rawImg = getImageUrl(record);
    if (!rawImg) return null;
    return `${rawImg}?thumb=350x0 350w, ${rawImg}?thumb=800x0 800w, ${rawImg}?thumb=1000x0 1000w`;
}

/**
 * Normalize a `blog_posts` or `climbing_posts` record into a uniform domain object (LSP).
 * @param {Object} record
 * @param {boolean|string} [typeOrBool]
 * @returns {Object|null}
 */
function normalizePostRecord(record, typeOrBool) {
    if (!record) return null;
    const colName = typeof record.collection === "function"
        ? record.collection()?.name
        : record.collection?.name;
    const postType = resolvePostType(
        typeOrBool !== undefined
            ? typeOrBool
            : record.collectionName === "climbing_posts" ||
              colName === "climbing_posts" ||
              (typeof record.getString === "function" && !!record.getString("climbType"))
    );
    const isClimbing = postType === "climbing";
    const title = record.getString("title") || "";
    const dateRaw = getPostDateRaw(record, isClimbing);
    const updatedRaw = record.getString("updated") || "";

    return {
        id: record.id,
        postType,
        isClimbing,
        title,
        slug: slugifyTitle(title),
        dateRaw,
        updatedRaw,
        leadContent: record.getString(isClimbing ? "content" : "content1") || "",
        secondaryContent: !isClimbing ? record.getString("content2") || "" : "",
        coverImageAlt: record.getString("coverImageAlt") || title || null,
        location: isClimbing ? record.getString("location") || null : null,
        rawRecord: record,
    };
}

module.exports = {
    formatDateTime,
    safeToIsoString,
    sanitizeHtml,
    getBaseUrl,
    getImageUrl,
    slugifyTitle,
    getPostUrl,
    getPostDateRaw,
    escapeXml,
    escapeCdata,
    extractPreviewText,
    getReadingStats,
    toNoCookie,
    extractPostTags,
    extractPostBadges,
    resolvePostImage,
    resolvePostImageSrcset,
    normalizePostRecord,
};
