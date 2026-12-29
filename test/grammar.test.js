// Tokenises Sect source with the engine VS Code uses.
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  oniguruma = require("vscode-oniguruma"),
  textmate = require("vscode-textmate");
const ours = {
  "source.sect": "sect.tmLanguage.json",
  "text.html.sect-preview": "preview.tmLanguage.json",
};
// Stand-ins for VS Code's own grammars. SECT_HTML_GRAMMAR swaps in the real one.
const embedded = (scopeName) => ({
  scopeName,
  patterns: [
    { begin: '"', end: '"', name: "string.quoted.double.embedded" },
    { match: "</?[a-z]+", name: "entity.name.tag.embedded" },
  ],
});
async function tokens(source, scope = "source.sect") {
  const wasm = fs.readFileSync(
    require.resolve("vscode-oniguruma/release/onig.wasm"),
  );
  await oniguruma.loadWASM(
    wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.length),
  );
  const registry = new textmate.Registry({
    onigLib: Promise.resolve({
      createOnigScanner: (p) => new oniguruma.OnigScanner(p),
      createOnigString: (s) => new oniguruma.OnigString(s),
    }),
    loadGrammar: async (scope) => {
      const file = ours[scope]
        ? path.join(__dirname, "../vscode/syntaxes", ours[scope])
        : scope === "text.html.basic" && process.env.SECT_HTML_GRAMMAR;
      return file
        ? textmate.parseRawGrammar(fs.readFileSync(file, "utf8"), file)
        : embedded(scope);
    },
  });
  const grammar = await registry.loadGrammar(scope);
  let state = textmate.INITIAL;
  return source.split("\n").map((line) => {
    const r = grammar.tokenizeLine(line, state);
    state = r.ruleStack;
    return r.tokens.map((t) => ({
      text: line.slice(t.startIndex, t.endIndex),
      scopes: t.scopes.join(" "),
    }));
  });
}
test("grammar scopes declarations, Liquid and embedded languages", async () => {
  const lines = await tokens(
    [
      'section "Hero"',
      'setting padding-top : range min=0 max=9 default=3 "Top"',
      "block _divider @theme",
      "markup ````liquid",
      '<p class="{{ @padding-top | escape }}">',
      "```",
      "{% if @padding-top %}{% endif %}",
      "````",
      "stylesheet ```css",
      ".a {}",
      "```",
      'setting last : text "Last"',
    ].join("\n"),
  );
  const has = (line, text, scope) =>
    assert.ok(
      lines[line].some(
        (t) => t.text.includes(text) && t.scopes.includes(scope),
      ),
      `${text} should be ${scope}: ${JSON.stringify(lines[line])}`,
    );
  has(0, "section", "keyword.control.section");
  has(1, "padding-top", "variable.other.field");
  has(1, "range", "support.type.setting");
  has(1, "min", "entity.other.attribute-name");
  has(2, "@theme", "keyword.control");
  has(4, "@padding-top", "variable.parameter.ref");
  has(4, "escape", "support.function.filter");
  has(5, "```", "meta.embedded.block.html");
  has(6, "if", "keyword.control.liquid");
  has(9, ".a", "meta.embedded.block.css");
  has(11, "last", "variable.other.field");
});
test("the Liquid preview colors Liquid, CSS and the schema", async () => {
  const lines = await tokens(
    [
      '<a href="{{ section.settings.link | escape }}">',
      "{% if section.settings.show %}",
      "{% stylesheet %}",
      ".a {}",
      "{% endstylesheet %}",
      "{% schema %}",
      '{ "name": "A" }',
      "{% endschema %}",
      "{% endif %}",
    ].join("\n"),
    "text.html.sect-preview",
  );
  for (const [line, text, scope] of [
    [0, "escape", "support.function.filter"],
    [1, "if", "keyword.control.liquid"],
    [2, "stylesheet", "keyword.control.liquid"],
    [3, ".a", "meta.embedded.block.css"],
    [6, "name", "meta.embedded.block.json"],
    [8, "endif", "keyword.control.liquid"],
  ])
    assert.ok(
      lines[line].some(
        (t) => t.text.includes(text) && t.scopes.includes(scope),
      ),
      `${text} should be ${scope}: ${JSON.stringify(lines[line])}`,
    );
});
