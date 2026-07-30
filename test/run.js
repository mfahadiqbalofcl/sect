"use strict";
// Proves the compiler produces correct, valid output — not just that it runs.
const fs = require("fs");
const path = require("path");
const { compile } = require("../sect.js");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; } else { fail++; console.error("  ✗ " + m); } };

// ---- hero.sec -------------------------------------------------------------
const hero = compile(fs.readFileSync(path.join(__dirname, "../examples/hero.sec"), "utf8"));

ok(!/@\w/.test(hero.liquid.replace(/@media|@font-face/g, "")), "no unexpanded @refs remain in hero");
ok(hero.liquid.includes("section.settings.heading"), "@heading → section.settings.heading");
ok(hero.liquid.includes("block.settings.label"), "@@label → block.settings.label");
ok(hero.liquid.includes("{% for block in section.blocks %}"), "blocks sugar → section.blocks");
ok(hero.liquid.includes("block.shopify_attributes"), "shopify_attributes preserved");

// the {% schema %} must be valid JSON
const m = hero.liquid.match(/{% schema %}\n([\s\S]*?)\n{% endschema %}/);
ok(!!m, "hero has a {% schema %} block");
let schema = null;
try { schema = JSON.parse(m[1]); ok(true, "hero schema is valid JSON"); }
catch (e) { ok(false, "hero schema is valid JSON — " + e.message); }

if (schema) {
  ok(schema.name === "Hero Banner", "schema name");
  ok(schema.tag === "section" && schema.class === "hero-banner", "tag + class carried through");
  ok(schema.max_blocks === 3, "max_blocks parsed as number");
  const overlay = schema.settings.find(s => s.id === "overlay");
  ok(overlay && overlay.type === "range" && overlay.min === 0 && overlay.max === 100 && overlay.unit === "%" && overlay.default === 40,
     "range setting has numeric min/max/default + unit");
  const align = schema.settings.find(s => s.id === "align");
  ok(align && Array.isArray(align.options) && align.options.length === 3 && align.options[0].value === "left" && align.options[0].label === "Left",
     "select options expanded to {value,label}");
  ok(schema.blocks && schema.blocks[0].type === "cta" && schema.blocks[0].name === "Call to action", "block type + name");
  ok(schema.presets && schema.presets[0].blocks && schema.presets[0].blocks[0].type === "cta", "preset seeded with cta block");
}

// ---- featured-collection.sec ---------------------------------------------
const fc = compile(fs.readFileSync(path.join(__dirname, "../examples/featured-collection.sec"), "utf8"));
const m2 = fc.liquid.match(/{% schema %}\n([\s\S]*?)\n{% endschema %}/);
let s2 = null; try { s2 = JSON.parse(m2[1]); ok(true, "featured schema is valid JSON"); } catch (e) { ok(false, "featured schema JSON — " + e.message); }
ok(fc.liquid.includes("section.settings.collection.products"), "@collection.products expanded correctly");
ok(fc.liquid.includes("limit: section.settings.count"), "@count inside a for-tag expanded");
if (s2) {
  const hdr = s2.settings.find(x => x.type === "header");
  ok(hdr && hdr.content === "Layout" && hdr.id === undefined, "header sidebar input has content and no id");
  ok(!s2.blocks, "no blocks when none declared");
}

// ---- lint -----------------------------------------------------------------
const clean = compile('section "C"\nsetting h : text "H"\nmarkup ```\n<h2>{{ @h }}</h2>\n```');
ok(clean.warnings.length === 0, "a tidy section produces no lint warnings");

const typo = compile('section "T"\nsetting heading : text "H"\nmarkup ```\n<h2>{{ @headng }}</h2>\n```');
ok(typo.warnings.some(w => /@headng/.test(w) && /no section setting/.test(w)), "lint flags a @ref with no matching field");
ok(typo.warnings.some(w => /"heading"/.test(w) && /never used/.test(w)), "lint flags a declared field never used");

const fullpath = compile('section "F"\nsetting align : text "A"\nmarkup ```\n<div>{{ section.settings.align }}</div>\n```');
ok(fullpath.warnings.length === 0, "a field used via its full Liquid path is not falsely flagged");

const noattr = compile('section "B"\nblock x "X"\nsetting t : text "T"\nmarkup ```\n{% for block in blocks %}{{ @@t }}{% endfor %}\n```');
ok(noattr.warnings.some(w => /shopify_attributes/.test(w)), "lint flags a block loop missing shopify_attributes");

// ---- error handling -------------------------------------------------------
try { compile('section "X"\nsetting a : range default=1 "A"\nmarkup ```\nx\n```'); ok(false, "range without min/max should throw"); }
catch (e) { ok(e.isSect && /min= and max=/.test(e.message), "range without min/max throws a clear error"); }

try { compile('setting a : text "A"\nmarkup ```\nx\n```'); ok(false, "missing title should throw"); }
catch (e) { ok(e.isSect && /Title/.test(e.message), "missing section title throws"); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
