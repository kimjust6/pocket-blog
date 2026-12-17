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

  // 1. blogposts (later renamed to blog_posts in 1782355438_updated_blogposts.js)
  if (!findCollectionSafe(["pbc_1367580905", "blogposts", "blog_posts"])) {
    const blogposts = new Collection({
      id: "pbc_1367580905",
      name: "blogposts",
      type: "base",
      fields: [
        {
          name: "title",
          type: "text",
        },
        {
          name: "isDeleted",
          type: "bool",
        },
        {
          name: "content1",
          type: "editor",
        },
        {
          name: "content2",
          type: "editor",
        },
        {
          name: "tags",
          type: "text",
        },
        {
          name: "coverImageAlt",
          type: "url",
        },
        {
          name: "coverImage",
          type: "file",
          maxSelect: 1,
          maxSize: 52428800,
          mimeTypes: [],
          thumbs: [],
          protected: false,
        },
        {
          name: "manualPublishDate",
          type: "date",
        },
        {
          name: "created",
          type: "autodate",
          onCreate: true,
          onUpdate: false,
        },
        {
          name: "updated",
          type: "autodate",
          onCreate: true,
          onUpdate: true,
        },
        {
          name: "user",
          type: "relation",
          collectionId: "_pb_users_auth_",
          maxSelect: 1,
          minSelect: 0,
          cascadeDelete: false,
        },
      ],
      listRule: "",
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    });
    app.save(blogposts);
  }

  // 2. admin_settings
  if (!findCollectionSafe(["pbc_1443811924", "admin_settings"])) {
    const adminSettings = new Collection({
      id: "pbc_1443811924",
      name: "admin_settings",
      type: "base",
      fields: [
        {
          name: "key",
          type: "text",
          required: true,
        },
        {
          name: "value",
          type: "text",
        },
        {
          name: "category",
          type: "text",
        },
        {
          name: "created",
          type: "autodate",
          onCreate: true,
          onUpdate: false,
        },
        {
          name: "updated",
          type: "autodate",
          onCreate: true,
          onUpdate: true,
        },
      ],
      indexes: [
        "CREATE UNIQUE INDEX `idx_XDPgPD9vzK` ON `admin_settings` (`key`)",
      ],
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    });
    app.save(adminSettings);
  }

  // 3. zendesk_tickets
  if (!findCollectionSafe(["pbc_2819920234", "zendesk_tickets"])) {
    const zendeskTickets = new Collection({
      id: "pbc_2819920234",
      name: "zendesk_tickets",
      type: "base",
      fields: [
        {
          name: "ticketId",
          type: "number",
          onlyInt: true,
        },
        {
          name: "ticketType",
          type: "text",
        },
        {
          name: "data",
          type: "json",
        },
        {
          name: "zendeskUserId",
          type: "number",
        },
        {
          name: "zendeskActorId",
          type: "number",
        },
        {
          name: "created",
          type: "autodate",
          onCreate: true,
          onUpdate: false,
        },
        {
          name: "updated",
          type: "autodate",
          onCreate: true,
          onUpdate: true,
        },
      ],
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    });
    app.save(zendeskTickets);
  }

  // 4. zendeskuser_discorduser
  if (!findCollectionSafe(["pbc_799776212", "zendeskuser_discorduser"])) {
    const zendeskDiscord = new Collection({
      id: "pbc_799776212",
      name: "zendeskuser_discorduser",
      type: "base",
      fields: [
        {
          name: "name",
          type: "text",
        },
        {
          name: "description",
          type: "text",
        },
        {
          name: "zendesk_id",
          type: "text",
        },
        {
          name: "discord_id",
          type: "text",
        },
        {
          name: "notification_options",
          type: "text",
        },
        {
          name: "created",
          type: "autodate",
          onCreate: true,
          onUpdate: false,
        },
        {
          name: "updated",
          type: "autodate",
          onCreate: true,
          onUpdate: true,
        },
      ],
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    });
    app.save(zendeskDiscord);
  }

  // 5. zendesk_organizations
  if (!findCollectionSafe(["pbc_801985816", "zendesk_organizations"])) {
    const zendeskOrgs = new Collection({
      id: "pbc_801985816",
      name: "zendesk_organizations",
      type: "base",
      fields: [
        {
          name: "organizationName",
          type: "text",
        },
        {
          name: "organizationId",
          type: "text",
        },
        {
          name: "shortHand",
          type: "text",
        },
        {
          name: "created",
          type: "autodate",
          onCreate: true,
          onUpdate: false,
        },
        {
          name: "updated",
          type: "autodate",
          onCreate: true,
          onUpdate: true,
        },
      ],
      indexes: [
        "CREATE INDEX `idx_S2wlZJE8uT` ON `zendesk_organizations` (`organizationId`)",
      ],
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    });
    app.save(zendeskOrgs);
  }
}, (app) => {
  const targets = [
    ["pbc_801985816", "zendesk_organizations"],
    ["pbc_799776212", "zendeskuser_discorduser"],
    ["pbc_2819920234", "zendesk_tickets"],
    ["pbc_1443811924", "admin_settings"],
    ["pbc_1367580905", "blogposts", "blog_posts"],
  ];

  for (const namesOrIds of targets) {
    for (const key of namesOrIds) {
      try {
        const col = app.findCollectionByNameOrId(key);
        if (col) {
          app.delete(col);
          break;
        }
      } catch (_) {}
    }
  }
});
