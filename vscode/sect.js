#!/usr/bin/env node
"use strict";
/*
 * Sect — write a Shopify section once, get the Liquid and the {% schema %} in sync.
 *
 * A custom section makes you say everything twice: declare a setting in the
 * schema JSON, then wire section.settings.x into the markup by hand, and keep the
 * ids, types and defaults matched from memory. Sect lets you declare each field
 * once; it generates the schema and expands short @refs in your markup to real
 * Liquid paths. It is a thin transpiler over Liquid — the output is ordinary
 * theme code, so the whole Shopify toolchain still applies.
 *
 * Zero dependencies. Node 18+.
 *   sect build <file|dir> [-o out.liquid] [--out-dir sections] [--stdout]
 *   sect watch <file|dir> [--out-dir sections]
 *   sect init [name]
 */
const fs = require("fs");
const path = require("path");

/* ------------------------------------------------------------------ parse -- */

// Shopify's own setting input types. We pass the type straight through to the
// schema, so there is no mapping table to rot as Shopify adds new inputs.
const TYPES = new Set([
  "text", "textarea", "richtext", "inline_richtext", "html", "liquid", "number",
  "range", "checkbox", "radio", "select", "color", "color_background",
  "color_scheme", "color_scheme_group", "font_picker", "image_picker", "video",
  "video_url", "url", "collection", "collection_list", "product", "product_list",
  "blog", "page", "link_list", "article", "text_alignment", "header", "paragraph",
]);
const NEEDS_OPTIONS = new Set(["select", "radio"]);
const NEEDS_RANGE = new Set(["range"]);
const NO_ID = new Set(["header", "paragraph"]); // schema "sidebar" inputs
// CSS at-rules that can appear in markup and are not field references.
const AT_RULES = new Set(["media", "supports", "keyframes", "font-face", "import", "charset", "page", "layer", "container", "scope"]);

class SectError extends Error {
  constructor(msg, line) { super(line ? `line ${line}: ${msg}` : msg); this.isSect = true; }
}

// Split a settings line's attribute area into tokens, keeping "quoted strings"
// and [bracketed,lists] intact instead of splitting them on spaces.
function tokenize(str) {
  const out = [];
  let i = 0, cur = "";
  const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ""; };
  while (i < str.length) {
    const c = str[i];
    if (c === '"') { cur += c; i++; while (i < str.length && str[i] !== '"') cur += str[i++]; cur += str[i] || ""; i++; continue; }
    if (c === "[") { cur += c; i++; while (i < str.length && str[i] !== "]") cur += str[i++]; cur += str[i] || ""; i++; continue; }
    if (c === " " || c === "\t") { push(); i++; continue; }
    cur += c; i++;
  }
  push();
  return out;
}

function parseValue(raw) {
  if (raw.startsWith('"') && raw.endsWith('"')) return raw.slice(1, -1);
  if (raw.startsWith("[") && raw.endsWith("]")) {
    return raw.slice(1, -1).split(",").map(s => s.trim()).filter(Boolean).map(item => {
      const [value, label] = item.split(":");
      return { value: value.trim(), label: (label || titleize(value)).trim() };
    });
  }
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  return raw;
}

function titleize(s) {
  return String(s).replace(/[_-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase()).trim();
}

// One `setting id : type attr=val ... "Label"` line -> a schema setting object.
function parseSetting(line, lineNo) {
  let rest = line.replace(/^setting\s+/, "");

  // sidebar-only inputs: `header "Text"` / `paragraph "Text"`
  const bare = rest.match(/^(header|paragraph)\s+"(.*)"\s*$/);
  if (bare) return { type: bare[1], content: bare[2] };

  const m = rest.match(/^([a-zA-Z_][\w]*)\s*:\s*(.+)$/);
  if (!m) throw new SectError(`can't read setting (expected "id : type ..."): ${line}`, lineNo);
  const id = m[1];
  const toks = tokenize(m[2]);
  const type = toks.shift();
  if (!TYPES.has(type)) console.warn(`  ! line ${lineNo}: unknown setting type "${type}" (passed through anyway)`);

  const s = { type, id, label: titleize(id) };
  for (const tok of toks) {
    if (tok.startsWith('"') && tok.endsWith('"')) { s.label = tok.slice(1, -1); continue; } // trailing label
    const eq = tok.indexOf("=");
    if (eq === -1) throw new SectError(`don't understand "${tok}" in setting "${id}"`, lineNo);
    const key = tok.slice(0, eq);
    const val = parseValue(tok.slice(eq + 1));
    if (key === "options") s.options = val;
    else if (key === "label" || key === "info" || key === "placeholder" || key === "unit") s[key] = val;
    else if (key === "default" || key === "min" || key === "max" || key === "step") s[key] = val;
    else s[key] = val;
  }
  if (NEEDS_OPTIONS.has(type) && !s.options) throw new SectError(`"${id}" is a ${type} but has no options=[...]`, lineNo);
  if (NEEDS_RANGE.has(type) && (s.min === undefined || s.max === undefined))
    throw new SectError(`range "${id}" needs min= and max=`, lineNo);
  return s;
}

function parse(src) {
  const lines = src.split(/\r?\n/);
  const doc = { title: null, directives: {}, settings: [], blocks: [], markup: null };
  let bucket = doc.settings;      // where `setting` lines currently go
  let i = 0;

  for (; i < lines.length; i++) {
    const line = lines[i].trim();
    const lineNo = i + 1;
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;

    if (line.startsWith("section ")) {
      const m = line.match(/^section\s+"(.*)"\s*$/);
      if (!m) throw new SectError(`section header must be:  section "Title"`, lineNo);
      doc.title = m[1];
      continue;
    }

    if (line.startsWith("markup")) {
      // capture a ``` ... ``` fenced block verbatim. The opening fence may sit
      // on the `markup` line itself (markup ```) or on the following line.
      const after = line.slice("markup".length).trim();
      let start;
      if (after === "```") {
        start = i + 1;
      } else {
        let j = i + 1;
        while (j < lines.length && lines[j].trim() !== "```") j++;
        if (lines[j] === undefined) throw new SectError(`markup fence \`\`\` never opened`, lineNo);
        start = j + 1;
      }
      let k = start;
      while (k < lines.length && lines[k].trim() !== "```") k++;
      if (lines[k] === undefined) throw new SectError(`markup fence \`\`\` never closed`, start);
      doc.markup = lines.slice(start, k).join("\n");
      i = k;
      continue;
    }

    if (line.startsWith("block ")) {
      const m = line.match(/^block\s+([a-zA-Z_][\w-]*)\s*(?:"(.*)")?\s*$/);
      if (!m) throw new SectError(`block header must be:  block <type> ["Name"]`, lineNo);
      const blk = { type: m[1], name: m[2] || titleize(m[1]), settings: [] };
      doc.blocks.push(blk);
      bucket = blk.settings;
      continue;
    }

    if (line.startsWith("setting ") || /^(header|paragraph)\s+"/.test(line)) {
      bucket.push(parseSetting(line, lineNo));
      continue;
    }

    // directive:  key: value   (tag, class, max_blocks, limit, preset)
    const d = line.match(/^([a-zA-Z_]+)\s*:\s*(.+)$/);
    if (d) { doc.directives[d[1]] = d[2].trim(); continue; }

    throw new SectError(`don't understand: ${line}`, lineNo);
  }

  if (!doc.title) throw new SectError(`missing  section "Title"`);
  if (!doc.markup) throw new SectError(`missing a markup \`\`\` ... \`\`\` block`);
  return doc;
}

/* -------------------------------------------------------------- generate -- */

function schemaSetting(s) {
  // header / paragraph are sidebar text: they carry `content`, never an id.
  // Accept them written either as `header "Text"` or `setting x : header "Text"`.
  if (NO_ID.has(s.type)) return { type: s.type, content: s.content || s.label };
  const out = { type: s.type, id: s.id, label: s.label };
  for (const k of ["min", "max", "step", "unit", "info", "placeholder"]) if (s[k] !== undefined) out[k] = s[k];
  if (s.options) out.options = s.options;
  if (s.default !== undefined) out.default = s.default;
  return out;
}

function buildSchema(doc) {
  const schema = { name: doc.title };
  if (doc.directives.tag) schema.tag = doc.directives.tag;
  if (doc.directives.class) schema.class = doc.directives.class;
  schema.settings = doc.settings.map(schemaSetting);
  if (doc.blocks.length) {
    schema.blocks = doc.blocks.map(b => ({ type: b.type, name: b.name, settings: b.settings.map(schemaSetting) }));
    const max = doc.directives.max_blocks || doc.directives.limit;
    if (max) schema.max_blocks = Number(max);
  }
  const preset = { name: doc.title };
  if (doc.directives.preset) {
    preset.blocks = doc.directives.preset.split(/[\s,]+/).filter(Boolean).map(type => ({ type }));
  }
  schema.presets = [preset];
  return schema;
}

// Expand the short refs authored in markup into real Liquid paths.
function expandMarkup(markup) {
  return markup
    .replace(/\{%\s*for\s+block\s+in\s+blocks\s*%\}/g, "{% for block in section.blocks %}")
    .replace(/@@([a-zA-Z_]\w*)/g, "block.settings.$1")
    .replace(/@([a-zA-Z_]\w*)/g, "section.settings.$1");
}

// Cross-check markup refs against declared fields. This is what makes the sync
// guarantee bite in both directions: a ref with no field, or a field never used.
function lint(doc) {
  const w = [];
  const sectionIds = new Set(doc.settings.filter(s => s.id && !NO_ID.has(s.type)).map(s => s.id));
  const blockIds = new Set();
  doc.blocks.forEach(b => b.settings.forEach(s => { if (s.id && !NO_ID.has(s.type)) blockIds.add(s.id); }));

  // A field counts as used whether written as the @shorthand or the full Liquid
  // path — people legitimately mix both, and flagging the long form is wrong.
  const src = doc.markup;
  const usedBlock = new Set();
  [...src.matchAll(/@@([a-zA-Z_]\w*)/g)].forEach(m => usedBlock.add(m[1]));
  [...src.matchAll(/block\.settings\.([a-zA-Z_]\w*)/g)].forEach(m => usedBlock.add(m[1]));
  const usedSection = new Set();
  [...src.matchAll(/(?<!@)@([a-zA-Z_][\w-]*)/g)].forEach(m => { if (!AT_RULES.has(m[1])) usedSection.add(m[1]); });
  [...src.matchAll(/section\.settings\.([a-zA-Z_]\w*)/g)].forEach(m => usedSection.add(m[1]));

  usedSection.forEach(id => { if (!sectionIds.has(id)) w.push(`markup uses @${id} but no section setting "${id}" is declared`); });
  usedBlock.forEach(id => { if (!blockIds.has(id)) w.push(`markup uses @@${id} but no block setting "${id}" is declared`); });
  sectionIds.forEach(id => { if (!usedSection.has(id)) w.push(`setting "${id}" is declared but never used in markup`); });
  blockIds.forEach(id => { if (!usedBlock.has(id)) w.push(`block setting "${id}" is declared but never used in markup`); });
  if (/for\s+block\s+in\s+section\.blocks/.test(expandMarkup(doc.markup)) && !/shopify_attributes/.test(doc.markup))
    w.push(`block loop has no {{ block.shopify_attributes }} — the theme editor needs it to select blocks`);
  return w;
}

function compile(src) {
  const doc = parse(src);
  const warnings = lint(doc);
  const markup = expandMarkup(doc.markup);
  const schema = buildSchema(doc);
  const liquid =
    markup.replace(/\s+$/, "") +
    "\n\n{% schema %}\n" + JSON.stringify(schema, null, 2) + "\n{% endschema %}\n";
  return { liquid, schema, warnings, doc };
}

/* -------------------------------------------------------------------- cli -- */

const C = { dim: s => `\x1b[2m${s}\x1b[0m`, red: s => `\x1b[31m${s}\x1b[0m`, green: s => `\x1b[32m${s}\x1b[0m`, yellow: s => `\x1b[33m${s}\x1b[0m` };
function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }
function secFiles(dir) { return fs.readdirSync(dir).filter(f => f.endsWith(".sec")).map(f => path.join(dir, f)); }

function outPathFor(input, doc, outDir) {
  const name = (slug(doc.title) || path.basename(input, path.extname(input))) + ".liquid";
  return path.join(outDir || path.dirname(input), name);
}

// Compile one file. Returns { ok, outFile }.
function buildFile(input, { outArg, outDir, toStdout } = {}) {
  let src;
  try { src = fs.readFileSync(input, "utf8"); }
  catch { console.error(C.red(`✗ can't read ${input}`)); return { ok: false }; }

  let res;
  try { res = compile(src); }
  catch (e) { console.error(C.red(`✗ ${input}: ${e.isSect ? e.message : e.stack}`)); return { ok: false }; }

  res.warnings.forEach(msg => console.warn(C.yellow(`  ! ${msg}`)));

  if (toStdout) { process.stdout.write(res.liquid); return { ok: true }; }
  const outFile = outArg || outPathFor(input, res.doc, outDir);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, res.liquid);
  const nb = res.schema.blocks ? res.schema.blocks.length : 0;
  console.log(`${C.green("✓")} ${input} ${C.dim("→")} ${outFile}  ${C.dim(`(${res.schema.settings.length} settings, ${nb} block types)`)}`);
  return { ok: true, outFile };
}

function buildTarget(target, opts) {
  if (isDir(target)) {
    const files = secFiles(target);
    if (!files.length) { console.error(C.red(`no .sec files in ${target}`)); return 2; }
    let bad = 0;
    for (const f of files) if (!buildFile(f, opts).ok) bad++;
    console.log(C.dim(`${files.length - bad}/${files.length} built`));
    return bad ? 1 : 0;
  }
  return buildFile(target, opts).ok ? 0 : 1;
}

function watchTarget(target, opts) {
  console.log(C.dim(`watching ${target} — Ctrl-C to stop`));
  buildTarget(target, opts);
  const dir = isDir(target) ? target : path.dirname(target);
  const only = isDir(target) ? null : path.basename(target);
  let timer = null, pending = new Set();
  fs.watch(dir, (_event, filename) => {
    if (!filename || !filename.endsWith(".sec")) return;
    if (only && filename !== only) return;
    pending.add(path.join(dir, filename));
    clearTimeout(timer);
    timer = setTimeout(() => {
      const now = new Date().toTimeString().slice(0, 8);
      for (const f of pending) { if (fs.existsSync(f)) { process.stdout.write(C.dim(`[${now}] `)); buildFile(f, opts); } }
      pending.clear();
    }, 120);
  });
}

const TEMPLATE = `# A starter section. Compile it with:  sect build $NAME.sec -o sections/$NAME.liquid
# Docs: https://github.com/mfahadiqbalofcl/sect

section "$TITLE"
class: $NAME

setting heading : text default="Section heading" "Heading"
setting body    : richtext                        "Body text"

markup \`\`\`
<div class="$NAME">
  <h2>{{ @heading }}</h2>
  <div class="$NAME__body">{{ @body }}</div>
</div>
\`\`\`
`;

function initFile(name) {
  const base = slug(name || "section") || "section";
  const file = base + ".sec";
  if (fs.existsSync(file)) { console.error(C.red(`${file} already exists`)); return 1; }
  fs.writeFileSync(file, TEMPLATE.replace(/\$NAME/g, base).replace(/\$TITLE/g, titleize(base)));
  console.log(`${C.green("✓")} wrote ${file}  ${C.dim("— edit it, then:")} sect build ${file}`);
  return 0;
}

const HELP = `Sect — Shopify sections without the schema boilerplate

  sect build <file|dir> [-o out.liquid] [--out-dir <dir>] [--stdout]
  sect watch <file|dir> [--out-dir <dir>]
  sect init  [name]

build   compile a .sec (or every .sec in a folder) to section Liquid
watch   rebuild on every save; point --out-dir at your theme's sections/
init    drop a starter .sec in the current folder

Examples
  sect init hero
  sect build hero.sec -o sections/hero.liquid
  sect watch src/sections --out-dir sections`;

function main(argv) {
  const args = argv.slice(2);
  const cmd = args[0];
  if (!cmd || cmd === "--help" || cmd === "-h") { console.log(HELP); return 0; }

  const flag = name => { const i = args.indexOf(name); return i !== -1 ? args[i + 1] : null; };
  const opts = { outArg: flag("-o"), outDir: flag("--out-dir"), toStdout: args.includes("--stdout") };

  if (cmd === "init") return initFile(args[1]);
  if (cmd === "build") {
    if (!args[1]) { console.error("build needs a .sec file or folder"); return 2; }
    return buildTarget(args[1], opts);
  }
  if (cmd === "watch") {
    if (!args[1]) { console.error("watch needs a .sec file or folder"); return 2; }
    watchTarget(args[1], opts);
    return 0; // stays running
  }
  console.error(`unknown command "${cmd}" — try: sect --help`);
  return 2;
}

if (require.main === module) { const code = main(process.argv); if (code !== undefined) process.exitCode = code; }
module.exports = { compile, parse, lint };
