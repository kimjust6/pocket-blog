/**
 * PocketPages response plugin that honors api.status / api.data.status
 * when sending HTML responses (e.g. custom 404 and error pages).
 *
 * Kept in a standalone module and referenced by path in +config.js so that
 * no inline function is stored in $app.store() (which strips functions on
 * Pocker / cross-VM serialization).
 */
module.exports = function statusResponderFactory() {
    return {
        name: 'status-responder',
        onResponse: ({ content, api }) => {
            const status = api.status || api.data?.status || 200;
            api.response.html(status, content);
            return true;
        },
    };
};
