const fs = require("fs");
fs.copyFileSync("brand/icon.png", "vscode/icon.png");
require("esbuild").buildSync({
  entryPoints: ["vscode/extension.js"],
  bundle: true,
  platform: "node",
  target: "node18",
  external: ["vscode"],
  outfile: "vscode/dist/extension.js",
});
