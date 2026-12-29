// Collects the files attached to a GitHub release in dist-release/.
const { execFileSync } = require("node:child_process"),
  crypto = require("node:crypto"),
  fs = require("node:fs"),
  path = require("node:path");
const { version } = require("../package.json");
const out = path.resolve("dist-release"),
  shell = process.platform === "win32";
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
const run = (exe, args, cwd) =>
  execFileSync(exe, args, {
    cwd,
    shell,
    stdio: ["ignore", "ignore", "inherit"],
  });
run("npm", ["pack", "--pack-destination", out]);
fs.renameSync(
  path.join(out, `sect-shopify-${version}.tgz`),
  path.join(out, `sect-cli-${version}.tgz`),
);
execFileSync(
  process.execPath,
  [
    require.resolve("@vscode/vsce/vsce"),
    "package",
    "--no-dependencies",
    "--out",
    path.join(out, `sect-vscode-${version}.vsix`),
  ],
  { cwd: "vscode", stdio: ["ignore", "ignore", "inherit"] },
);
fs.copyFileSync(
  "web/dist/index.html",
  path.join(out, `sect-studio-${version}.html`),
);
const sums = fs
  .readdirSync(out)
  .sort()
  .map(
    (f) =>
      crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(out, f)))
        .digest("hex") +
      "  " +
      f,
  );
fs.writeFileSync(path.join(out, "SHA256SUMS"), sums.join("\n") + "\n");
console.log(sums.join("\n"));
