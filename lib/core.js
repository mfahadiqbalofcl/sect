"use strict";
const version = "1.0.0";
const profile = require("./profile.json");
const types = Object.keys(profile.settings);
const directives =
  "tag class limit max_blocks enabled_on disabled_on locales default preset presets".split(
    " ",
  );
const titleize = (x) =>
  x.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const sidebar = (t) => ["header", "paragraph"].includes(t);
const isTranslation = (v) => typeof v === "string" && v.startsWith("t:");
const isVideoUrl = (v) =>
  /^https:\/\/([\w-]+\.)?(youtube\.com|youtu\.be|vimeo\.com)\//.test(v);
const attributes = (t) =>
  Object.hasOwn(profile.settings, t) ? profile.settings[t].attributes : [];
const messages = {
  S101: 'Start with section "Name".',
  S102: "Check the opening and closing markup fences.",
  S103: "Expected setting id : type.",
  S104: "Unknown setting type.",
  S110: "Something is declared twice. Keep one of the two.",
  S111: "A block and its endblock do not match up.",
  S112: "Liquid syntax error, such as an unclosed tag or string.",
  S113: "In .sec files limit means max_blocks. New .sect files use max_blocks.",
  S201: "Unknown setting. Check its spelling and scope.",
  S202: "Bare fields are plain text. Use Liquid output braces.",
  S203: "The field is declared but never used in the markup.",
  S210: "The setting name is computed at run time, so Sect cannot check it.",
  S301: "Attribute is unavailable for this type.",
  S302: "Invalid setting value.",
  S401: "Source and destination must be distinct.",
  S402: "Several sources share one destination.",
  S403: "The existing Liquid file was not written by Sect, or was edited since. Compare it, then build with --force to replace it.",
  S501: "Block field outside its loop.",
  S502: "Field unavailable in this block.",
  S503: "Incompatible block models.",
  S504: "The theme editor cannot select a block without shopify_attributes.",
  S505: "Only some block types have this field. Check block.type first.",
  S601: "Invalid preset.",
  S701: "Static assets cannot contain Liquid expressions.",
  S901: "Invalid field import.",
};
function nearest(name, choices) {
  if (name.length > 90) return;
  let best,
    dist = Math.min(4, Math.ceil(name.length / 3) + 1);
  for (const x of choices) {
    if (Math.abs(x.length - name.length) >= dist) continue;
    let row = Array.from({ length: x.length + 1 }, (_, i) => i);
    for (let i = 0; i < name.length; i++) {
      let next = [i + 1];
      for (let j = 0; j < x.length; j++)
        next.push(
          Math.min(row[j + 1] + 1, next[j] + 1, row[j] + (name[i] !== x[j])),
        );
      row = next;
    }
    if (row[x.length] < dist) {
      dist = row[x.length];
      best = x;
    }
  }
  return best;
}
function parts(s, delimiter) {
  let quote = false,
    depth = 0,
    begin = 0,
    items = [];
  function emit(i) {
    let text = s.slice(begin, i).trim();
    if (text) items.push({ text, pos: s.indexOf(text, begin) });
    begin = i + 1;
  }
  for (let i = 0; i < s.length; i++) {
    let c = s[i];
    if (quote && c === "\\") {
      i++;
      continue;
    }
    if (c === '"') quote = !quote;
    if (quote) continue;
    if ("[{".includes(c)) depth++;
    if ("]}".includes(c)) depth--;
    if (!depth && (delimiter ? c === delimiter : /\s/.test(c))) emit(i);
  }
  emit(s.length);
  if (quote || depth) throw Error("Close the quoted value or bracket.");
  return items;
}
function stripComment(s) {
  let q = false;
  for (let i = 0; i < s.length; i++) {
    if (q && s[i] === "\\") {
      i++;
      continue;
    }
    if (s[i] === '"') q = !q;
    if (
      !q &&
      /\s/.test(s[i - 1]) &&
      (s.startsWith("//", i) || (s[i] === "#" && /\s/.test(s[i + 1])))
    )
      return s.slice(0, i).trimEnd();
  }
  return s;
}
function decode(s, k) {
  if (!s) throw Error("Missing value for " + k);
  if (s.startsWith('"') || s.startsWith("{")) return JSON.parse(s);
  if (s.startsWith("[")) {
    if (!s.endsWith("]")) throw Error("Unclosed list");
    if (s.match(/^\[\s*\{/)) return JSON.parse(s);
    return parts(s.slice(1, -1), ",").map(({ text }) => {
      const un = (v) => (v.startsWith('"') ? JSON.parse(v) : v);
      if (k !== "options") return un(text);
      const [a, ...b] = parts(text, ":").map((x) => x.text);
      if (!a) throw Error("Empty option");
      const v = un(a);
      return { value: v, label: b.length ? un(b.join(":")) : titleize(v) };
    });
  }
  if (/^(true|false)$/.test(s)) return s === "true";
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}
class SectError extends Error {
  constructor(d) {
    super("line " + d.line + ": " + d.message);
    this.isSect = true;
    this.diagnostic = d;
  }
}
function analyze(source, options = {}) {
  const uri = options.uri || "input.sect",
    legacy = options.legacy ?? uri.endsWith(".sec");
  const diagnostics = [],
    symbols = [],
    references = [],
    dependencies = [],
    regions = [],
    origins = [],
    rows = [],
    namespaces = new Map(),
    locations = new Map(),
    used = new Set();
  const files = new Map([[uri, source]]);
  let total = source.length;
  const span = (start, end, file = uri) => ({ uri: file, start, end });
  function report(
    code,
    message,
    at = span(0, 1),
    severity = "error",
    fix,
    related,
  ) {
    if (diagnostics.length >= 200) return;
    let s = (files.get(at.uri) || "").slice(0, at.start);
    diagnostics.push({
      code,
      message,
      severity: options.strict && severity === "warning" ? "error" : severity,
      span: at,
      line: s.split("\n").length,
      column: at.start - s.lastIndexOf("\n"),
      ...(fix !== undefined ? { fixes: [{ span: at, text: fix }] } : {}),
      ...(related ? { related: [related] } : {}),
    });
  }
  const warn = (code, msg, at, fix) => report(code, msg, at, "warning", fix);
  function unknown(code, what, name, choices, at) {
    const hint = nearest(name, choices);
    report(
      code,
      "Unknown " +
        what +
        ' "' +
        name +
        '".' +
        (hint ? ' Did you mean "' + hint + '"?' : ""),
      at,
      "error",
      hint,
    );
  }
  function lines(text, file, ns = "", chain = []) {
    if (chain.length > 16 || rows.length > 30000) {
      report("S901", "Import budget exceeded.");
      return;
    }
    let offset = 0,
      fence = "";
    for (const raw of text.split("\n")) {
      const line = raw.replace(/\r$/, ""),
        trim = line.trim(),
        start = offset + line.indexOf(trim),
        at = span(start, start + trim.length, file);
      const row = { line, trim, start, at, file, ns, offset };
      offset += raw.length + 1;
      if (ns && !/^(setting\s|#|\/\/|use\s|$)/.test(trim)) {
        report(
          "S901",
          "Partials only contain field declarations and imports.",
          at,
        );
        continue;
      }
      const use =
        !fence && stripComment(trim).match(/^use\s+"([^"]+)"\s+as\s+(\w+)$/);
      if (use) {
        try {
          const key = ns + use[2];
          if (!/^[A-Za-z_]\w*$/.test(use[2]) || namespaces.has(key))
            throw Error("Invalid or duplicate namespace " + key);
          const child = options.resolve?.(use[1], file);
          if (!child || !use[1].endsWith(".fields"))
            throw Error("Could not resolve " + use[1]);
          if (chain.includes(child.uri) || child.uri === file)
            throw Error(
              "Import cycle " + [...chain, file, child.uri].join(" → "),
            );
          total += child.text.length;
          if (total > 2000000)
            throw Error("Expanded project exceeds 2M characters");
          if (dependencies.length >= 100) throw Error("Too many imports");
          namespaces.set(key, at);
          dependencies.push(child.uri);
          files.set(child.uri, child.text);
          lines(child.text, child.uri, key + "_", [...chain, file]);
        } catch (e) {
          report("S901", e.message, at);
        }
        continue;
      }
      if (fence) {
        if (trim === fence) fence = "";
      } else if (!ns)
        fence =
          trim.match(
            /^(?:(?:markup|javascript|stylesheet)\s+)?(`{3,})\w*$/,
          )?.[1] || "";
      rows.push(row);
    }
  }
  lines(source, uri);
  let title = "",
    block = null,
    markup,
    customPresets = [],
    dirs = {},
    blocks = [],
    settings = [],
    assets = [],
    lastLine = span(0, 1);
  const dirAt = {},
    blockAt = new Map(),
    meta = new Map();
  function loc(r, token, from = 0) {
    let i = r.trim.indexOf(token, from);
    return i < 0 ? r.at : span(r.start + i, r.start + i + token.length, r.file);
  }
  function setField(s, r, rest, base) {
    const arr = block ? block.settings : settings;
    let idAt = s.id ? loc(r, s.id.slice(r.ns.length), 7) : r.at;
    const old = arr.find((x) => s.id && x.id === s.id);
    if (old)
      report(
        "S110",
        "Duplicate setting " + s.id,
        idAt,
        "error",
        undefined,
        meta.get(old).idAt,
      );
    const attrs = {},
      seen = new Set();
    const obj = { idAt, at: r.at, attrs, block, source: r.file };
    meta.set(s, obj);
    arr.push(s);
    if (s.id)
      symbols.push({
        id: s.id,
        type: s.type,
        block: block?.type,
        span: idAt,
        label: s.label,
      });
    for (let i = 0, ts = parts(rest); i < ts.length; i++) {
      let { text, pos } = ts[i],
        raw = text;
      if (ts[i + 1]?.text.startsWith("=") && !raw.includes("="))
        raw += ts[++i].text;
      if (raw.endsWith("=") && ts[i + 1]) raw += ts[++i].text;
      let eq = raw.indexOf("="),
        label = raw[0] === '"',
        k = label ? "label" : raw.slice(0, eq);
      const begin = r.start + base + pos,
        at = span(begin, begin + Math.max(1, k.length), r.file);
      if (eq < 1 && !label) {
        report("S103", "Expected name=value or a quoted label.", at);
        continue;
      }
      if (!attributes(s.type).includes(k)) {
        unknown("S301", "attribute for " + s.type, k, attributes(s.type), at);
        continue;
      }
      if (seen.has(k)) {
        report("S110", "Duplicate attribute " + k, at);
        continue;
      }
      seen.add(k);
      let value = label ? raw : raw.slice(eq + 1),
        end = base + ts[i].pos + ts[i].text.length;
      attrs[k] = span(r.start + end - value.length, r.start + end, r.file);
      s[k] = decode(value, k);
    }
    const error = (k, msg) => report("S302", msg, attrs[k] || idAt);
    const t = s.type,
      d = s.default;
    if ("default" in s) {
      delete s.default;
      s.default = d;
    }
    if (
      t === "text_alignment" &&
      d !== undefined &&
      !["left", "center", "right"].includes(d)
    )
      error("default", "Use left, center or right.");
    if (
      t === "url" &&
      typeof d === "string" &&
      d &&
      !d.startsWith("/") &&
      !d.startsWith("shopify://")
    )
      error(
        "default",
        "Use a relative or shopify:// URL as a setting default.",
      );
    for (const k of [
      "info",
      "placeholder",
      "label",
      "unit",
      "content",
      "metaobject_type",
      "visible_if",
    ])
      if (k in s && (typeof s[k] !== "string" || !s[k].trim()))
        error(k, k + " must be nonempty text.");
    if (t === "color" && "alpha" in s && typeof s.alpha !== "boolean")
      error("alpha", "Use alpha=true or alpha=false.");
    if (t === "number") {
      if (
        ("min" in s && !Number.isFinite(s.min)) ||
        ("max" in s && !Number.isFinite(s.max)) ||
        s.min > s.max ||
        d < s.min ||
        d > s.max
      )
        error("default", "Invalid numeric limits.");
      if (
        s.options &&
        (!Array.isArray(s.options) ||
          s.options.some((x) => !Number.isFinite(x?.value)))
      )
        error("options", "Use JSON objects with numeric values.");
    }
    if (t === "range") {
      if (
        ![s.min, s.max, s.step ?? 1, d].every(Number.isFinite) ||
        s.min >= s.max ||
        (s.step ?? 1) <= 0 ||
        d < s.min ||
        d > s.max ||
        Math.abs(
          (d - s.min) / (s.step ?? 1) - Math.round((d - s.min) / (s.step ?? 1)),
        ) > 1e-7 ||
        (s.max - s.min) / (s.step ?? 1) > 100.000001
      )
        error(
          "default",
          "Range " +
            s.id +
            " needs numeric bounds and a default on a valid step (up to 101 positions).",
        );
    }
    if (["select", "radio"].includes(t)) {
      let a = s.options;
      if (
        !Array.isArray(a) ||
        !a.length ||
        a.some(
          (x) =>
            !x ||
            typeof x.value !== "string" ||
            typeof x.label !== "string" ||
            !x.label ||
            Object.keys(x).some(
              (k) =>
                ![
                  "label",
                  "value",
                  ...(t === "select" ? ["group"] : []),
                ].includes(k),
            ),
        ) ||
        new Set(a.map((x) => x.value)).size !== a.length
      )
        error(
          "options",
          "Supply unique options=[left,right] with text labels.",
        );
      else if (d !== undefined && !a.some((x) => x.value === d))
        error("default", "Default must match an option string exactly.");
    }
    if (
      t === "video_url" &&
      (!Array.isArray(s.accept) ||
        !s.accept.length ||
        new Set(s.accept).size !== s.accept.length ||
        s.accept.some((x) => !["youtube", "vimeo"].includes(x)))
    )
      error("accept", "Add accept=[youtube,vimeo] or a single provider.");
    if (t.startsWith("metaobject") && !s.metaobject_type)
      error("metaobject_type", 'Supply metaobject_type="definition".');
    if (
      s.limit !== undefined &&
      (!Number.isInteger(s.limit) || s.limit < 1 || s.limit > 50)
    )
      error("limit", "Picker limit must be between 1 and 50.");
    if (t === "font_picker" && !d) error("default", "Choose a default font.");
    if (d !== undefined) {
      if (
        /^(image_picker|video|article|page|collection|product|blog|metaobject|.*_list)$/.test(
          t,
        ) &&
        t !== "link_list"
      )
        error("default", "Remove the unsupported default for " + t + ".");
      else if (
        t === "checkbox"
          ? typeof d !== "boolean"
          : ["number", "range"].includes(t)
            ? !Number.isFinite(d)
            : typeof d !== "string"
      )
        error(
          "default",
          "Check the default type for " + t + ". Quote string values.",
        );
      if (t === "video_url" && !isVideoUrl(d) && !isTranslation(d))
        error("default", "Use a full YouTube or Vimeo URL.");
      if (t === "richtext" && !/^<(p|ul)(\s|>)/.test(d) && !isTranslation(d))
        error("default", "Wrap richtext in a paragraph or list.");
    }
    if (
      s.visible_if !== undefined &&
      /^(article|page|collection|product|blog|metaobject|.*_list)$/.test(t) &&
      t !== "link_list"
    )
      error("visible_if", "Unsupported condition on " + t);
  }
  function finish(at) {
    if (block && !legacy)
      report("S111", "Close " + block.type + " with endblock.", at);
    block = null;
  }
  for (let i = 0; i < rows.length; i++) {
    let r = rows[i],
      { at, trim } = r;
    if (!trim || /^(#|\/\/)/.test(trim)) continue;
    let s = stripComment(trim),
      m;
    lastLine = at;
    try {
      if ((m = s.match(/^section\s+("(?:[^"\\]|\\.)+")$/))) {
        if (title) report("S110", "Duplicate section.", at);
        title = JSON.parse(m[1]);
        locations.set("/name", at);
        continue;
      }
      if (/^section\b/.test(s)) {
        report(
          "S101",
          messages.S101,
          at,
          "error",
          s.match(/^section:\s*".+"$/)
            ? s.replace(/^section:\s*/, "section ")
            : undefined,
        );
        continue;
      }
      if ((m = s.match(/^(markup|stylesheet|javascript)(?:\s+(.*))?$/))) {
        finish(at);
        let kind = m[1],
          opening = m[2] || rows[++i]?.trim || "",
          op = opening.match(/^(`{3,})([a-z]*)$/);
        if (
          !op ||
          !{
            markup: ["", "html", "liquid"],
            stylesheet: ["", "css"],
            javascript: ["", "js", "javascript"],
          }[kind].includes(op[2])
        ) {
          report("S102", "Invalid " + kind + " fence.", at);
          continue;
        }
        let j = i + 1;
        while (j < rows.length && rows[j].trim !== op[1]) j++;
        if (j === rows.length) {
          report("S102", "Close " + kind + " with " + op[1] + ".", at);
          break;
        }
        let start = rows[i + 1].offset,
          end = Math.max(
            start,
            rows[j].offset - (source[rows[j].offset - 2] === "\r" ? 2 : 1),
          ),
          body = source.slice(start, end);
        if (regions.some((x) => x.kind === kind))
          report("S110", "Only one " + kind + " block is allowed.", at);
        let area = { kind, start, end, body, at };
        regions.push(area);
        i = j;
        if (kind === "markup") markup = area;
        else assets.push(area);
        continue;
      }
      if ((m = s.match(/^block\s+([A-Za-z_][\w-]*)\s+@theme$/))) {
        // A block that lives in the theme's blocks/ folder. Only its type goes
        // in the schema, so there is no body to close with endblock.
        finish(at);
        if (blocks.some((x) => x.type === m[1]))
          report("S110", "Duplicate block name or type.", at);
        const b = { type: m[1] };
        blocks.push(b);
        blockAt.set(b, at);
        continue;
      }
      if (
        (m = s.match(
          /^block\s+(@app|@theme|[A-Za-z_][\w-]*)(?:\s+("(?:[^"\\]|\\.)*"))?(?:\s+limit\s*=\s*(\d+))?$/,
        ))
      ) {
        finish(at);
        const type = m[1],
          name = m[2] ? JSON.parse(m[2]) : titleize(type);
        if (blocks.some((x) => x.type === type || (x.name && x.name === name)))
          report("S110", "Duplicate block name or type.", at);
        let b = { type };
        blocks.push(b);
        blockAt.set(b, at);
        if (type[0] === "@") {
          if (m[2] || m[3])
            report("S503", "Special blocks accept only their type.", at);
        } else {
          b.name = name;
          b.settings = [];
          block = b;
          if (m[3]) {
            b.limit = Number(m[3]);
            if (b.limit < 1 || b.limit > 50)
              report("S302", "Invalid block limit.", at);
          }
        }
        continue;
      }
      if (s === "endblock") {
        if (!block) report("S111", "No open block.", at);
        block = null;
        continue;
      }
      if (
        (m = s.match(
          /^(?:setting\s+)?(header|paragraph)\s+("(?:[^"\\]|\\.)*")(.*)$/,
        ))
      ) {
        setField(
          { type: m[1], content: JSON.parse(m[2]) },
          r,
          m[3],
          s.length - m[3].length,
        );
        continue;
      }
      if ((m = s.match(/^setting\s+([A-Za-z_][\w-]*)\s*:\s*(\w+)(.*)$/))) {
        const [, id, t, rest] = m;
        if (!types.includes(t)) {
          unknown(
            "S104",
            "setting type",
            t,
            types,
            loc(r, t, s.indexOf(":") + 1),
          );
          continue;
        }
        setField(
          sidebar(t)
            ? {
                type: t,
                content: rest.trim() ? JSON.parse(rest.trim()) : titleize(id),
              }
            : { type: t, id: r.ns + id, label: titleize(id) },
          r,
          sidebar(t) ? "" : rest,
          s.length - rest.length,
        );
        continue;
      }
      if ((m = s.match(/^preset\s+(\{.*\})$/))) {
        customPresets.push(JSON.parse(m[1]));
        continue;
      }
      if ((m = s.match(/^([a-z_]+)\s*:\s*(.+)$/))) {
        let [, k, v] = m;
        if (!directives.includes(k)) {
          unknown("S301", "directive", k, directives, loc(r, k));
          continue;
        }
        if (legacy && k === "limit") {
          warn(
            "S113",
            "Legacy limit means max_blocks. Review before migration.",
            loc(r, k),
          );
          k = "max_blocks";
        }
        if (k in dirs) report("S110", "Duplicate " + k + ".", at);
        dirAt[k] = at;
        dirs[k] = ["limit", "max_blocks"].includes(k)
          ? Number(v)
          : /^[{"]/.test(v)
            ? JSON.parse(v)
            : v;
        continue;
      }
      report(
        "S103",
        s.startsWith("setting")
          ? messages.S103
          : "Unexpected statement. Check the declaration or fence.",
        at,
      );
    } catch (e) {
      report("S103", e.message, at);
    }
  }
  finish(lastLine);
  if (typeof dirs.class !== "undefined" && typeof dirs.class !== "string")
    report("S302", "class must be text.", dirAt.class);
  if (!title && !diagnostics.some((d) => d.code === "S101"))
    report("S101", messages.S101);
  if (!markup?.body.trim() && !diagnostics.some((d) => d.code === "S102"))
    report("S102", "Add a nonempty markup block.", lastLine);
  if (
    dirs.tag &&
    !["article", "aside", "div", "footer", "header", "section"].includes(
      dirs.tag,
    )
  )
    report("S302", "Invalid wrapper tag.", dirAt.tag);
  if ("limit" in dirs && ![1, 2].includes(dirs.limit))
    report("S302", "Section limit is 1 or 2.", dirAt.limit);
  if (
    "max_blocks" in dirs &&
    (!Number.isInteger(dirs.max_blocks) ||
      dirs.max_blocks < 1 ||
      dirs.max_blocks > 50)
  )
    report("S302", "max_blocks must be between 1 and 50.", dirAt.max_blocks);
  if (dirs.enabled_on && dirs.disabled_on)
    report("S302", "Choose enabled_on or disabled_on.", dirAt.disabled_on);
  for (let k of ["enabled_on", "disabled_on", "locales", "default"])
    if (k in dirs) {
      let v = dirs[k];
      if (
        !v ||
        typeof v !== "object" ||
        Array.isArray(v) ||
        (k.endsWith("_on") &&
          (!Object.keys(v).length ||
            Object.entries(v).some(
              ([key, a]) =>
                !["templates", "groups"].includes(key) ||
                !Array.isArray(a) ||
                !a.length ||
                a.some((x) => typeof x !== "string"),
            )))
      )
        report("S302", "Invalid object for " + k, dirAt[k]);
    }
  const locals = blocks.filter((b) => b.settings),
    anyTheme = blocks.some((b) => b.type === "@theme"),
    theme =
      anyTheme || blocks.some((b) => !b.settings && !b.type.startsWith("@")),
    app = blocks.some((b) => b.type === "@app");
  if (theme && locals.length)
    report("S503", messages.S503, blockAt.get(locals[0]));
  for (const [k, at] of namespaces)
    if (settings.some((s) => s.id === k))
      report("S901", "Namespace shadows " + k, at);
  const schema = { name: title };
  for (let k of ["tag", "class", "limit"]) if (k in dirs) schema[k] = dirs[k];
  schema.settings = settings;
  if (blocks.length) schema.blocks = blocks;
  for (let k of [
    "max_blocks",
    "enabled_on",
    "disabled_on",
    "locales",
    "default",
  ])
    if (k in dirs) schema[k] = dirs[k];
  if (
    [!!dirs.preset, !!dirs.presets, !!customPresets.length].filter(Boolean)
      .length > 1 ||
    ("presets" in dirs && dirs.presets !== "none")
  )
    report("S601", "Choose one preset syntax.", dirAt.presets || dirAt.preset);
  if (dirs.presets !== "none")
    schema.presets = customPresets.length
      ? customPresets
      : [
          {
            name: title,
            ...(dirs.preset
              ? {
                  blocks: String(dirs.preset)
                    .split(/[\s,]+/)
                    .filter(Boolean)
                    .map((type) => ({ type })),
                }
              : {}),
          },
        ];
  // Preset blocks are a list, or an object keyed by block id with a separate
  // block_order. Theme blocks can nest to any depth in either form.
  function presetBlocks(owner, at) {
    const { blocks: list, block_order: order } = owner;
    if (list === undefined) return [];
    if (!list || typeof list !== "object") {
      report("S601", "Preset blocks must be a list or an object.", at);
      return [];
    }
    if (
      order !== undefined &&
      (Array.isArray(list) ||
        !Array.isArray(order) ||
        order.some((id) => !Object.hasOwn(list, id)))
    )
      report("S601", "block_order must list ids from the preset blocks.", at);
    const items = Object.values(list);
    for (const item of items) {
      if (!item || typeof item !== "object" || typeof item.type !== "string")
        report("S601", "Every preset block needs a type.", at);
      else presetBlocks(item, at);
    }
    return items.filter((x) => typeof x?.type === "string");
  }
  function validatePreset(p, at) {
    if (
      !p ||
      typeof p !== "object" ||
      Object.keys(p).some(
        (k) =>
          !["name", "category", "settings", "blocks", "block_order"].includes(
            k,
          ),
      ) ||
      !p.name ||
      typeof p.name !== "string"
    ) {
      report("S601", "A preset needs a name and optional blocks.", at);
      return;
    }
    // Static blocks are rendered by the markup and do not use a block slot.
    const placed = presetBlocks(p, at).filter((x) => x.static !== true);
    function check(values, list) {
      if (
        values !== undefined &&
        (!values || typeof values !== "object" || Array.isArray(values))
      )
        report("S601", "Preset settings must be an object.", at);
      for (const [key, v] of Object.entries(values || {})) {
        let s = list.find((x) => x.id === key);
        if (
          !s ||
          (["text", "richtext", "textarea", "inline_richtext"].includes(
            s.type,
          ) &&
            typeof v !== "string") ||
          (s.type === "checkbox" && typeof v !== "boolean") ||
          (s.type === "range" &&
            (!Number.isFinite(v) || v < s.min || v > s.max)) ||
          (Array.isArray(s.options) && !s.options.some((o) => o?.value === v))
        )
          report("S601", "Invalid preset setting " + key, at);
      }
    }
    check(p.settings, settings);
    if (placed.length > (dirs.max_blocks || 50))
      report("S601", "Too many preset blocks.", at);
    for (const item of placed) {
      let b = blocks.find((x) => x.type === item.type);
      if (!b && !anyTheme)
        report("S601", "Unknown preset block " + item.type, at);
      if (b?.limit && placed.filter((x) => x.type === b.type).length > b.limit)
        report("S601", "Preset exceeds " + b.type + " limit.", at);
      if (b?.settings) check(item.settings, b.settings);
    }
  }
  if (title)
    for (let p of schema.presets || [])
      validatePreset(p, dirAt.preset || lastLine);

  const stack = [],
    staticTags = new Set();
  let dynamic = false,
    hasRenderer = false,
    hasStaticBlock = false,
    hasRenderApp = false;
  function loop() {
    return stack
      .slice()
      .reverse()
      .find((x) => x.kind === "for" && x.blocks && !x.other);
  }
  // Liquid itself stops at 100 nested tags.
  let tooDeep = false;
  function open(frame) {
    if (stack.push(frame) <= 100) return;
    report("S112", "Liquid tags are nested too deeply.", frame.at);
    stack.length = 0;
    tooDeep = true;
  }
  function expression(code, offset, tag, base, owner, depth = 0) {
    if (tooDeep) return code;
    const at = (i, n) => span(offset + i, offset + i + n, owner?.file || uri);
    const clean = code.trim(),
      start = code.indexOf(clean),
      keyword = tag ? clean.split(/\s/)[0] : "";
    let iter = loop(),
      edits = [];
    if (tag) {
      if (!clean || keyword === "#" || keyword.startsWith("#")) return code;
      if (keyword === "schema" || keyword === "endschema")
        report(
          "S110",
          "Sect already generates the schema.",
          at(start, keyword.length),
        );
      if (keyword === "liquid" && depth > 4) {
        report("S112", "Liquid tags are nested too deeply.", at(start, 6));
        return code;
      }
      if (keyword === "liquid") {
        let n = offset + start + 6,
          commented = false;
        let out = code.slice(0, start + 6);
        for (const l of code.slice(start + 6).split("\n")) {
          const word = l.trim().split(/\s/)[0];
          if (word === "comment") commented = true;
          const result = commented
            ? l
            : expression(l, n, true, base + out.length, owner, depth + 1);
          if (word === "endcomment") commented = false;
          n += l.length + 1;
          out += result + "\n";
        }
        return out.slice(0, -1);
      }
      if (/^content_for\s+['"]blocks['"]/.test(clean)) hasRenderer = true;
      if (/^content_for\s+['"]block['"]/.test(clean)) hasStaticBlock = true;
      if (/^render\s+block\b/.test(clean)) hasRenderApp = true;
      if (keyword === "for") {
        // The source can also be a range such as (1..4), which has no name.
        const m = clean.match(/^for\s+(\w+)\s+in\s+([\w.@]+|(?=\())/);
        if (!m)
          report(
            "S112",
            "Expected for item in collection.",
            at(start, clean.length),
          );
        let isBlocks =
          !!m &&
          ["blocks", "section.blocks"].includes(m[2]) &&
          !stack.some((x) => x.alias === m[2]);
        if (isBlocks && m[2] === "blocks")
          edits.push([start + m[0].lastIndexOf("blocks"), 6, "section.blocks"]);
        open({
          kind: "for",
          alias: m?.[1],
          blocks: isBlocks,
          at: at(start, clean.length),
          attr: false,
        });
      } else if (
        [
          "if",
          "unless",
          "case",
          "capture",
          "form",
          "paginate",
          "tablerow",
        ].includes(keyword)
      ) {
        let narrow =
          iter && clean.match(/^if\s+(\w+)\.type\s*==\s*['"]([^'"]+)['"]/);
        open({
          kind: keyword,
          at: at(start, clean.length),
          iter,
          discr: iter && clean === "case " + iter.alias + ".type",
          type: narrow && narrow[1] === iter.alias ? narrow[2] : null,
        });
      } else if (
        keyword.startsWith("end") &&
        [
          "for",
          "if",
          "unless",
          "case",
          "capture",
          "form",
          "paginate",
          "tablerow",
        ].includes(keyword.slice(3))
      ) {
        const frame = stack.pop();
        if (!frame || frame.kind !== keyword.slice(3))
          report("S112", "Unexpected " + keyword, at(start, keyword.length));
        if (frame?.blocks && !frame.attr && locals.length)
          warn(
            "S504",
            "Add {{ " +
              frame.alias +
              ".shopify_attributes }} to the local block wrapper.",
            frame.at,
          );
      } else if (keyword === "when" && stack.at(-1)?.discr) {
        stack.at(-1).type = clean.match(/^when\s+['"]([^'"]+)['"]$/)?.[1];
      } else if (["else", "elsif"].includes(keyword) && stack.length) {
        stack.at(-1).type = null;
        stack.at(-1).other = true;
      }
    }
    let masked = "",
      q = "";
    for (let i = 0; i < code.length; i++) {
      const c = code[i];
      if (q) {
        if (c === q) q = "";
        masked += " ";
        continue;
      }
      if (c === '"' || c === "'") {
        q = c;
        masked += " ";
        continue;
      }
      masked += c;
    }
    if (
      /(^|[\s:,=(])@@?(?=$|[^@a-zA-Z_])/.test(masked) ||
      /\|\s*$/.test(masked)
    )
      report("S112", "Incomplete Liquid expression.", at(0, code.length));
    if (q) report("S112", "Close the Liquid string.", at(0, code.length));
    if (iter && masked.includes(iter.alias + ".shopify_attributes"))
      iter.attr = true;
    function resolve(id, blockRef, a, short) {
      const narrow = stack
        .slice()
        .reverse()
        .find((x) => x.iter === iter && x.type)?.type;
      const candidates = owner?.block
        ? [owner.block]
        : narrow
          ? locals.filter((b) => b.type === narrow)
          : locals;
      const list = blockRef ? candidates.flatMap((b) => b.settings) : settings;
      if (blockRef && !owner?.block && !iter) {
        report("S501", messages.S501, a);
        return;
      }
      let found = list.filter((s) => s.id === id);
      if (!found.length) {
        const alt =
          !blockRef &&
          iter &&
          candidates.some((b) => b.settings.some((s) => s.id === id));
        const hint = alt
          ? "@@" + id
          : nearest(id, list.map((s) => s.id).filter(Boolean));
        const suggestion =
          hint && (alt ? hint : (short ? (blockRef ? "@@" : "@") : "") + hint);
        report(
          blockRef ? "S502" : "S201",
          "Unknown " +
            (blockRef ? "block" : "section") +
            " field " +
            id +
            "." +
            (hint ? " Try " + suggestion + "." : ""),
          a,
          "error",
          suggestion,
        );
      } else {
        if (blockRef && candidates.length > found.length)
          warn(
            "S505",
            "Field " +
              id +
              " exists on only some block types. Check the block type.",
            a,
          );
        for (let s of found) {
          used.add(s);
          references.push({
            id,
            span: a,
            block: meta.get(s).block?.type,
            short,
          });
        }
      }
    }
    for (const m of masked.matchAll(
      /@@?[A-Za-z_]\w*(?:-\w+)*|\b\w+\.settings(?:\.[A-Za-z_][\w-]*|\[[^\]]{1,300}\])/g,
    )) {
      let token = code.slice(m.index, m.index + m[0].length);
      if (token[0] !== "@") {
        let path = token.match(
          /^(\w+)\.settings(?:\.([\w-]+)|\[\s*(['"])(.*?)\3\s*\])$/,
        );
        if (!path) {
          dynamic = true;
          report(
            "S210",
            "Dynamic key requires manual verification.",
            at(m.index, token.length),
            "info",
          );
          continue;
        }
        if (
          path[1] !== "section" &&
          path[1] !== iter?.alias &&
          !(owner?.block && path[1] === "block")
        )
          continue;
        let id = path[2] || path[4];
        resolve(
          id,
          path[1] !== "section",
          at(m.index + token.lastIndexOf(id), id.length),
          false,
        );
        continue;
      }
      const blockRef = token.startsWith("@@");
      let id = token.replace(/^@@?/, "");
      if (!blockRef && namespaces.has(id)) {
        const prop = code.slice(m.index + token.length).match(/^\.(\w+)/);
        if (prop) {
          id += "_" + prop[1];
          token += prop[0];
        }
      }
      const a = at(m.index, token.length);
      // "a.@b" is a mistake, but "1..@b" is a range ending in a setting.
      if (/(?:[\w@]|(?<!\.)\.)$/.test(masked.slice(0, m.index)))
        report("S201", "Invalid field token " + token, a);
      if (
        blockRef &&
        iter &&
        stack.slice(stack.indexOf(iter) + 1).some((x) => x.alias === iter.alias)
      )
        report("S501", "Loop alias is shadowed.", a);
      resolve(id, blockRef, a, true);
      edits.push([
        m.index,
        token.length,
        (blockRef ? iter?.alias || "block" : "section") + ".settings." + id,
      ]);
    }
    // A whole section, block or settings object handed to a snippet can be read
    // there, so unused-field warnings are no longer reliable.
    const passed = "(?:section|" + (iter?.alias || "block") + ")";
    if (
      !owner &&
      (/\b(?:section|block)\.settings\s*(?=$|[,|])/.test(masked) ||
        RegExp("[:=]\\s*" + passed + "\\s*(?=$|[,|])").test(masked))
    )
      dynamic = true;
    let out = "",
      i = 0;
    for (let [j, n, v] of edits.sort((a, b) => a[0] - b[0])) {
      if (!owner && j > i)
        origins.push({
          outStart: base + out.length,
          outEnd: base + out.length + j - i,
          source: at(i, j - i),
          copy: true,
        });
      out += code.slice(i, j);
      if (!owner)
        origins.push({
          outStart: base + out.length,
          outEnd: base + out.length + v.length,
          source: at(j, n),
        });
      out += v;
      i = j + n;
    }
    if (!owner && i < code.length)
      origins.push({
        outStart: base + out.length,
        outEnd: base + out.length + code.length - i,
        source: at(i, code.length - i),
        copy: true,
      });
    return out + code.slice(i);
  }
  for (let [s, m] of meta) {
    if (typeof s.visible_if === "string") {
      let test = s.visible_if.match(/^\{\{([\s\S]+)\}\}$/);
      if (
        !test ||
        !test[1].trim() ||
        /\{\{|\{%|\}\}|\b(product|request|shop|customer)\./.test(test[1])
      )
        report(
          "S302",
          'Expected a settings condition such as "{{ @show }}".',
          m.attrs.visible_if,
        );
      else
        s.visible_if =
          "{{" +
          expression(test[1], m.attrs.visible_if.start + 3, false, 0, m) +
          "}}";
    }
  }
  let liquid = "";
  function copy(area, i, j) {
    if (i >= j) return;
    origins.push({
      outStart: liquid.length,
      outEnd: liquid.length + j - i,
      source: span(area.start + i, area.start + j),
      copy: true,
    });
    liquid += area.body.slice(i, j);
  }
  function staticCheck(kind, body, a) {
    if (staticTags.has(kind)) report("S701", "Duplicate " + kind + " tag.", a);
    staticTags.add(kind);
    if (/\{[{%]/.test(body)) report("S701", messages.S701, a);
  }
  if (markup) {
    let { body, start } = markup,
      pos = 0;
    const open = /\{[{%]/g;
    while (pos < body.length) {
      open.lastIndex = pos;
      let m = open.exec(body),
        i = m?.index ?? body.length;
      let text = body.slice(pos, i);
      for (const b of text.matchAll(/(?:^|>)\s*(@\w+)(?=\s*<|\s*$)/g)) {
        if (settings.some((s) => s.id === b[1].slice(1))) {
          const j = start + pos + b.index + b[0].indexOf("@");
          warn(
            "S202",
            messages.S202,
            span(j, j + b[1].length),
            "{{ " + b[1] + " }}",
          );
        }
      }
      copy(markup, pos, i);
      if (!m) break;
      let tag = m[0] === "{%",
        end = tag ? "%}" : "}}",
        from = i + 2 + (body[i + 2] === "-" ? 1 : 0),
        // Liquid ends a tag at the first closing delimiter, even inside quotes.
        j = body.indexOf(end, from);
      if (j < 0) {
        report("S112", "Missing " + end, span(start + i, start + i + 2));
        break;
      }
      let to = j - (body[j - 1] === "-" ? 1 : 0),
        code = body.slice(from, to),
        name = code.trim().split(/\s/)[0];
      if (
        tag &&
        ["raw", "comment", "doc", "stylesheet", "javascript"].includes(name)
      ) {
        let re = new RegExp("\\{%-?\\s*end" + name + "\\s*-?%\\}", "g");
        re.lastIndex = j + 2;
        let close = re.exec(body);
        if (!close) {
          report("S112", "Missing end" + name, span(start + i, start + j));
          break;
        }
        if (["stylesheet", "javascript"].includes(name))
          staticCheck(
            name,
            body.slice(j + 2, close.index),
            span(start + i, start + j),
          );
        pos = re.lastIndex;
        copy(markup, i, pos);
        continue;
      }
      if (!code.trim())
        report(
          "S112",
          "Empty Liquid expression.",
          span(start + i, start + j + 2),
        );
      copy(markup, i, from);
      liquid += expression(code, start + from, tag, liquid.length);
      copy(markup, to, j + 2);
      pos = j + 2;
    }
  }
  for (let frame of stack) report("S112", "Missing end" + frame.kind, frame.at);
  if (
    (theme && !hasRenderer && !hasStaticBlock) ||
    (hasRenderer && ((!theme && !app) || locals.length))
  )
    report(
      "S503",
      "Match content_for blocks to the theme block schema.",
      markup?.at,
    );
  if (app && !hasRenderer && !hasRenderApp)
    warn(
      "S504",
      "Render app blocks with render block or content_for.",
      markup?.at,
    );
  for (let [s, m] of meta)
    if (s.id && !used.has(s) && !dynamic)
      warn("S203", "Unused field " + s.id, m.idAt);
  for (let a of assets) {
    staticCheck(a.kind, a.body, a.at);
    liquid += "\n{% " + a.kind + " %}\n";
    copy(a, 0, a.body.length);
    liquid += "\n{% end" + a.kind + " %}";
  }
  if (options.header) {
    const head =
      "{% comment %}Generated by Sect from " +
      uri.replace(/[^\w.\/-]/g, "_") +
      ". Edit the source.{% endcomment %}";
    liquid = head + liquid;
    for (let a of origins) {
      a.outStart += head.length;
      a.outEnd += head.length;
    }
  }
  for (let [k, a] of Object.entries(dirAt)) locations.set("/" + k, a);
  for (let [i, b] of blocks.entries())
    locations.set("/blocks/" + i, blockAt.get(b));
  liquid += "\n\n{% schema %}\n";
  function emit(x, pointer, indent, parent) {
    const start = liquid.length,
      m = meta.get(x),
      a = m?.at || locations.get(pointer) || parent || lastLine;
    if (x && typeof x === "object") {
      let arr = Array.isArray(x),
        keys = Object.keys(x);
      liquid += arr ? "[" : "{";
      keys.forEach((k, i) => {
        liquid +=
          (i ? "," : "") +
          "\n" +
          indent +
          "  " +
          (arr ? "" : JSON.stringify(k) + ": ");
        emit(
          x[k],
          pointer + "/" + k,
          indent + "  ",
          m ? (k === "id" ? m.idAt : m.attrs[k] || a) : a,
        );
      });
      if (keys.length) liquid += "\n" + indent;
      liquid += arr ? "]" : "}";
    } else liquid += JSON.stringify(x);
    origins.push({
      outStart: start,
      outEnd: liquid.length,
      source: a,
      pointer,
    });
  }
  emit(schema, "", "");
  liquid += "\n{% endschema %}\n";
  let ok = !diagnostics.some((d) => d.severity === "error");
  const doc = {
    title,
    directives: dirs,
    settings,
    blocks,
    markup: markup?.body,
  };
  Object.defineProperty(doc, "diagnostics", { value: diagnostics });
  return {
    ok,
    version,
    revision: options.revision,
    diagnostics,
    symbols,
    references,
    dependencies,
    regions,
    doc,
    ...(ok ? { artifact: { schema, liquid, origins } } : {}),
  };
}
function compile(src, options = {}) {
  const r = analyze(src, { legacy: true, ...options });
  if (!r.ok)
    throw new SectError(r.diagnostics.find((d) => d.severity === "error"));
  return {
    ...r.artifact,
    doc: r.doc,
    warnings: lint(r.doc),
    diagnostics: r.diagnostics,
  };
}
function parse(src) {
  return compile(src).doc;
}
function lint(doc) {
  return (doc.diagnostics || [])
    .filter((d) => d.severity === "warning")
    .map((d) => d.message);
}
function originAt(origins, i) {
  const m = origins.find((o) => o.outStart <= i && o.outEnd > i);
  if (!m) return;
  const s = m.source;
  return m.copy
    ? {
        ...s,
        start: s.start + i - m.outStart,
        end: s.start + i - m.outStart + 1,
      }
    : s;
}
module.exports = {
  profile,
  analyze,
  compileResult: analyze,
  compile,
  parse,
  lint,
  originAt,
  version,
  types,
  attributes,
  directives,
  messages,
  SectError,
};
