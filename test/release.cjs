// Installs the packed command line the way a user would. Run "npm run package" first.
const cp = require("node:child_process"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "sect-installed-"));
const at = (f) => path.join(root, f);
const run = (exe, args) =>
  cp.execFileSync(exe, args, {
    cwd: root,
    encoding: "utf8",
    timeout: 90000,
    shell: exe === "npm" && process.platform === "win32",
  });
const cli = at("node_modules/sect-shopify/bin/sect.js");
const exec = (...args) => run(process.execPath, [cli, ...args]);
let watcher;
async function wait(fn) {
  for (let i = 0; i < 180; i++) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw Error("Timeout " + fn);
}
async function main() {
  fs.writeFileSync(
    at("package.json"),
    '{"name":"sect-release-test","private":true}',
  );
  run("npm", [
    "install",
    "--offline",
    "--no-audit",
    "--no-fund",
    "--ignore-scripts",
    path.resolve(
      `dist-release/sect-cli-${require("../package.json").version}.tgz`,
    ),
  ]);
  assert.ok(fs.existsSync(at("node_modules/.bin/sect")));
  console.log(exec("--version"));
  exec("init", "--theme", "theme");
  exec("new", "section", "hero", "--template", "banner");
  let src = at("src/sections/hero.sect"),
    out = at("theme/sections/hero.liquid");
  const read = (f) => fs.readFileSync(f, "utf8"),
    sample = read(src);
  assert.ok(
    JSON.parse(exec("check", "--strict", "--format", "json")).files === 1,
  );
  assert.ok(
    run(process.execPath, [
      cli,
      "build",
      "src/sections/hero.sect",
      "--stdout",
    ]).includes("section.settings.heading"),
  );
  let log = "";
  watcher = cp.spawn(process.execPath, [cli, "dev"], { cwd: root });
  watcher.stderr.on("data", (chunk) => (log += chunk));
  await wait(() => fs.existsSync(out));
  const original = read(out);
  fs.writeFileSync(src, sample.replace("@heading", "@headng"));
  await wait(() => log.includes("S201"));
  assert.equal(read(out), original);
  fs.writeFileSync(
    src,
    sample
      .replace("Free delivery", "Faster delivery")
      .replace('"Hero"', '"Renamed"'),
  );
  await wait(() => read(out).includes("Faster delivery"));
  assert.deepEqual(fs.readdirSync(path.dirname(out)), ["hero.liquid"]);
  const ms = [];
  for (let n = 0; n < 12; n++) {
    const value = "Delivery " + n + "!";
    const now = performance.now();
    fs.writeFileSync(src, sample.replace("Free delivery", value));
    for (let i = 0; i < 1000 && !read(out).includes(value); i++)
      await new Promise((r) => setTimeout(r, 5));
    assert.ok(read(out).includes(value));
    ms.push(performance.now() - now);
  }
  ms.sort((a, b) => a - b);
  console.log(
    "Save to file (12 edits) median / p95 ms",
    ms[5].toFixed(1),
    ms[11].toFixed(1),
  );
  assert.ok(
    exec("import", "theme/sections/hero.liquid", "--dry-run").includes(
      'section "Hero"',
    ),
  );
  assert.ok(exec("doctor").includes("version"));
  assert.ok(
    read(at("node_modules/sect-shopify/web/dist/index.html")).includes(
      "Sect Studio",
    ),
  );
  console.log(
    "PASS offline npm install, init, new, strict check, stdout, dev watcher, failed save, title change, 12 saves, import, doctor and bundled editor",
  );
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    if (watcher) watcher.kill();
    fs.rmSync(root, { recursive: true, force: true });
  });
