/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  ["blog_posts", "climbing_posts"].forEach((name) => {
    const col = app.findCollectionByNameOrId(name);
    if (!col) return;
    const field = col.fields.getByName("coverImage");
    if (field) {
      field.thumbs = ["100x100", "350x0", "800x0", "1000x0", "1200x630"];
      app.save(col);
    }
  });
}, (app) => {
  ["blog_posts", "climbing_posts"].forEach((name) => {
    const col = app.findCollectionByNameOrId(name);
    if (!col) return;
    const field = col.fields.getByName("coverImage");
    if (field) {
      field.thumbs = ["100x100", "350x0", "800x0", "1000x0"];
      app.save(col);
    }
  });
});
