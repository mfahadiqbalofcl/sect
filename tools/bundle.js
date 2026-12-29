const { buildSync } = require("esbuild"),
  fs = require("fs");
const read = (f) => fs.readFileSync(f, "utf8");
const samples = Object.fromEntries(
  ["banner", "slides", "offer", "video"].map((s) => [
    s + ".sect",
    read("examples/" + s + ".sect"),
  ]),
);
function build(entry, define = {}) {
  return buildSync({
    entryPoints: ["web/" + entry + ".js"],
    bundle: true,
    write: false,
    platform: "browser",
    minify: true,
    define,
    legalComments: "inline",
  }).outputFiles[0].text;
}
const script = build("app", {
  SAMPLES: JSON.stringify(samples),
  WORKERCODE: JSON.stringify(build("worker")),
});
fs.mkdirSync("web/dist", { recursive: true });
fs.writeFileSync(
  "web/dist/index.html",
  read("web/index.html")
    .replaceAll(
      "MARK64",
      Buffer.from(read("brand/mark.svg")).toString("base64"),
    )
    .replace("STYLEHERE", () => read("web/style.css"))
    .replace("SCRIPTAPP", () => script.replace(/<\/script/gi, "<\\/script")),
);
require("./notices");
const notices =
  read("docs/Browser-Notices.md") + "\n" + read("docs/Shopify-Notice.md");
fs.appendFileSync(
  "web/dist/index.html",
  "\n<!--\n" + notices.replaceAll("--", "- -") + "\n-->\n",
);
