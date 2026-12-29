const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  c = require("../lib/core"),
  p = require("../lib/project"),
  u = require("../lib/util");
const read = (f) => p.read(path.resolve(__dirname, f));
const src = read("../examples/banner.sect");
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sect-suite-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
for (let id of fs.readdirSync(path.join(__dirname, "spec"))) {
  test("language contract " + id, () => {
    let f = path.join(__dirname, "spec", id, "after.sect");
    let res = c.analyze(p.read(f), {
      uri: id === "03" ? "src/sections/hero.sect" : f,
      header: id === "03",
      resolve: p.resolver(__dirname),
    });
    assert.equal(res.ok, true, JSON.stringify(res.diagnostics));
    let expected = read("spec/" + id + "/expected.liquid");
    assert.equal(
      res.artifact.liquid.split("{% schema %}")[0],
      expected.split("{% schema %}")[0],
    );
    assert.deepEqual(res.artifact.schema, u.schemaOf(expected));
  });
}
for (let file of [
  "hero",
  "kitchen",
  "featured-collection",
  "promo-strip",
  "minimal",
])
  test("legacy output " + file, () => {
    let old = read("examples/" + file + ".sec");
    assert.equal(c.compile(old).liquid, read("expected/" + file + ".liquid"));
  });
test("all historical inputs covered", () => {
  const old = require("./historical.json");
  assert.equal(Object.keys(old.results).length, 43);
  for (const name in old.results) {
    const r = c.analyze(read("examples/" + name + ".sec"), {
      uri: name + ".sec",
    });
    assert.equal(!!r.artifact, r.ok);
    if (
      [
        "wrongblock",
        "dup",
        "rangenodef",
        "ownschema",
        "ghostpreset",
        "unknowntype",
        "typo",
        "twomarkup",
      ].includes(name)
    )
      assert.equal(r.ok, false, name);
    if (
      [
        "pageid",
        "loopvar",
        "atmedia",
        "email",
        "stylesheet",
        "fencehtml2",
        "appblock",
      ].includes(name)
    )
      assert.equal(r.ok, true, name);
  }
});
test("source ranges UTF-16 and CRLF", () => {
  let s = src.replace("Delivery", "✨🚀 Delivery").replaceAll("\n", "\r\n"),
    { liquid, origins } = c.analyze(s).artifact;
  for (let [token, match] of [
    ["section.settings.heading", "@heading"],
    ["Free delivery", '"Free delivery"'],
  ]) {
    let a = c.originAt(origins, liquid.indexOf(token));
    assert.equal(s.slice(a.start, a.end), match);
  }
});
test("format and import preserve markup", () => {
  const out = c.compile(src).liquid;
  assert.equal(u.format(u.format(src)), u.format(src));
  assert.equal(c.compile(u.format(src)).liquid, out);
  assert.equal(c.compile(u.importLiquid(out)).liquid, out);
  assert.throws(() => u.importLiquid(out + out));
});
test("conditions, bare text, exact diagnostics and strict", () => {
  let bad = src.replaceAll("@heading", "@headng");
  let r = c.analyze(bad);
  assert.equal(r.ok, false);
  assert.equal(r.diagnostics[0].fixes[0].text, "@heading");
  assert.equal(
    c.analyze(read("examples/bare.sec"), { strict: true }).ok,
    false,
  );
  assert.equal(
    c.analyze(src.replace("default=true", 'default="true"')).ok,
    false,
  );
  assert.equal(
    c.analyze(
      src.replace("setting link : url", "setting link : url id=changed"),
    ).ok,
    false,
  );
});
test("multiline liquid, literal and property paths", () => {
  let r = c.analyze(
    'section "A"\nsetting page : page\nmarkup ```\n{% liquid\n  # @other\n  echo @page.url\n%}\n{% raw %}{{ @nope }}{% endraw %}\n```',
  );
  assert.ok(r.ok);
  assert.match(r.artifact.liquid, /echo section.settings.page.url/);
  assert.match(r.artifact.liquid, /@nope/);
});
test("preflight, unchanged mtime, manual edit conflict, symlink", (t) => {
  const root = temp(t),
    pr = p.config(root),
    f = path.join(root, "x.sect"),
    dest = path.join(root, "x.liquid");
  fs.writeFileSync(f, src);
  const build = () => p.commit(pr, p.plan(pr, { input: f }));
  build();
  let time = p.stat(dest).mtimeMs;
  build();
  assert.equal(p.stat(dest).mtimeMs, time);
  fs.writeFileSync(dest, "hand edited");
  assert.throws(build, /S403/);
  assert.equal(p.read(dest), "hand edited");
  if (process.platform !== "win32") {
    fs.unlinkSync(dest);
    fs.symlinkSync(f, dest);
    assert.throws(build, /symbolic/);
    assert.equal(p.read(f), src);
  }
});
test("partial dependency graph and cycle errors", (t) => {
  let root = temp(t),
    pr = p.config(root),
    part = path.join(root, "_heading.fields"),
    cache = new Map();
  fs.writeFileSync(path.join(root, "a.sect"), read("spec/10/after.sect"));
  fs.writeFileSync(path.join(root, "b.sect"), src);
  fs.writeFileSync(part, read("spec/10/_heading.fields"));
  let a = p.plan(pr, {}, cache);
  fs.writeFileSync(part, 'setting heading : text "Updated"');
  let b = p.plan(pr, {}, cache);
  assert.notEqual(a[0].res, b[0].res);
  assert.equal(a[1].res, b[1].res);
  fs.writeFileSync(part, 'use "./_heading.fields" as nest');
  assert.ok(
    p.plan(pr, {}, cache)[0].res.diagnostics.some((d) => d.code === "S901"),
  );
});
test("real watcher invalid save, rapid saves and atomic rename", async (t) => {
  const root = temp(t),
    file = path.join(root, "test.sect"),
    out = path.join(root, "test.liquid");
  fs.writeFileSync(file, src);
  let calls = [];
  const stop = p.watch(p.config(root), {}, (e, jobs) =>
    calls.push(e || jobs[0]?.res.ok),
  );
  t.after(stop);
  async function until(fn) {
    for (let i = 0; i < 100; i++) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 40));
    }
    throw Error("Timeout " + fn);
  }
  await until(() => p.stat(out));
  const first = p.read(out);
  fs.writeFileSync(file, src.replace("@heading", "@oops"));
  await until(() => calls.includes(false));
  assert.equal(p.read(out), first);
  for (let n = 0; n < 12; n++) {
    fs.writeFileSync(file + ".tmp", src.replace("Free delivery", "Save " + n));
    fs.renameSync(file + ".tmp", file);
  }
  await until(() => p.read(out).includes("Save 11"));
  stop();
});
test("workspace API revision guards, key validation and last good retention", async (t) => {
  const root = temp(t),
    s = require("../lib/server").serve({ root, port: 0, token: "readwrite" });
  await new Promise((r) => s.once("listening", r));
  t.after(() => s.close());
  const url = "http://127.0.0.1:" + s.address().port + "/api/files/banner.sect";
  const req = async (body) =>
    fetch(url, {
      method: body ? "PUT" : "GET",
      headers: { authorization: "Bearer readwrite", "x-sect-client": "studio" },
      body: body && JSON.stringify(body),
    });
  assert.equal((await fetch(url)).status, 401);
  const first = await (await req({ source: src, base: 0 })).json();
  assert.equal(first.ok, true);
  const responses = await Promise.all([
    req({ source: "bad", base: 1 }),
    req({ source: "bad again", base: 1 }),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  let data = await (await req()).json();
  assert.equal(data.revision, 2);
  assert.equal(data.good.revision, 1);
  assert.equal(data.good.liquid, c.compile(src).liquid);
  assert.equal(
    p.read(path.join(root, "history/banner.sect/1/banner.liquid")),
    data.good.liquid,
  );
  assert.ok(!p.stat(path.join(root, "history/banner.sect/2/banner.liquid")));
});

test("existing output: identical is accepted, different needs force", (t) => {
  const root = temp(t),
    pr = p.config(root),
    file = path.join(root, "demo.sect"),
    output = path.join(root, "demo.liquid");
  fs.writeFileSync(file, src);
  fs.writeFileSync(output, "custom");
  const plan = () => p.plan(pr, { input: file });
  assert.throws(() => p.commit(pr, plan()), { code: "S403", dest: output });
  assert.throws(() => p.commit(pr, plan(), { adopt: true }), /identical/);
  assert.equal(p.read(output), "custom");
  p.commit(pr, plan(), { force: true });
  assert.equal(p.read(output), plan()[0].content);
  // A fresh clone has the Liquid but not the .sect folder.
  fs.rmSync(path.join(root, ".sect"), { recursive: true });
  const time = p.stat(output).mtimeMs;
  p.commit(pr, plan());
  assert.equal(p.stat(output).mtimeMs, time);
  assert.equal(p.manifest(pr)["demo.liquid"].source, "demo.sect");
});
test("a renamed source keeps its untouched output", (t) => {
  const root = temp(t),
    file = path.join(root, "old.sect"),
    next = path.join(root, "new.sect"),
    output = path.join(root, "old.liquid"),
    pr = p.config(root);
  fs.writeFileSync(file, src);
  p.commit(pr, p.plan(pr, { input: file }));
  fs.writeFileSync(next, src.replace("Free delivery", "Fast delivery"));
  const plan = () => p.plan(pr, { input: next, o: output });
  assert.throws(() => p.commit(pr, plan()), /S402/);
  fs.unlinkSync(file);
  p.commit(pr, plan());
  assert.match(p.read(output), /Fast delivery/);
});
test("writer lock: a live writer blocks, a crashed one does not", (t) => {
  const root = temp(t),
    pr = p.config(root),
    file = path.join(root, "a.sect"),
    lock = path.join(root, ".sect", "writer.lock");
  fs.writeFileSync(file, src);
  fs.mkdirSync(path.dirname(lock));
  fs.writeFileSync(lock, String(process.pid));
  const build = () => p.commit(pr, p.plan(pr, { input: file }));
  assert.throws(build, /busy/);
  const dead = require("node:child_process").spawnSync(process.execPath, [
    "-e",
    "",
  ]).pid;
  fs.writeFileSync(lock, String(dead));
  build();
  assert.ok(!p.stat(lock));
});
test(
  "projects under a linked folder build, links inside the project do not",
  { skip: process.platform === "win32" },
  (t) => {
    const base = fs.realpathSync(temp(t)),
      real = path.join(base, "real"),
      link = path.join(base, "link"),
      outside = path.join(base, "outside");
    fs.mkdirSync(real);
    fs.mkdirSync(outside);
    fs.symlinkSync(real, link);
    fs.writeFileSync(path.join(real, "a.sect"), src);
    const linked = p.config(link);
    p.commit(linked, p.plan(linked, {}));
    const pr = p.config(real),
      [job] = p.plan(pr, { input: path.join(link, "a.sect") });
    assert.equal(job.file, path.join(real, "a.sect"));
    p.commit(pr, [job]);
    fs.symlinkSync(outside, path.join(real, "sections"));
    assert.throws(
      () => p.plan(pr, { outDir: path.join(real, "sections") }),
      /symbolic link/,
    );
  },
);
test("legacy title changes retain the first owned output", (t) => {
  const root = temp(t),
    pr = p.config(root),
    file = path.join(root, "old.sec");
  fs.writeFileSync(file, src);
  p.commit(pr, p.plan(pr, { input: file }));
  fs.writeFileSync(file, src.replace("Delivery bar", "New label"));
  const next = p.plan(pr, { input: file });
  assert.equal(path.basename(next[0].dest), "delivery-bar.liquid");
});
const section = (fields, body, title = "A") =>
  `section "${title}"\n${fields}\nmarkup \`\`\`\n${body}\n\`\`\`\n`;
const codes = (text) => c.analyze(text).diagnostics.map((d) => d.code);
test("valid Liquid from real themes is accepted", () => {
  const n = "setting n : range min=1 max=5 default=3";
  assert.deepEqual(
    codes(section(n, "{% for i in (1..@n) %}{{ i }}{% endfor %}")),
    [],
  );
  assert.deepEqual(
    codes(
      section(
        "",
        "{% liquid\n  comment\n    don't touch @this\n  endcomment\n  assign a = 1\n%}",
      ),
    ),
    [],
  );
  assert.deepEqual(
    codes(
      section(
        'setting a : richtext default="t:sections.a.default"\nsetting v : video_url accept=[youtube] default="https://www.youtube.com/watch?v=_9VUPq3SxOc"\nsetting s : select options=[{"value":"","label":"Left"},{"value":"right","label":"Right"}]',
        "{{ @a }}{{ @v.id }}{{ @s }}",
      ),
    ),
    [],
  );
  assert.deepEqual(codes(section(n, "{% render 'x', section: section %}")), []);
  assert.deepEqual(codes(section(n, "{% for %}{{ @n }}{% endfor %}")), [
    "S112",
  ]);
  assert.deepEqual(
    codes(
      section(
        'setting v : video_url accept=[vimeo] default="nope"',
        "{{ @v }}",
      ),
    ),
    ["S302"],
  );
});
test("hyphenated ids, theme blocks and nested presets", () => {
  const text = section(
    [
      'setting padding-top : range min=0 max=9 default=3 "Top"',
      "block @theme",
      "block _divider @theme",
      'preset {"name":"Two","blocks":{"a":{"type":"group","blocks":{"b":{"type":"text"}},"block_order":["b"]},"c":{"type":"_x","static":true}},"block_order":["a"]}',
    ].join("\n"),
    "<i style=\"top: {{ @padding-top }}px\">{% content_for 'blocks' %}</i>",
  );
  const r = c.analyze(text);
  assert.deepEqual(r.diagnostics, []);
  assert.match(r.artifact.liquid, /\{\{ section\.settings\.padding-top \}\}/);
  assert.deepEqual(r.artifact.schema.blocks, [
    { type: "@theme" },
    { type: "_divider" },
  ]);
  assert.equal(
    c.compile(u.importLiquid(r.artifact.liquid)).liquid,
    r.artifact.liquid,
  );
  assert.ok(
    !c.analyze(text.replace('"block_order":["a"]', '"block_order":["z"]')).ok,
  );
  assert.ok(!c.analyze(text.replace('"type":"text"', '"kind":"text"')).ok);
});
test("every package carries the same version", () => {
  for (const f of ["../package.json", "../vscode/package.json"])
    assert.equal(require(f).version, c.version);
});
test("every diagnostic code has an explanation", () => {
  const source = read("../lib/core.js");
  for (const [, code] of source.matchAll(/"(S\d{3})"/g))
    assert.ok(c.messages[code], code);
});
test("every Sect example in the docs compiles", () => {
  const docs = ["README.md", "vscode/README.md", "docs/language.md"];
  let count = 0;
  for (const file of docs)
    for (const [, body] of read("../" + file)
      .replaceAll("\r\n", "\n")
      .matchAll(/^````sect\n([\s\S]*?)^````$/gm)) {
      count++;
      assert.deepEqual(c.analyze(body).diagnostics, [], file);
    }
  assert.ok(count >= 3);
});
test("hostile input fails quickly", () => {
  const wrap = (body) => 'section "X"\nmarkup ```\n' + body + "\n```\n";
  const size = 240000;
  const fill = (s) => s.repeat(size / s.length);
  const start = performance.now();
  for (const body of ["{% " + fill("liquid ") + "%}", fill("{% if a %}")])
    assert.ok(!c.analyze(wrap(body)).ok);
  c.analyze(wrap("{{ " + fill("a.settings[") + " }}"));
  assert.throws(() => u.importLiquid(fill("{% schema %}")));
  assert.throws(() => u.importLiquid("{%" + fill(" ") + "x"));
  assert.ok(performance.now() - start < 8000);
  const nested = "{% if a %}".repeat(90) + "{% endif %}".repeat(90);
  assert.deepEqual(c.analyze(wrap(nested)).diagnostics, []);
});
test("files planted in .sect cannot redirect writes", async () => {
  const base = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "sect-planted-")),
    ),
    root = path.join(base, "project"),
    outside = path.join(base, "outside");
  fs.mkdirSync(path.join(root, ".sect"), { recursive: true });
  fs.mkdirSync(outside);
  fs.writeFileSync(
    path.join(root, "a.sect"),
    'section "A"\nmarkup ```\nA\n```\n',
  );
  const link = (at) => fs.symlinkSync(outside, path.join(root, at), "junction");
  link(".sect/maps");
  const project = p.config(root);
  assert.throws(
    () => p.commit(project, p.plan(project, {})),
    /Refusing symbolic link/,
  );
  const data = path.join(root, ".sect/studio");
  fs.mkdirSync(data);
  link(".sect/studio/history");
  const planted = { revision: "../../../outside/pwn", source: "" };
  fs.writeFileSync(path.join(data, "bad.sect.json"), JSON.stringify(planted));
  const s = require("../lib/server").serve({ root: data, port: 0, token: "" });
  await new Promise((ok) => s.once("listening", ok));
  const put = (name, base) =>
    fetch(`http://127.0.0.1:${s.address().port}/api/files/${name}`, {
      method: "PUT",
      headers: { "X-Sect-Client": "studio" },
      body: JSON.stringify({ source: 'section "A"', base }),
    });
  assert.equal((await put("bad.sect", planted.revision)).status, 400);
  assert.equal((await put("new.sect", 0)).status, 400);
  s.close();
  assert.deepEqual(fs.readdirSync(outside), []);
  fs.rmSync(base, { recursive: true, force: true, maxRetries: 5 });
});
