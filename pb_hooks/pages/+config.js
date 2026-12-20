module.exports = function (api) {
    return {
        plugins: [
            'pocketpages-plugin-ejs',
            `${__hooks}/pages/utils/status-responder.js`,
        ],
        debug:
            (typeof $app !== 'undefined' && typeof $app.isDev === 'function' && $app.isDev()) ||
            (typeof process !== 'undefined' && process?.env?.DEBUG === 'true'),
    }
}
