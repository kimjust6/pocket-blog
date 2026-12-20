/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const findCollectionSafe = (namesOrIds) => {
    for (const key of namesOrIds) {
      try {
        const col = app.findCollectionByNameOrId(key);
        if (col) return col;
      } catch (_) {}
    }
    return null;
  };

  const lockRules = (col) => {
    if (!col) return;
    unmarshal(
      {
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      },
      col
    );
    app.save(col);
  };

  // 1. Lock down blog_posts and restrict coverImage to safe image MIME types
  const blogPosts = findCollectionSafe(["pbc_1367580905", "blog_posts", "blogposts"]);
  if (blogPosts) {
    unmarshal(
      {
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      },
      blogPosts
    );
    const coverField = blogPosts.fields.getByName("coverImage");
    if (coverField) {
      coverField.mimeTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    }
    app.save(blogPosts);
  }

  // 2. Lock down climbing_posts (read server-side via $app in pb_hooks)
  lockRules(findCollectionSafe(["pbc_1868599333", "climbing_posts", "climbing_logs"]));

  // 3. Lock down built-in users collection (disables open public signup)
  lockRules(findCollectionSafe(["_pb_users_auth_", "users"]));

  // 4. Defensively enforce superuser-only rules on internal/sensitive collections
  lockRules(findCollectionSafe(["pbc_1443811924", "admin_settings"]));
  lockRules(findCollectionSafe(["pbc_2819920234", "zendesk_tickets"]));
  lockRules(findCollectionSafe(["pbc_799776212", "zendeskuser_discorduser"]));
  lockRules(findCollectionSafe(["pbc_801985816", "zendesk_organizations"]));
}, (app) => {
  const findCollectionSafe = (namesOrIds) => {
    for (const key of namesOrIds) {
      try {
        const col = app.findCollectionByNameOrId(key);
        if (col) return col;
      } catch (_) {}
    }
    return null;
  };

  const blogPosts = findCollectionSafe(["pbc_1367580905", "blog_posts", "blogposts"]);
  if (blogPosts) {
    unmarshal({ listRule: "", viewRule: null }, blogPosts);
    const coverField = blogPosts.fields.getByName("coverImage");
    if (coverField) {
      coverField.mimeTypes = [];
    }
    app.save(blogPosts);
  }

  const climbingPosts = findCollectionSafe(["pbc_1868599333", "climbing_posts", "climbing_logs"]);
  if (climbingPosts) {
    unmarshal({ listRule: "", viewRule: "" }, climbingPosts);
    app.save(climbingPosts);
  }

  const users = findCollectionSafe(["_pb_users_auth_", "users"]);
  if (users) {
    unmarshal(
      {
        listRule: "id = @request.auth.id",
        viewRule: "id = @request.auth.id",
        createRule: "",
        updateRule: "id = @request.auth.id",
        deleteRule: "id = @request.auth.id",
      },
      users
    );
    app.save(users);
  }
});
