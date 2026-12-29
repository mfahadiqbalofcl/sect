const fs = require("fs"),
  path = require("path");
const roots = new Set();
function add(name) {
  if (roots.has(name)) return;
  roots.add(name);
  let pkg = JSON.parse(
    fs.readFileSync("node_modules/" + name + "/package.json"),
  );
  for (const dep in pkg.dependencies || {}) add(dep);
}
for (const name of [
  "codemirror",
  "@codemirror/view",
  "@codemirror/lint",
  "@codemirror/autocomplete",
  "@codemirror/state",
])
  add(name);
const summary = [...roots]
  .sort()
  .map((name) => {
    const base = path.join("node_modules", name),
      file = fs.readdirSync(base).find((x) => /^licen[cs]e/i.test(x));
    if (!file) throw Error("License missing " + name);
    return (
      "## " + name + "\n\n" + fs.readFileSync(path.join(base, file), "utf8")
    );
  })
  .join("\n\n");
fs.writeFileSync(
  "docs/Browser-Notices.md",
  "# Browser dependency notices\n\n" + summary + "\n",
);
