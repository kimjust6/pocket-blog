migrate((app) => {
    try {
        app.db()
            .newQuery(
                "CREATE INDEX IF NOT EXISTS `idx_blog_posts_sort_date` ON `blog_posts` (`isDeleted`, COALESCE(NULLIF(`manualPublishDate`, ''), `created`) DESC, `created` DESC)"
            )
            .execute();
        app.db()
            .newQuery(
                "CREATE INDEX IF NOT EXISTS `idx_climbing_posts_sort_date` ON `climbing_posts` (`isDeleted`, COALESCE(NULLIF(`date`, ''), `created`) DESC, `created` DESC)"
            )
            .execute();
        console.log("[MIGRATION] Successfully created expression sort indexes");
    } catch (e) {
        console.log("[MIGRATION] Error creating expression sort indexes:", e);
    }
}, (app) => {
    try {
        app.db().newQuery("DROP INDEX IF EXISTS `idx_blog_posts_sort_date`").execute();
        app.db().newQuery("DROP INDEX IF EXISTS `idx_climbing_posts_sort_date`").execute();
    } catch (_) {}
});
