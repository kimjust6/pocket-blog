/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  let collection;
  try {
    collection = app.findCollectionByNameOrId("pbc_1868599333");
  } catch (_) {
    collection = app.findCollectionByNameOrId("climbing_logs");
  }

  // update collection data
  unmarshal({
    "name": "climbing_posts"
  }, collection)

  return app.save(collection)
}, (app) => {
  let collection;
  try {
    collection = app.findCollectionByNameOrId("pbc_1868599333");
  } catch (_) {
    collection = app.findCollectionByNameOrId("climbing_logs");
  }

  // update collection data
  unmarshal({
    "name": "climbing_logs"
  }, collection)

  return app.save(collection)
})
