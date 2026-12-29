// Drives Studio in headless Chromium. Set SECT_CHROMIUM to a browser binary, or
// run "npx playwright-core install chromium-headless-shell" first.
// SECT_SCREENSHOTS=folder also saves the images used in the docs.
const { chromium } = require("playwright-core"),
  { execFileSync, spawn } = require("node:child_process"),
  http = require("node:http"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
const root = path.join(__dirname, ".."),
  cli = path.join(root, "bin/sect.js"),
  data = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "sect-studio-")),
  );
const shots = process.env.SECT_SCREENSHOTS;
async function main() {
  const server = spawn(process.execPath, [cli, "studio", "--port", "0"], {
    env: { ...process.env, SECT_DATA: data, SECT_TOKEN: "" },
  });
  // The public copy is a plain file on GitHub Pages, below /sect/.
  const pages = http.createServer((req, res) => {
    if (req.url !== "/sect/") return res.writeHead(404).end();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    fs.createReadStream(path.join(root, "web/dist/index.html")).pipe(res);
  });
  await new Promise((ok) => pages.listen(0, "127.0.0.1", ok));
  const hosted = `http://127.0.0.1:${pages.address().port}/sect/`;
  let browser;
  try {
    const line = await new Promise((ok) => server.stderr.once("data", ok));
    const url = String(line).trim().split(" ").at(-1);
    browser = await chromium.launch({
      executablePath: process.env.SECT_CHROMIUM,
    });
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    const shot = (name) =>
      shots && page.screenshot({ path: path.join(shots, name + ".png") });
    const status = (text) =>
      page.waitForFunction(
        (t) => document.querySelector("#status").textContent.includes(t),
        text,
      );
    await page.goto(url);
    for (const name of ["slides", "video", "offer", "banner"]) {
      await page.click(`#files button:has-text("${name}.sect")`);
      await status("Compiled");
      const [file] = await Promise.all([
        page.waitForEvent("download"),
        page.click("#export"),
      ]);
      const expected = execFileSync(process.execPath, [
        cli,
        "build",
        path.join(root, "examples", name + ".sect"),
        "--stdout",
      ]);
      assert.deepEqual(fs.readFileSync(await file.path()), expected, name);
    }
    await page.click("#fields");
    assert.equal(await page.locator("#controls input").count(), 3);
    await shot("studio-fields");
    await page.click("#liquid");
    const editor = page.locator("#editor .cm-content");
    await editor.click();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.insertText("\nsetting heading : text\n");
    await status("Fix the error");
    assert.ok(await page.isDisabled("#export"));
    await shot("studio-error");
    await page.keyboard.press("ControlOrMeta+z");
    await status("Compiled");
    await page.click("#sync");
    await page.click("text=Save revision");
    await page.waitForSelector("text=Saved r1");
    assert.ok(
      fs.existsSync(path.join(data, "history/banner.sect/1/banner.liquid")),
    );
    await page.click("#close");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.selectOption("#switch", "slides.sect");
    await status("Compiled");
    await shot("studio-mobile");
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= 390),
    );
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      }),
      one = await context.newPage(),
      two = await context.newPage();
    const requests = [];
    for (const p of [one, two]) {
      p.setDefaultTimeout(10000);
      p.on("pageerror", (e) => errors.push(String(e)));
      p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      p.on("dialog", (d) => d.accept());
      p.on("request", (r) => requests.push(r.url()));
      await p.goto(hosted);
      await p.waitForFunction(() =>
        document.querySelector("#status").textContent.includes("Compiled"),
      );
      assert.ok(await p.isHidden("#sync"), "no server button on a static host");
    }
    if (shots) await one.screenshot({ path: path.join(shots, "studio.png") });
    const type = async (p, text) => {
      await p.locator("#editor .cm-content").click();
      await p.keyboard.press("ControlOrMeta+Home");
      await p.keyboard.insertText(text);
    };
    const list = (p) => p.locator("#files button").allTextContents();
    await type(one, "# from one\n");
    await two.click('#files button:has-text("video.sect")');
    await type(two, "# from two\n");
    await one.click("#new");
    await one.fill("#modal input", "video.sect");
    await one.click("text=Create");
    assert.ok(await one.isVisible("text=video.sect already exists"));
    await one.fill("#modal input", "added");
    await one.keyboard.press("Enter");
    await one.click("#rename");
    await one.fill("#modal input", "renamed.sect");
    await one.keyboard.press("Enter");
    await one.click('#files button:has-text("offer.sect")');
    await one.click("#delete");
    await one.keyboard.press("ControlOrMeta+s");
    await two.waitForFunction(
      () => !document.querySelector("#files").textContent.includes("offer"),
    );
    const expected = [
      "banner.sect",
      "slides.sect",
      "video.sect",
      "renamed.sect",
    ];
    assert.deepEqual((await list(two)).sort(), [...expected].sort());
    await one.reload();
    assert.deepEqual((await list(one)).sort(), [...expected].sort());
    for (const [file, text] of [
      ["banner.sect", "# from one"],
      ["video.sect", "# from two"],
    ]) {
      await one.click(`#files button:has-text("${file}")`);
      assert.ok(
        (await one.textContent("#editor .cm-content")).startsWith(text),
      );
    }
    await one.click("#help");
    if (shots) await one.screenshot({ path: path.join(shots, "guide.png") });
    assert.equal(await one.locator("#modal a").count(), 3);
    assert.deepEqual(
      requests.filter((u) => u !== hosted && !/^(blob|data):/.test(u)),
      [],
      "the hosted page makes no other requests",
    );
    await page.goto(pathToFileURL(path.join(root, "web/dist/index.html")).href);
    await status("Compiled");
    assert.deepEqual(errors, []);
    console.log(
      "PASS Studio: export parity, errors, recovery, server save, phone layout, hosted page, two tabs, single file",
    );
  } finally {
    await browser?.close();
    server.kill();
    pages.close();
    fs.rmSync(data, { recursive: true, force: true, maxRetries: 5 });
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
