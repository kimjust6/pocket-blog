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

  const blogPosts = findCollectionSafe(["pbc_1367580905", "blog_posts", "blogposts"]);
  if (blogPosts) {
    const field = blogPosts.fields.getByName("coverImage");
    if (field) {
      field.thumbs = ["100x100", "350x0", "800x0", "1000x0"];
      app.save(blogPosts);
    }
  }

  const climbingPosts = findCollectionSafe(["pbc_1868599333", "climbing_posts", "climbing_logs"]);
  if (climbingPosts) {
    const field = climbingPosts.fields.getByName("coverImage");
    if (field) {
      field.thumbs = ["100x100", "350x0", "800x0", "1000x0"];
      app.save(climbingPosts);
    }
  }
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
    const field = blogPosts.fields.getByName("coverImage");
    if (field) {
      field.thumbs = null;
      app.save(blogPosts);
    }
  }

  const climbingPosts = findCollectionSafe(["pbc_1868599333", "climbing_posts", "climbing_logs"]);
  if (climbingPosts) {
    const field = climbingPosts.fields.getByName("coverImage");
    if (field) {
      field.thumbs = ["100x100", "350x0"];
      app.save(climbingPosts);
    }
  }
})
