module.exports = function (api) {
    return {
        plugins: [
            {
                name: 'pocketpages-plugin-js-sdk',
                options: {
                    // Use the regular SDK instead of JSVM
                    sdk: 'pocketbase',
                },
            },
            'pocketpages-plugin-ejs',
            `${__hooks}/pages/utils/status-responder.js`,
        ],
        debug:
            (typeof $app !== 'undefined' && typeof $app.isDev === 'function' && $app.isDev()) ||
            (typeof process !== 'undefined' && process?.env?.DEBUG === 'true'),
    }
}
