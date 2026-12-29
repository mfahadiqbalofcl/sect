const { analyze } = require("./core");
function format(src) {
  let fence = "",
    indent = "",
    rows = src.split("\n").map((l) => {
      if (fence) {
        if (l.trim() === fence) fence = "";
        return l;
      }
      let s = l.trim();
      fence = s.match(
        /^(?:(?:markup|stylesheet|javascript)\s+)?(`{3,})\w*$/,
      )?.[1];
      if (/^(?:endblock|block|markup|stylesheet|javascript)\b/.test(s))
        indent = "";
      let line =
        (s ? indent : "") +
        s.replace(/^setting\s+(\w+)\s*:\s*/, "setting $1 : ");
      if (/^block\s+\w/.test(s)) indent = "  ";
      return line;
    });
  return rows.join("\n").trimEnd() + "\n";
}
function canonical(x) {
  return JSON.stringify(x, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}
function schemaOf(text) {
  if ([...text.matchAll(/{%-?\s{0,99}schema\s{0,99}-?%}/g)].length !== 1)
    throw Error("Expected one schema");
  let m = [
    ...text.matchAll(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/g),
  ];
  if (m.length !== 1) throw Error("Expected one schema");
  return JSON.parse(m[0][1]);
}
// App blocks and blocks from the theme's blocks/ folder carry only a type.
const isReference = (b) => Object.keys(b).join() === "type";
// Sect always writes a settings list. An absent list and an empty one mean the
// same thing to Shopify, so treat them as equal when checking a conversion.
function withSettings({ presets, ...schema }) {
  return {
    ...schema,
    ...(presets?.length && { presets }),
    settings: schema.settings || [],
    ...(schema.blocks && {
      blocks: schema.blocks.map((b) =>
        isReference(b) ? b : { ...b, settings: b.settings || [] },
      ),
    }),
  };
}
function importLiquid(text) {
  const s = schemaOf(text),
    q = JSON.stringify;
  const raw = text
    .split(/{%-?\s*schema\s*-?%}/)[1]
    .split(/{%-?\s*endschema\s*-?%}/)[0];
  const levels = [];
  for (let m of raw.matchAll(/"(?:[^"\\]|\\.)*"|[{}]/g)) {
    if (m[0] === "{") levels.push(new Set());
    else if (m[0] === "}") levels.pop();
    else if (
      raw
        .slice(m.index + m[0].length)
        .trimStart()
        .startsWith(":")
    ) {
      let k = JSON.parse(m[0]);
      if (levels.at(-1).has(k)) throw Error("Duplicate schema key " + k);
      levels.at(-1).add(k);
    }
  }
  if (!text.match(/{%-?\s*endschema\s*-?%}\s*$/))
    throw Error("Only trailing section schemas can round-trip.");
  const original = text
    .slice(0, text.search(/{%-?\s*schema\s*-?%}/))
    .replace(/\n\n$/, "");
  let rows = ["section " + q(s.name)];
  for (let k of [
    "class",
    "tag",
    "limit",
    "max_blocks",
    "locales",
    "enabled_on",
    "disabled_on",
    "default",
  ])
    if (k in s) rows.push(k + ": " + q(s[k]));
  function field(f) {
    let { type, id, label, content, ...rest } = f;
    rows.push(
      (id
        ? "setting " + id + " : " + type + " " + q(label)
        : type + " " + q(content)) +
        Object.entries(rest)
          .map(([k, v]) => " " + k + "=" + q(v))
          .join(""),
    );
  }
  s.settings?.forEach(field);
  for (let b of s.blocks || []) {
    if (b.type.startsWith("@")) rows.push("block " + b.type);
    else if (isReference(b)) rows.push("block " + b.type + " @theme");
    else {
      rows.push(
        "block " +
          b.type +
          " " +
          q(b.name) +
          (b.limit ? " limit=" + b.limit : ""),
      );
      b.settings?.forEach(field);
      rows.push("endblock");
    }
  }
  if (!s.presets?.length) rows.push("presets: none");
  else s.presets.forEach((p) => rows.push("preset " + q(p)));
  rows.push("markup ```", original, "```", "");
  let src = rows.join("\n"),
    res = analyze(src);
  if (
    !res.ok ||
    canonical(withSettings(s)) !== canonical(res.artifact.schema) ||
    !res.artifact.liquid.startsWith(original + "\n\n{% schema %}")
  )
    throw Error(
      "Conversion could lose data. Kept original. " +
        res.diagnostics.map((d) => d.message).join(" "),
    );
  return src;
}
function diff(a, b) {
  let changes = [];
  function fields(aa, bb, prefix) {
    for (let x of aa || []) {
      if (!x.id) continue;
      const y = bb?.find((y) => y.id === x.id),
        key = prefix + x.id;
      if (!y) changes.push("Removed " + key);
      else if (x.type !== y.type) changes.push("Changed type " + key);
      else {
        for (let o of x.options || [])
          if (!y.options?.some((w) => w.value === o.value))
            changes.push("Removed option " + key + "." + o.value);
        if (x.label !== y.label) changes.push("Label changed " + key);
      }
    }
  }
  fields(a.settings, b.settings, "");
  for (let x of a.blocks || []) {
    let y = b.blocks?.find((b) => b.type === x.type);
    if (!y) changes.push("Removed block " + x.type);
    else fields(x.settings, y.settings, x.type + ".");
  }
  return changes;
}
module.exports = { format, importLiquid, diff, schemaOf };
