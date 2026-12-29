// Development-time extraction from Shopify's versioned MIT-licensed definitions.
const fs = require("fs"),
  path = require("path");
const root = path.resolve(
  process.argv[2] || "node_modules/@shopify/theme-check-docs-updater",
);
const data = require(path.join(root, "data/setting.json"));
const settings = {};
for (const t of data.properties.type.enum) {
  if (["color_scheme_group", "color_palette"].includes(t)) continue;
  const def = data.definitions[t];
  settings[t] = {
    attributes: Object.keys(def.properties).filter(
      (k) => !["type", "id", "content"].includes(k),
    ),
    required: def.required || [],
  };
}
const version = require(path.join(root, "package.json")).version;
fs.writeFileSync(
  "lib/profile.json",
  JSON.stringify(
    {
      source: "@shopify/theme-check-docs-updater",
      version,
      ...require(path.join(root, "data/latest.json")),
      settings,
    },
    null,
    2,
  ) + "\n",
);
fs.copyFileSync(path.join(root, "LICENSE.md"), "docs/Shopify-Notice.md");
