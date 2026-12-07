/**
 * Facade module re-exporting blog domain helpers (`viewModels.js`, `routeHandlers.js`, `format.js`, `analytics.js`, `seo.js`).
 */
const format = require("./format.js");
const analytics = require("./analytics.js");
const seo = require("./seo.js");
const viewModels = require("./viewModels.js");
const routeHandlers = require("./routeHandlers.js");
const { getAdjacentPosts } = require("./pocket.js");

module.exports = Object.assign(
    {},
    format,
    analytics,
    seo,
    viewModels,
    routeHandlers,
    { getAdjacentPosts }
);
