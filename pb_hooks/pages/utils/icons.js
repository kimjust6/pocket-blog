const ICON_DEFS = require("../../../pb_public/icons/icons.json");

function escapeAttr(val) {
    return String(val)
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

/**
 * Render an SVG icon from `pb_public/icons/icons.json` for server-side EJS templates.
 * @param {string} name
 * @param {{ svgId?: string, iconClass?: string }} [opts]
 * @returns {string}
 */
function renderIconSvg(name, opts = {}) {
    const def = ICON_DEFS[String(name || "").toLowerCase()];
    if (!def) return "";

    const attrs = [
        opts.svgId ? `id="${escapeAttr(opts.svgId)}"` : "",
        'xmlns="http://www.w3.org/2000/svg"',
        def.width ? `width="${def.width}"` : "",
        def.height ? `height="${def.height}"` : "",
        `viewBox="${def.viewBox}"`,
        def.fill ? `fill="${def.fill}"` : "",
        def.stroke ? `stroke="${def.stroke}"` : "",
        def.strokeWidth ? `stroke-width="${def.strokeWidth}"` : "",
        def.strokeLinecap ? `stroke-linecap="${def.strokeLinecap}"` : "",
        def.strokeLinejoin ? `stroke-linejoin="${def.strokeLinejoin}"` : "",
        (opts.iconClass || def.defaultClass) ? `class="${escapeAttr(opts.iconClass || def.defaultClass)}"` : "",
        'aria-hidden="true"',
    ]
        .filter(Boolean)
        .join(" ");

    const children = def.nodes
        .map(([tag, nodeAttrs]) => {
            const attrStr = Object.entries(nodeAttrs)
                .map(([k, v]) => `${k}="${escapeAttr(v)}"`)
                .join(" ");
            return `<${tag} ${attrStr} />`;
        })
        .join("");

    return `<svg ${attrs}>${children}</svg>`;
}

module.exports = {
    ICON_DEFS,
    renderIconSvg,
};
