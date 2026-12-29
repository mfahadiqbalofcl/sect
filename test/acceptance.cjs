"use strict";
// Black-box smoke tests. Run only with a trusted local Node CLI entry.
// Every command runs in its own temporary project, without a Shopify connection.
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawnSync } = require("node:child_process");
const assert = require("node:assert/strict");
if (!process.argv[2]) throw Error("Usage: node acceptance.cjs path/to/sect.js");
const cli = fs.realpathSync(process.argv[2]);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sect-next-"));
const section = (fields, body, title = "Promo") =>
  'section "' + title + '"\n' + fields + "\nmarkup ```\n" + body + "\n```\n";
const good = section(
  "setting heading : text",
  "<p>{{ @heading | escape }}</p>",
);
let total = 0,
  failed = 0;
function test(name, fn) {
  const root = path.join(temp, String(++total));
  fs.mkdirSync(root);
  const p = (f) => path.join(root, f);
  const write = (f, txt) => {
    fs.mkdirSync(path.dirname(p(f)), { recursive: true });
    fs.writeFileSync(p(f), txt);
  };
  const read = (f) => fs.readFileSync(p(f), "utf8");
  const exists = (f) => fs.existsSync(p(f));
  function run(...args) {
    const r = spawnSync(process.execPath, [cli, ...args], {
      cwd: root,
      encoding: "utf8",
      timeout: 15000,
      env: { ...process.env, NO_COLOR: "1", CI: "1" },
    });
    if (r.error) throw r.error;
    assert.equal(r.signal, null);
    return r;
  }
  function compile(txt) {
    write("promo.sect", txt);
    const r = run("build", "promo.sect", "--stdout");
    assert.equal(r.status, 0, r.stderr);
    const match = r.stdout.match(
      /\{%\s*schema\s*%\}([\s\S]*?)\{%\s*endschema\s*%\}/,
    );
    assert.ok(match, "Missing schema");
    assert.equal((r.stdout.match(/\{%\s*schema\s*%\}/g) || []).length, 1);
    return { liquid: r.stdout, schema: JSON.parse(match[1]) };
  }
  try {
    fn({ write, read, exists, run, compile });
    console.log("PASS", name);
  } catch (e) {
    failed++;
    console.error("FAIL", name, "—", e.message.slice(0, 280));
  }
}
try {
  test("ordinary field and exactly one schema", ({ compile }) => {
    const { liquid, schema } = compile(good);
    assert.ok(liquid.includes("{{ section.settings.heading | escape }}"));
    assert.equal(schema.settings[0].id, "heading");
  });
  test("literal at-signs survive even if the name is declared", ({
    compile,
  }) => {
    const literal =
      '<style>@media (min-width: 600px) { p {color: red} }</style>\n<a href="mailto:hi@example.org" @click="go">x</a>\n{"@context":"https://schema.org"}';
    const { liquid } = compile(
      section("setting media : text", literal + "\n{{ @media }}"),
    );
    assert.ok(liquid.includes(literal));
    assert.ok(liquid.includes("{{ section.settings.media }}"));
  });
  test("quotes, raw and comments are opaque", ({ compile }) => {
    const keep =
      "{% raw %}{{ @heading }}{% endraw %}\n{% comment %}@heading{% endcomment %}\n{{ '@heading' }}";
    assert.ok(
      compile(
        section("setting heading : text", keep + "\n{{ @heading }}"),
      ).liquid.includes(keep),
    );
  });
  test("video providers retain string array semantics", ({ compile }) => {
    const { schema } = compile(
      section(
        "setting film : video_url accept=[youtube,vimeo]",
        "{{ @film.id }}",
      ),
    );
    assert.deepEqual(schema.settings[0].accept, ["youtube", "vimeo"]);
  });
  test("conditional field survives compilation", ({ compile }) => {
    const { schema } = compile(
      section(
        'setting show : checkbox default=true\nsetting msg : text visible_if="{{ @show }}"',
        "{% if @show %}{{ @msg }}{% endif %}",
      ),
    );
    assert.equal(schema.settings[1].visible_if, "{{ section.settings.show }}");
  });
  test("directory discovery, both extensions and stable filename", ({
    write,
    run,
    exists,
  }) => {
    write("src/alpha.sect", good);
    write("src/beta.sec", good.replace("Promo", "Beta"));
    assert.equal(run("build", "src", "--out-dir", "out").status, 0);
    assert.ok(exists("out/alpha.liquid") && exists("out/beta.liquid"));
    write("src/alpha.sect", good.replace("Promo", "New title"));
    assert.equal(run("build", "src", "--out-dir", "out").status, 0);
    assert.ok(!exists("out/new-title.liquid"));
  });
  test("help is side-effect free", ({ run, exists }) => {
    assert.equal(run("init", "--help").status, 0);
    assert.ok(!exists("help.sec") && !exists("help.sect"));
  });
  test("cannot write over input", ({ write, read, run }) => {
    write("a.sect", good);
    const r = run("build", "a.sect", "-o", "a.sect");
    assert.equal(read("a.sect"), good);
    assert.notEqual(r.status, 0);
  });
  test("detect collisions before any writes", ({ write, run, exists }) => {
    write("src/item.sec", good.replace("Promo", "Item"));
    write("src/item.sect", good);
    assert.notEqual(run("build", "src", "--out-dir", "out").status, 0);
    assert.ok(!exists("out/item.liquid"));
  });
  test("failed save holds last good output", ({ write, read, run }) => {
    write("promo.sect", good);
    const build = () => run("build", "promo.sect", "--out-dir", "out");
    assert.equal(build().status, 0);
    const before = read("out/promo.liquid");
    write("promo.sect", good.replace("@heading", "@headng"));
    const r = build();
    assert.equal(read("out/promo.liquid"), before);
    assert.notEqual(r.status, 0);
    write("promo.sect", good.replace("<p>", '<p class="new">'));
    assert.equal(build().status, 0);
    assert.ok(read("out/promo.liquid").includes('class="new"'));
  });
  test("unowned output is protected", ({ write, run, read }) => {
    write("promo.sect", good);
    write("out/promo.liquid", "handwritten");
    const r = run("build", "promo.sect", "--out-dir", "out");
    assert.equal(read("out/promo.liquid"), "handwritten");
    assert.notEqual(r.status, 0);
  });
  test("strict check emits machine-readable diagnostics with no build", ({
    write,
    run,
    exists,
  }) => {
    write("promo.sect", good.replace("@heading", "@missing"));
    const r = run("check", "promo.sect", "--strict", "--format", "json");
    assert.equal(r.status, 1);
    const payload = JSON.parse(r.stdout);
    const rows = Array.isArray(payload) ? payload : payload.diagnostics;
    assert.ok(
      rows.some((x) => x.code && x.severity === "error" && (x.span || x.range)),
    );
    assert.ok(!exists("promo.liquid") && !exists("sections/promo.liquid"));
  });
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(total - failed + "/" + total + " passed");
process.exitCode = failed ? 1 : 0;
