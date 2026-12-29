"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// lib/profile.json
var require_profile = __commonJS({
  "lib/profile.json"(exports2, module2) {
    module2.exports = {
      source: "@shopify/theme-check-docs-updater",
      version: "4.2.0",
      revision: "40f966fc7793462726d9f8573c8d522f8ab44c54",
      settings: {
        article: {
          attributes: ["default", "label", "info"],
          required: []
        },
        article_list: {
          attributes: ["limit", "label", "info"],
          required: []
        },
        blog: {
          attributes: ["default", "label", "info"],
          required: []
        },
        checkbox: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        collection: {
          attributes: ["default", "label", "info"],
          required: []
        },
        collection_list: {
          attributes: ["limit", "label", "info"],
          required: []
        },
        color: {
          attributes: [
            "default",
            "label",
            "info",
            "visible_if",
            "alpha",
            "placeholder"
          ],
          required: []
        },
        color_background: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        color_scheme: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        font_picker: {
          attributes: ["default", "label", "info", "visible_if"],
          required: ["default"]
        },
        header: {
          attributes: ["info", "visible_if"],
          required: []
        },
        html: {
          attributes: ["default", "placeholder", "label", "info", "visible_if"],
          required: []
        },
        image_picker: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        inline_richtext: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        link_list: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        liquid: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        metaobject: {
          attributes: ["metaobject_type", "default", "label", "info"],
          required: ["metaobject_type"]
        },
        metaobject_list: {
          attributes: ["metaobject_type", "limit", "label", "info"],
          required: ["metaobject_type"]
        },
        number: {
          attributes: [
            "placeholder",
            "default",
            "min",
            "max",
            "icon",
            "options",
            "label",
            "info",
            "visible_if"
          ],
          required: []
        },
        page: {
          attributes: ["default", "label", "info"],
          required: []
        },
        paragraph: {
          attributes: ["visible_if"],
          required: []
        },
        product: {
          attributes: ["default", "label", "info"],
          required: []
        },
        product_list: {
          attributes: ["limit", "label", "info"],
          required: []
        },
        radio: {
          attributes: ["default", "options", "label", "info", "visible_if"],
          required: ["options"]
        },
        range: {
          attributes: [
            "default",
            "min",
            "max",
            "step",
            "unit",
            "label",
            "info",
            "visible_if"
          ],
          required: ["default", "min", "max"]
        },
        richtext: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        select: {
          attributes: ["default", "options", "label", "info", "visible_if"],
          required: ["options"]
        },
        text: {
          attributes: ["default", "placeholder", "label", "info", "visible_if"],
          required: []
        },
        text_alignment: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        textarea: {
          attributes: ["default", "placeholder", "label", "info", "visible_if"],
          required: []
        },
        url: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        video: {
          attributes: ["default", "label", "info", "visible_if"],
          required: []
        },
        video_url: {
          attributes: [
            "placeholder",
            "accept",
            "default",
            "label",
            "info",
            "visible_if"
          ],
          required: ["accept"]
        }
      }
    };
  }
});

// lib/core.js
var require_core = __commonJS({
  "lib/core.js"(exports2, module2) {
    "use strict";
    var version = "1.0.0";
    var profile = require_profile();
    var types = Object.keys(profile.settings);
    var directives = "tag class limit max_blocks enabled_on disabled_on locales default preset presets".split(
      " "
    );
    var titleize = (x) => x.replace(/[-_]+/g, " ").replace(/\b\w/g, (c2) => c2.toUpperCase());
    var sidebar = (t) => ["header", "paragraph"].includes(t);
    var isTranslation = (v2) => typeof v2 === "string" && v2.startsWith("t:");
    var isVideoUrl = (v2) => /^https:\/\/([\w-]+\.)?(youtube\.com|youtu\.be|vimeo\.com)\//.test(v2);
    var attributes = (t) => Object.hasOwn(profile.settings, t) ? profile.settings[t].attributes : [];
    var messages = {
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
      S901: "Invalid field import."
    };
    function nearest(name, choices) {
      if (name.length > 90) return;
      let best, dist = Math.min(4, Math.ceil(name.length / 3) + 1);
      for (const x of choices) {
        if (Math.abs(x.length - name.length) >= dist) continue;
        let row = Array.from({ length: x.length + 1 }, (_, i) => i);
        for (let i = 0; i < name.length; i++) {
          let next = [i + 1];
          for (let j = 0; j < x.length; j++)
            next.push(
              Math.min(row[j + 1] + 1, next[j] + 1, row[j] + (name[i] !== x[j]))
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
      let quote = false, depth = 0, begin = 0, items = [];
      function emit(i) {
        let text = s.slice(begin, i).trim();
        if (text) items.push({ text, pos: s.indexOf(text, begin) });
        begin = i + 1;
      }
      for (let i = 0; i < s.length; i++) {
        let c2 = s[i];
        if (quote && c2 === "\\") {
          i++;
          continue;
        }
        if (c2 === '"') quote = !quote;
        if (quote) continue;
        if ("[{".includes(c2)) depth++;
        if ("]}".includes(c2)) depth--;
        if (!depth && (delimiter ? c2 === delimiter : /\s/.test(c2))) emit(i);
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
        if (!q && /\s/.test(s[i - 1]) && (s.startsWith("//", i) || s[i] === "#" && /\s/.test(s[i + 1])))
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
          const un = (v3) => v3.startsWith('"') ? JSON.parse(v3) : v3;
          if (k !== "options") return un(text);
          const [a, ...b] = parts(text, ":").map((x) => x.text);
          if (!a) throw Error("Empty option");
          const v2 = un(a);
          return { value: v2, label: b.length ? un(b.join(":")) : titleize(v2) };
        });
      }
      if (/^(true|false)$/.test(s)) return s === "true";
      if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
      return s;
    }
    var SectError = class extends Error {
      constructor(d) {
        super("line " + d.line + ": " + d.message);
        this.isSect = true;
        this.diagnostic = d;
      }
    };
    function analyze(source, options = {}) {
      const uri = options.uri || "input.sect", legacy = options.legacy ?? uri.endsWith(".sec");
      const diagnostics = [], symbols = [], references = [], dependencies = [], regions = [], origins = [], rows = [], namespaces = /* @__PURE__ */ new Map(), locations = /* @__PURE__ */ new Map(), used = /* @__PURE__ */ new Set();
      const files = /* @__PURE__ */ new Map([[uri, source]]);
      let total = source.length;
      const span = (start, end, file = uri) => ({ uri: file, start, end });
      function report(code, message, at = span(0, 1), severity = "error", fix, related) {
        if (diagnostics.length >= 200) return;
        let s = (files.get(at.uri) || "").slice(0, at.start);
        diagnostics.push({
          code,
          message,
          severity: options.strict && severity === "warning" ? "error" : severity,
          span: at,
          line: s.split("\n").length,
          column: at.start - s.lastIndexOf("\n"),
          ...fix !== void 0 ? { fixes: [{ span: at, text: fix }] } : {},
          ...related ? { related: [related] } : {}
        });
      }
      const warn = (code, msg, at, fix) => report(code, msg, at, "warning", fix);
      function unknown(code, what, name, choices, at) {
        const hint = nearest(name, choices);
        report(
          code,
          "Unknown " + what + ' "' + name + '".' + (hint ? ' Did you mean "' + hint + '"?' : ""),
          at,
          "error",
          hint
        );
      }
      function lines(text, file, ns = "", chain = []) {
        if (chain.length > 16 || rows.length > 3e4) {
          report("S901", "Import budget exceeded.");
          return;
        }
        let offset = 0, fence = "";
        for (const raw of text.split("\n")) {
          const line = raw.replace(/\r$/, ""), trim = line.trim(), start = offset + line.indexOf(trim), at = span(start, start + trim.length, file);
          const row = { line, trim, start, at, file, ns, offset };
          offset += raw.length + 1;
          if (ns && !/^(setting\s|#|\/\/|use\s|$)/.test(trim)) {
            report(
              "S901",
              "Partials only contain field declarations and imports.",
              at
            );
            continue;
          }
          const use = !fence && stripComment(trim).match(/^use\s+"([^"]+)"\s+as\s+(\w+)$/);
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
                  "Import cycle " + [...chain, file, child.uri].join(" \u2192 ")
                );
              total += child.text.length;
              if (total > 2e6)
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
            fence = trim.match(
              /^(?:(?:markup|javascript|stylesheet)\s+)?(`{3,})\w*$/
            )?.[1] || "";
          rows.push(row);
        }
      }
      lines(source, uri);
      let title = "", block = null, markup, customPresets = [], dirs = {}, blocks = [], settings = [], assets = [], lastLine = span(0, 1);
      const dirAt = {}, blockAt = /* @__PURE__ */ new Map(), meta = /* @__PURE__ */ new Map();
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
            void 0,
            meta.get(old).idAt
          );
        const attrs = {}, seen = /* @__PURE__ */ new Set();
        const obj = { idAt, at: r.at, attrs, block, source: r.file };
        meta.set(s, obj);
        arr.push(s);
        if (s.id)
          symbols.push({
            id: s.id,
            type: s.type,
            block: block?.type,
            span: idAt,
            label: s.label
          });
        for (let i = 0, ts = parts(rest); i < ts.length; i++) {
          let { text, pos } = ts[i], raw = text;
          if (ts[i + 1]?.text.startsWith("=") && !raw.includes("="))
            raw += ts[++i].text;
          if (raw.endsWith("=") && ts[i + 1]) raw += ts[++i].text;
          let eq = raw.indexOf("="), label = raw[0] === '"', k = label ? "label" : raw.slice(0, eq);
          const begin = r.start + base + pos, at = span(begin, begin + Math.max(1, k.length), r.file);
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
          let value = label ? raw : raw.slice(eq + 1), end = base + ts[i].pos + ts[i].text.length;
          attrs[k] = span(r.start + end - value.length, r.start + end, r.file);
          s[k] = decode(value, k);
        }
        const error = (k, msg) => report("S302", msg, attrs[k] || idAt);
        const t = s.type, d = s.default;
        if ("default" in s) {
          delete s.default;
          s.default = d;
        }
        if (t === "text_alignment" && d !== void 0 && !["left", "center", "right"].includes(d))
          error("default", "Use left, center or right.");
        if (t === "url" && typeof d === "string" && d && !d.startsWith("/") && !d.startsWith("shopify://"))
          error(
            "default",
            "Use a relative or shopify:// URL as a setting default."
          );
        for (const k of [
          "info",
          "placeholder",
          "label",
          "unit",
          "content",
          "metaobject_type",
          "visible_if"
        ])
          if (k in s && (typeof s[k] !== "string" || !s[k].trim()))
            error(k, k + " must be nonempty text.");
        if (t === "color" && "alpha" in s && typeof s.alpha !== "boolean")
          error("alpha", "Use alpha=true or alpha=false.");
        if (t === "number") {
          if ("min" in s && !Number.isFinite(s.min) || "max" in s && !Number.isFinite(s.max) || s.min > s.max || d < s.min || d > s.max)
            error("default", "Invalid numeric limits.");
          if (s.options && (!Array.isArray(s.options) || s.options.some((x) => !Number.isFinite(x?.value))))
            error("options", "Use JSON objects with numeric values.");
        }
        if (t === "range") {
          if (![s.min, s.max, s.step ?? 1, d].every(Number.isFinite) || s.min >= s.max || (s.step ?? 1) <= 0 || d < s.min || d > s.max || Math.abs(
            (d - s.min) / (s.step ?? 1) - Math.round((d - s.min) / (s.step ?? 1))
          ) > 1e-7 || (s.max - s.min) / (s.step ?? 1) > 100.000001)
            error(
              "default",
              "Range " + s.id + " needs numeric bounds and a default on a valid step (up to 101 positions)."
            );
        }
        if (["select", "radio"].includes(t)) {
          let a = s.options;
          if (!Array.isArray(a) || !a.length || a.some(
            (x) => !x || typeof x.value !== "string" || typeof x.label !== "string" || !x.label || Object.keys(x).some(
              (k) => ![
                "label",
                "value",
                ...t === "select" ? ["group"] : []
              ].includes(k)
            )
          ) || new Set(a.map((x) => x.value)).size !== a.length)
            error(
              "options",
              "Supply unique options=[left,right] with text labels."
            );
          else if (d !== void 0 && !a.some((x) => x.value === d))
            error("default", "Default must match an option string exactly.");
        }
        if (t === "video_url" && (!Array.isArray(s.accept) || !s.accept.length || new Set(s.accept).size !== s.accept.length || s.accept.some((x) => !["youtube", "vimeo"].includes(x))))
          error("accept", "Add accept=[youtube,vimeo] or a single provider.");
        if (t.startsWith("metaobject") && !s.metaobject_type)
          error("metaobject_type", 'Supply metaobject_type="definition".');
        if (s.limit !== void 0 && (!Number.isInteger(s.limit) || s.limit < 1 || s.limit > 50))
          error("limit", "Picker limit must be between 1 and 50.");
        if (t === "font_picker" && !d) error("default", "Choose a default font.");
        if (d !== void 0) {
          if (/^(image_picker|video|article|page|collection|product|blog|metaobject|.*_list)$/.test(
            t
          ) && t !== "link_list")
            error("default", "Remove the unsupported default for " + t + ".");
          else if (t === "checkbox" ? typeof d !== "boolean" : ["number", "range"].includes(t) ? !Number.isFinite(d) : typeof d !== "string")
            error(
              "default",
              "Check the default type for " + t + ". Quote string values."
            );
          if (t === "video_url" && !isVideoUrl(d) && !isTranslation(d))
            error("default", "Use a full YouTube or Vimeo URL.");
          if (t === "richtext" && !/^<(p|ul)(\s|>)/.test(d) && !isTranslation(d))
            error("default", "Wrap richtext in a paragraph or list.");
        }
        if (s.visible_if !== void 0 && /^(article|page|collection|product|blog|metaobject|.*_list)$/.test(t) && t !== "link_list")
          error("visible_if", "Unsupported condition on " + t);
      }
      function finish(at) {
        if (block && !legacy)
          report("S111", "Close " + block.type + " with endblock.", at);
        block = null;
      }
      for (let i = 0; i < rows.length; i++) {
        let r = rows[i], { at, trim } = r;
        if (!trim || /^(#|\/\/)/.test(trim)) continue;
        let s = stripComment(trim), m;
        lastLine = at;
        try {
          if (m = s.match(/^section\s+("(?:[^"\\]|\\.)+")$/)) {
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
              s.match(/^section:\s*".+"$/) ? s.replace(/^section:\s*/, "section ") : void 0
            );
            continue;
          }
          if (m = s.match(/^(markup|stylesheet|javascript)(?:\s+(.*))?$/)) {
            finish(at);
            let kind = m[1], opening = m[2] || rows[++i]?.trim || "", op = opening.match(/^(`{3,})([a-z]*)$/);
            if (!op || !{
              markup: ["", "html", "liquid"],
              stylesheet: ["", "css"],
              javascript: ["", "js", "javascript"]
            }[kind].includes(op[2])) {
              report("S102", "Invalid " + kind + " fence.", at);
              continue;
            }
            let j = i + 1;
            while (j < rows.length && rows[j].trim !== op[1]) j++;
            if (j === rows.length) {
              report("S102", "Close " + kind + " with " + op[1] + ".", at);
              break;
            }
            let start = rows[i + 1].offset, end = Math.max(
              start,
              rows[j].offset - (source[rows[j].offset - 2] === "\r" ? 2 : 1)
            ), body = source.slice(start, end);
            if (regions.some((x) => x.kind === kind))
              report("S110", "Only one " + kind + " block is allowed.", at);
            let area = { kind, start, end, body, at };
            regions.push(area);
            i = j;
            if (kind === "markup") markup = area;
            else assets.push(area);
            continue;
          }
          if (m = s.match(/^block\s+([A-Za-z_][\w-]*)\s+@theme$/)) {
            finish(at);
            if (blocks.some((x) => x.type === m[1]))
              report("S110", "Duplicate block name or type.", at);
            const b = { type: m[1] };
            blocks.push(b);
            blockAt.set(b, at);
            continue;
          }
          if (m = s.match(
            /^block\s+(@app|@theme|[A-Za-z_][\w-]*)(?:\s+("(?:[^"\\]|\\.)*"))?(?:\s+limit\s*=\s*(\d+))?$/
          )) {
            finish(at);
            const type = m[1], name = m[2] ? JSON.parse(m[2]) : titleize(type);
            if (blocks.some((x) => x.type === type || x.name && x.name === name))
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
          if (m = s.match(
            /^(?:setting\s+)?(header|paragraph)\s+("(?:[^"\\]|\\.)*")(.*)$/
          )) {
            setField(
              { type: m[1], content: JSON.parse(m[2]) },
              r,
              m[3],
              s.length - m[3].length
            );
            continue;
          }
          if (m = s.match(/^setting\s+([A-Za-z_][\w-]*)\s*:\s*(\w+)(.*)$/)) {
            const [, id, t, rest] = m;
            if (!types.includes(t)) {
              unknown(
                "S104",
                "setting type",
                t,
                types,
                loc(r, t, s.indexOf(":") + 1)
              );
              continue;
            }
            setField(
              sidebar(t) ? {
                type: t,
                content: rest.trim() ? JSON.parse(rest.trim()) : titleize(id)
              } : { type: t, id: r.ns + id, label: titleize(id) },
              r,
              sidebar(t) ? "" : rest,
              s.length - rest.length
            );
            continue;
          }
          if (m = s.match(/^preset\s+(\{.*\})$/)) {
            customPresets.push(JSON.parse(m[1]));
            continue;
          }
          if (m = s.match(/^([a-z_]+)\s*:\s*(.+)$/)) {
            let [, k, v2] = m;
            if (!directives.includes(k)) {
              unknown("S301", "directive", k, directives, loc(r, k));
              continue;
            }
            if (legacy && k === "limit") {
              warn(
                "S113",
                "Legacy limit means max_blocks. Review before migration.",
                loc(r, k)
              );
              k = "max_blocks";
            }
            if (k in dirs) report("S110", "Duplicate " + k + ".", at);
            dirAt[k] = at;
            dirs[k] = ["limit", "max_blocks"].includes(k) ? Number(v2) : /^[{"]/.test(v2) ? JSON.parse(v2) : v2;
            continue;
          }
          report(
            "S103",
            s.startsWith("setting") ? messages.S103 : "Unexpected statement. Check the declaration or fence.",
            at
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
      if (dirs.tag && !["article", "aside", "div", "footer", "header", "section"].includes(
        dirs.tag
      ))
        report("S302", "Invalid wrapper tag.", dirAt.tag);
      if ("limit" in dirs && ![1, 2].includes(dirs.limit))
        report("S302", "Section limit is 1 or 2.", dirAt.limit);
      if ("max_blocks" in dirs && (!Number.isInteger(dirs.max_blocks) || dirs.max_blocks < 1 || dirs.max_blocks > 50))
        report("S302", "max_blocks must be between 1 and 50.", dirAt.max_blocks);
      if (dirs.enabled_on && dirs.disabled_on)
        report("S302", "Choose enabled_on or disabled_on.", dirAt.disabled_on);
      for (let k of ["enabled_on", "disabled_on", "locales", "default"])
        if (k in dirs) {
          let v2 = dirs[k];
          if (!v2 || typeof v2 !== "object" || Array.isArray(v2) || k.endsWith("_on") && (!Object.keys(v2).length || Object.entries(v2).some(
            ([key, a]) => !["templates", "groups"].includes(key) || !Array.isArray(a) || !a.length || a.some((x) => typeof x !== "string")
          )))
            report("S302", "Invalid object for " + k, dirAt[k]);
        }
      const locals = blocks.filter((b) => b.settings), anyTheme = blocks.some((b) => b.type === "@theme"), theme = anyTheme || blocks.some((b) => !b.settings && !b.type.startsWith("@")), app = blocks.some((b) => b.type === "@app");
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
        "default"
      ])
        if (k in dirs) schema[k] = dirs[k];
      if ([!!dirs.preset, !!dirs.presets, !!customPresets.length].filter(Boolean).length > 1 || "presets" in dirs && dirs.presets !== "none")
        report("S601", "Choose one preset syntax.", dirAt.presets || dirAt.preset);
      if (dirs.presets !== "none")
        schema.presets = customPresets.length ? customPresets : [
          {
            name: title,
            ...dirs.preset ? {
              blocks: String(dirs.preset).split(/[\s,]+/).filter(Boolean).map((type) => ({ type }))
            } : {}
          }
        ];
      function presetBlocks(owner, at) {
        const { blocks: list, block_order: order } = owner;
        if (list === void 0) return [];
        if (!list || typeof list !== "object") {
          report("S601", "Preset blocks must be a list or an object.", at);
          return [];
        }
        if (order !== void 0 && (Array.isArray(list) || !Array.isArray(order) || order.some((id) => !Object.hasOwn(list, id))))
          report("S601", "block_order must list ids from the preset blocks.", at);
        const items = Object.values(list);
        for (const item of items) {
          if (!item || typeof item !== "object" || typeof item.type !== "string")
            report("S601", "Every preset block needs a type.", at);
          else presetBlocks(item, at);
        }
        return items.filter((x) => typeof x?.type === "string");
      }
      function validatePreset(p2, at) {
        if (!p2 || typeof p2 !== "object" || Object.keys(p2).some(
          (k) => !["name", "category", "settings", "blocks", "block_order"].includes(
            k
          )
        ) || !p2.name || typeof p2.name !== "string") {
          report("S601", "A preset needs a name and optional blocks.", at);
          return;
        }
        const placed = presetBlocks(p2, at).filter((x) => x.static !== true);
        function check(values, list) {
          if (values !== void 0 && (!values || typeof values !== "object" || Array.isArray(values)))
            report("S601", "Preset settings must be an object.", at);
          for (const [key, v2] of Object.entries(values || {})) {
            let s = list.find((x) => x.id === key);
            if (!s || ["text", "richtext", "textarea", "inline_richtext"].includes(
              s.type
            ) && typeof v2 !== "string" || s.type === "checkbox" && typeof v2 !== "boolean" || s.type === "range" && (!Number.isFinite(v2) || v2 < s.min || v2 > s.max) || Array.isArray(s.options) && !s.options.some((o) => o?.value === v2))
              report("S601", "Invalid preset setting " + key, at);
          }
        }
        check(p2.settings, settings);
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
        for (let p2 of schema.presets || [])
          validatePreset(p2, dirAt.preset || lastLine);
      const stack = [], staticTags = /* @__PURE__ */ new Set();
      let dynamic = false, hasRenderer = false, hasStaticBlock = false, hasRenderApp = false;
      function loop() {
        return stack.slice().reverse().find((x) => x.kind === "for" && x.blocks && !x.other);
      }
      let tooDeep = false;
      function open(frame) {
        if (stack.push(frame) <= 100) return;
        report("S112", "Liquid tags are nested too deeply.", frame.at);
        stack.length = 0;
        tooDeep = true;
      }
      function expression(code, offset, tag, base, owner, depth = 0) {
        if (tooDeep) return code;
        const at = (i2, n) => span(offset + i2, offset + i2 + n, owner?.file || uri);
        const clean = code.trim(), start = code.indexOf(clean), keyword = tag ? clean.split(/\s/)[0] : "";
        let iter = loop(), edits = [];
        if (tag) {
          if (!clean || keyword === "#" || keyword.startsWith("#")) return code;
          if (keyword === "schema" || keyword === "endschema")
            report(
              "S110",
              "Sect already generates the schema.",
              at(start, keyword.length)
            );
          if (keyword === "liquid" && depth > 4) {
            report("S112", "Liquid tags are nested too deeply.", at(start, 6));
            return code;
          }
          if (keyword === "liquid") {
            let n = offset + start + 6, commented = false;
            let out2 = code.slice(0, start + 6);
            for (const l of code.slice(start + 6).split("\n")) {
              const word = l.trim().split(/\s/)[0];
              if (word === "comment") commented = true;
              const result = commented ? l : expression(l, n, true, base + out2.length, owner, depth + 1);
              if (word === "endcomment") commented = false;
              n += l.length + 1;
              out2 += result + "\n";
            }
            return out2.slice(0, -1);
          }
          if (/^content_for\s+['"]blocks['"]/.test(clean)) hasRenderer = true;
          if (/^content_for\s+['"]block['"]/.test(clean)) hasStaticBlock = true;
          if (/^render\s+block\b/.test(clean)) hasRenderApp = true;
          if (keyword === "for") {
            const m = clean.match(/^for\s+(\w+)\s+in\s+([\w.@]+|(?=\())/);
            if (!m)
              report(
                "S112",
                "Expected for item in collection.",
                at(start, clean.length)
              );
            let isBlocks = !!m && ["blocks", "section.blocks"].includes(m[2]) && !stack.some((x) => x.alias === m[2]);
            if (isBlocks && m[2] === "blocks")
              edits.push([start + m[0].lastIndexOf("blocks"), 6, "section.blocks"]);
            open({
              kind: "for",
              alias: m?.[1],
              blocks: isBlocks,
              at: at(start, clean.length),
              attr: false
            });
          } else if ([
            "if",
            "unless",
            "case",
            "capture",
            "form",
            "paginate",
            "tablerow"
          ].includes(keyword)) {
            let narrow = iter && clean.match(/^if\s+(\w+)\.type\s*==\s*['"]([^'"]+)['"]/);
            open({
              kind: keyword,
              at: at(start, clean.length),
              iter,
              discr: iter && clean === "case " + iter.alias + ".type",
              type: narrow && narrow[1] === iter.alias ? narrow[2] : null
            });
          } else if (keyword.startsWith("end") && [
            "for",
            "if",
            "unless",
            "case",
            "capture",
            "form",
            "paginate",
            "tablerow"
          ].includes(keyword.slice(3))) {
            const frame = stack.pop();
            if (!frame || frame.kind !== keyword.slice(3))
              report("S112", "Unexpected " + keyword, at(start, keyword.length));
            if (frame?.blocks && !frame.attr && locals.length)
              warn(
                "S504",
                "Add {{ " + frame.alias + ".shopify_attributes }} to the local block wrapper.",
                frame.at
              );
          } else if (keyword === "when" && stack.at(-1)?.discr) {
            stack.at(-1).type = clean.match(/^when\s+['"]([^'"]+)['"]$/)?.[1];
          } else if (["else", "elsif"].includes(keyword) && stack.length) {
            stack.at(-1).type = null;
            stack.at(-1).other = true;
          }
        }
        let masked = "", q = "";
        for (let i2 = 0; i2 < code.length; i2++) {
          const c2 = code[i2];
          if (q) {
            if (c2 === q) q = "";
            masked += " ";
            continue;
          }
          if (c2 === '"' || c2 === "'") {
            q = c2;
            masked += " ";
            continue;
          }
          masked += c2;
        }
        if (/(^|[\s:,=(])@@?(?=$|[^@a-zA-Z_])/.test(masked) || /\|\s*$/.test(masked))
          report("S112", "Incomplete Liquid expression.", at(0, code.length));
        if (q) report("S112", "Close the Liquid string.", at(0, code.length));
        if (iter && masked.includes(iter.alias + ".shopify_attributes"))
          iter.attr = true;
        function resolve(id, blockRef, a, short) {
          const narrow = stack.slice().reverse().find((x) => x.iter === iter && x.type)?.type;
          const candidates = owner?.block ? [owner.block] : narrow ? locals.filter((b) => b.type === narrow) : locals;
          const list = blockRef ? candidates.flatMap((b) => b.settings) : settings;
          if (blockRef && !owner?.block && !iter) {
            report("S501", messages.S501, a);
            return;
          }
          let found = list.filter((s) => s.id === id);
          if (!found.length) {
            const alt = !blockRef && iter && candidates.some((b) => b.settings.some((s) => s.id === id));
            const hint = alt ? "@@" + id : nearest(id, list.map((s) => s.id).filter(Boolean));
            const suggestion = hint && (alt ? hint : (short ? blockRef ? "@@" : "@" : "") + hint);
            report(
              blockRef ? "S502" : "S201",
              "Unknown " + (blockRef ? "block" : "section") + " field " + id + "." + (hint ? " Try " + suggestion + "." : ""),
              a,
              "error",
              suggestion
            );
          } else {
            if (blockRef && candidates.length > found.length)
              warn(
                "S505",
                "Field " + id + " exists on only some block types. Check the block type.",
                a
              );
            for (let s of found) {
              used.add(s);
              references.push({
                id,
                span: a,
                block: meta.get(s).block?.type,
                short
              });
            }
          }
        }
        for (const m of masked.matchAll(
          /@@?[A-Za-z_]\w*(?:-\w+)*|\b\w+\.settings(?:\.[A-Za-z_][\w-]*|\[[^\]]{1,300}\])/g
        )) {
          let token = code.slice(m.index, m.index + m[0].length);
          if (token[0] !== "@") {
            let path2 = token.match(
              /^(\w+)\.settings(?:\.([\w-]+)|\[\s*(['"])(.*?)\3\s*\])$/
            );
            if (!path2) {
              dynamic = true;
              report(
                "S210",
                "Dynamic key requires manual verification.",
                at(m.index, token.length),
                "info"
              );
              continue;
            }
            if (path2[1] !== "section" && path2[1] !== iter?.alias && !(owner?.block && path2[1] === "block"))
              continue;
            let id2 = path2[2] || path2[4];
            resolve(
              id2,
              path2[1] !== "section",
              at(m.index + token.lastIndexOf(id2), id2.length),
              false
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
          if (/(?:[\w@]|(?<!\.)\.)$/.test(masked.slice(0, m.index)))
            report("S201", "Invalid field token " + token, a);
          if (blockRef && iter && stack.slice(stack.indexOf(iter) + 1).some((x) => x.alias === iter.alias))
            report("S501", "Loop alias is shadowed.", a);
          resolve(id, blockRef, a, true);
          edits.push([
            m.index,
            token.length,
            (blockRef ? iter?.alias || "block" : "section") + ".settings." + id
          ]);
        }
        const passed = "(?:section|" + (iter?.alias || "block") + ")";
        if (!owner && (/\b(?:section|block)\.settings\s*(?=$|[,|])/.test(masked) || RegExp("[:=]\\s*" + passed + "\\s*(?=$|[,|])").test(masked)))
          dynamic = true;
        let out = "", i = 0;
        for (let [j, n, v2] of edits.sort((a, b) => a[0] - b[0])) {
          if (!owner && j > i)
            origins.push({
              outStart: base + out.length,
              outEnd: base + out.length + j - i,
              source: at(i, j - i),
              copy: true
            });
          out += code.slice(i, j);
          if (!owner)
            origins.push({
              outStart: base + out.length,
              outEnd: base + out.length + v2.length,
              source: at(j, n)
            });
          out += v2;
          i = j + n;
        }
        if (!owner && i < code.length)
          origins.push({
            outStart: base + out.length,
            outEnd: base + out.length + code.length - i,
            source: at(i, code.length - i),
            copy: true
          });
        return out + code.slice(i);
      }
      for (let [s, m] of meta) {
        if (typeof s.visible_if === "string") {
          let test = s.visible_if.match(/^\{\{([\s\S]+)\}\}$/);
          if (!test || !test[1].trim() || /\{\{|\{%|\}\}|\b(product|request|shop|customer)\./.test(test[1]))
            report(
              "S302",
              'Expected a settings condition such as "{{ @show }}".',
              m.attrs.visible_if
            );
          else
            s.visible_if = "{{" + expression(test[1], m.attrs.visible_if.start + 3, false, 0, m) + "}}";
        }
      }
      let liquid = "";
      function copy(area, i, j) {
        if (i >= j) return;
        origins.push({
          outStart: liquid.length,
          outEnd: liquid.length + j - i,
          source: span(area.start + i, area.start + j),
          copy: true
        });
        liquid += area.body.slice(i, j);
      }
      function staticCheck(kind, body, a) {
        if (staticTags.has(kind)) report("S701", "Duplicate " + kind + " tag.", a);
        staticTags.add(kind);
        if (/\{[{%]/.test(body)) report("S701", messages.S701, a);
      }
      if (markup) {
        let { body, start } = markup, pos = 0;
        const open2 = /\{[{%]/g;
        while (pos < body.length) {
          open2.lastIndex = pos;
          let m = open2.exec(body), i = m?.index ?? body.length;
          let text = body.slice(pos, i);
          for (const b of text.matchAll(/(?:^|>)\s*(@\w+)(?=\s*<|\s*$)/g)) {
            if (settings.some((s) => s.id === b[1].slice(1))) {
              const j2 = start + pos + b.index + b[0].indexOf("@");
              warn(
                "S202",
                messages.S202,
                span(j2, j2 + b[1].length),
                "{{ " + b[1] + " }}"
              );
            }
          }
          copy(markup, pos, i);
          if (!m) break;
          let tag = m[0] === "{%", end = tag ? "%}" : "}}", from = i + 2 + (body[i + 2] === "-" ? 1 : 0), j = body.indexOf(end, from);
          if (j < 0) {
            report("S112", "Missing " + end, span(start + i, start + i + 2));
            break;
          }
          let to = j - (body[j - 1] === "-" ? 1 : 0), code = body.slice(from, to), name = code.trim().split(/\s/)[0];
          if (tag && ["raw", "comment", "doc", "stylesheet", "javascript"].includes(name)) {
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
                span(start + i, start + j)
              );
            pos = re.lastIndex;
            copy(markup, i, pos);
            continue;
          }
          if (!code.trim())
            report(
              "S112",
              "Empty Liquid expression.",
              span(start + i, start + j + 2)
            );
          copy(markup, i, from);
          liquid += expression(code, start + from, tag, liquid.length);
          copy(markup, to, j + 2);
          pos = j + 2;
        }
      }
      for (let frame of stack) report("S112", "Missing end" + frame.kind, frame.at);
      if (theme && !hasRenderer && !hasStaticBlock || hasRenderer && (!theme && !app || locals.length))
        report(
          "S503",
          "Match content_for blocks to the theme block schema.",
          markup?.at
        );
      if (app && !hasRenderer && !hasRenderApp)
        warn(
          "S504",
          "Render app blocks with render block or content_for.",
          markup?.at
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
        const head = "{% comment %}Generated by Sect from " + uri.replace(/[^\w.\/-]/g, "_") + ". Edit the source.{% endcomment %}";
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
        const start = liquid.length, m = meta.get(x), a = m?.at || locations.get(pointer) || parent || lastLine;
        if (x && typeof x === "object") {
          let arr = Array.isArray(x), keys = Object.keys(x);
          liquid += arr ? "[" : "{";
          keys.forEach((k, i) => {
            liquid += (i ? "," : "") + "\n" + indent + "  " + (arr ? "" : JSON.stringify(k) + ": ");
            emit(
              x[k],
              pointer + "/" + k,
              indent + "  ",
              m ? k === "id" ? m.idAt : m.attrs[k] || a : a
            );
          });
          if (keys.length) liquid += "\n" + indent;
          liquid += arr ? "]" : "}";
        } else liquid += JSON.stringify(x);
        origins.push({
          outStart: start,
          outEnd: liquid.length,
          source: a,
          pointer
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
        markup: markup?.body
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
        ...ok ? { artifact: { schema, liquid, origins } } : {}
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
        diagnostics: r.diagnostics
      };
    }
    function parse(src) {
      return compile(src).doc;
    }
    function lint(doc) {
      return (doc.diagnostics || []).filter((d) => d.severity === "warning").map((d) => d.message);
    }
    function originAt(origins, i) {
      const m = origins.find((o) => o.outStart <= i && o.outEnd > i);
      if (!m) return;
      const s = m.source;
      return m.copy ? {
        ...s,
        start: s.start + i - m.outStart,
        end: s.start + i - m.outStart + 1
      } : s;
    }
    module2.exports = {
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
      SectError
    };
  }
});

// lib/project.js
var require_project = __commonJS({
  "lib/project.js"(exports2, module2) {
    "use strict";
    var fs = require("node:fs");
    var path2 = require("node:path");
    var crypto = require("node:crypto");
    var core = require_core();
    var read = (f) => fs.readFileSync(f, "utf8");
    var hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
    var slash = (s) => s.split(path2.sep).join("/");
    var fail = (msg, status = 2) => {
      throw Object.assign(Error(msg), { status });
    };
    var rel = (root, f) => slash(path2.relative(root, f));
    var inside = (root, f) => {
      let r = path2.relative(root, f);
      return !path2.isAbsolute(r) && r !== ".." && !r.startsWith(".." + path2.sep);
    };
    function stat(f) {
      try {
        return fs.lstatSync(f);
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
      }
    }
    function safe(f, root) {
      let d = path2.resolve(f);
      const top = root && inside(root, d) ? path2.resolve(root) : path2.dirname(d);
      while (d !== top && d !== path2.dirname(d)) {
        if (stat(d)?.isSymbolicLink()) fail("Refusing symbolic link " + d);
        d = path2.dirname(d);
      }
      return f;
    }
    function locate(root, f) {
      const target = path2.resolve(f);
      if (inside(root, target)) return target;
      try {
        const real = path2.join(
          fs.realpathSync(path2.dirname(target)),
          path2.basename(target)
        );
        const base = fs.realpathSync(root);
        if (inside(base, real)) return path2.join(root, path2.relative(base, real));
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
      }
      return target;
    }
    var pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
    function replace(from, to) {
      for (let attempt = 1; ; attempt++) {
        try {
          return fs.renameSync(from, to);
        } catch (e) {
          if (!["EPERM", "EACCES", "EBUSY"].includes(e.code) || attempt > 5)
            throw e;
          pause(attempt * 15);
        }
      }
    }
    function atomic(f, bytes, root) {
      safe(f, root);
      fs.mkdirSync(path2.dirname(f), { recursive: true });
      const tmp = path2.join(
        path2.dirname(f),
        ".sect-" + crypto.randomUUID() + ".tmp"
      );
      try {
        fs.writeFileSync(tmp, bytes, { flag: "wx" });
        replace(tmp, f);
      } finally {
        fs.rmSync(tmp, { force: true });
      }
    }
    function lockOwnerAlive(lock) {
      const pid = Number(read(lock));
      if (!Number.isInteger(pid) || pid < 1) return false;
      try {
        process.kill(pid, 0);
        return true;
      } catch (e) {
        return e.code === "EPERM";
      }
    }
    function acquire(lock) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
        } catch (e) {
          if (e.code !== "EEXIST") throw e;
          if (attempt || lockOwnerAlive(lock)) break;
          fs.rmSync(lock, { force: true });
        }
      }
      fail("Sect writer busy. Retry after the active build.", 3);
    }
    function config(cwd) {
      let d = path2.resolve(cwd);
      while (true) {
        let file = path2.join(d, "sect.config.json");
        if (stat(file)) {
          let c2;
          try {
            c2 = JSON.parse(read(safe(file)));
          } catch (e) {
            fail("Invalid config: " + e.message);
          }
          for (let k of Object.keys(c2))
            if (![
              "languageVersion",
              "source",
              "themeRoot",
              "outputs",
              "header",
              "watch",
              "extensions",
              "legacy",
              "writeOn",
              "schemaProfile"
            ].includes(k))
              fail("Unknown config key " + k);
          let source = path2.resolve(d, c2.source || "src/sections"), theme = path2.resolve(d, c2.themeRoot || "theme");
          if (c2.languageVersion && !["2", 2].includes(c2.languageVersion))
            fail("Use languageVersion 2.");
          if (!inside(d, source) || !inside(d, theme))
            fail("Configured paths must stay in the project.");
          return {
            root: d,
            source,
            theme,
            out: path2.join(theme, "sections"),
            config: c2
          };
        }
        if (d === path2.dirname(d)) break;
        d = path2.dirname(d);
      }
      return { root: path2.resolve(cwd), source: path2.resolve(cwd), config: {} };
    }
    function scan(dir, filter = /\.sect?$/) {
      let files = [];
      for (let e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name.startsWith(".") || e.name === "node_modules" || e.isSymbolicLink())
          continue;
        const p2 = path2.join(dir, e.name);
        if (e.isDirectory()) files.push(...scan(p2, filter));
        else if (e.isFile() && filter.test(e.name)) files.push(p2);
      }
      return files.sort();
    }
    function resolver(root) {
      return (spec, from) => {
        const uri = path2.resolve(path2.dirname(from), spec);
        if (!inside(root, uri) || !spec.endsWith(".fields") || path2.isAbsolute(spec))
          fail("Only relative .fields imports inside the project are allowed.");
        if (!stat(safe(uri, root))?.isFile() || stat(uri).size > 512e3)
          fail("Invalid partial " + spec);
        return { uri, text: read(uri) };
      };
    }
    function inputFiles(p2, opt) {
      const target = locate(p2.root, opt.input || p2.source);
      if (!stat(safe(target, p2.root))) fail("Source missing: " + target, 3);
      const d = fs.statSync(target);
      if (d.isDirectory()) {
        if (opt.o || opt.stdout)
          fail("A directory requires --out-dir, not -o or --stdout.");
        return scan(target);
      }
      if (!/\.sect?$/.test(target)) fail("Expected .sec or .sect.");
      return [target];
    }
    function plan(p2, opt = {}, cache = /* @__PURE__ */ new Map()) {
      const files = inputFiles(p2, opt), seen = /* @__PURE__ */ new Map(), jobs = [];
      if (!files.length) fail("No section sources found.");
      let known;
      const sourceSet = new Set(files.map((f) => f.toLowerCase()));
      for (const file of files) {
        const src = read(file), isLegacy = file.endsWith(".sec");
        const key = hash(src + JSON.stringify([opt.strict, p2.config]));
        let prev = cache.get(file), res;
        if (prev?.key === key && prev.res.ok && prev.deps.every(([f, h]) => stat(safe(f, p2.root)) && hash(read(f)) === h))
          res = prev.res;
        else {
          const deps = [];
          res = core.analyze(src, {
            uri: file,
            legacy: isLegacy,
            strict: opt.strict,
            resolve: (s, from) => {
              const v2 = resolver(p2.root)(s, from);
              deps.push([v2.uri, hash(v2.text)]);
              return v2;
            }
          });
          cache.set(file, { res, key, deps });
        }
        let base = path2.basename(file, path2.extname(file)), slug = res.doc.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const dir = locate(p2.root, opt.outDir || p2.out || path2.dirname(file));
        let name = p2.config.outputs?.[rel(p2.source, file)];
        if (!name && isLegacy && !opt.stdout && !opt.o) {
          known ??= manifest(p2);
          const prior = Object.keys(known).find(
            (k) => known[k].source === rel(p2.root, file) && path2.dirname(path2.resolve(p2.root, k)) === dir
          );
          if (prior) name = path2.basename(prior);
        }
        name ||= (isLegacy && slug ? slug : base) + ".liquid";
        if (!opt.o && !opt.stdout && !/^[\w.-]+\.liquid$/.test(name))
          fail("Set a safe output filename for " + base);
        const dest = opt.o ? locate(p2.root, opt.o) : path2.join(dir, name);
        if (!opt.stdout) {
          if (sourceSet.has(dest.toLowerCase()) || !dest.endsWith(".liquid"))
            fail("S401 " + core.messages.S401);
          if (p2.out && !inside(p2.out, dest))
            fail("Output outside theme sections: " + dest);
          safe(dest, p2.root);
          const info = stat(dest);
          if (info && (!info.isFile() || info.nlink > 1))
            fail("Unsafe destination: " + dest);
          const norm = dest.normalize("NFC").toLowerCase();
          if (seen.has(norm))
            fail(
              "S402 " + seen.get(norm) + " and " + file + " both target " + dest
            );
          seen.set(norm, file);
        }
        let content = res.artifact?.liquid;
        if (p2.config.header && content) {
          const header = "{% comment %}Generated by Sect from " + rel(p2.root, file).replace(/[^\w.\/-]/g, "_") + ". Edit the source.{% endcomment %}";
          content = header + content;
        }
        jobs.push({
          file,
          dest,
          src,
          res,
          content,
          deps: cache.get(file).deps,
          delta: (content?.length || 0) - (res.artifact?.liquid.length || 0)
        });
      }
      return jobs;
    }
    function manifest(p2) {
      const state = safe(path2.join(p2.root, ".sect", "outputs.json"), p2.root);
      return stat(state) ? JSON.parse(read(state)) : {};
    }
    function commit(p2, jobs, { adopt = false, force = false } = {}) {
      if (jobs.some((j) => !j.res.ok)) fail("Invalid source.", 1);
      const state = safe(path2.join(p2.root, ".sect"), p2.root), lock = path2.join(state, "writer.lock");
      fs.mkdirSync(state, { recursive: true });
      acquire(lock);
      try {
        const data = manifest(p2), file = path2.join(state, "outputs.json");
        for (let j of jobs) {
          const key = rel(p2.root, j.dest), old = data[key], info = stat(safe(j.dest, p2.root));
          if (info && (!info.isFile() || info.nlink > 1))
            fail("Unsafe destination: " + j.dest);
          const current = info ? hash(read(j.dest)) : null, same = current === hash(j.content), untouched = !!old && old.hash === current;
          if (adopt && !same)
            fail("Only identical existing outputs can be adopted.", 1);
          if (old && old.source !== rel(p2.root, j.file) && stat(path2.resolve(p2.root, old.source)))
            fail("S402 " + key + " belongs to " + old.source);
          if (info && !same && !untouched && !force)
            throw Object.assign(
              Error("S403 " + core.messages.S403 + " " + j.dest),
              { status: 1, code: "S403", dest: j.dest }
            );
          j.prev = current;
        }
        for (const j of jobs) {
          if (read(j.file) !== j.src || j.deps.some(([file2, h]) => hash(read(safe(file2, p2.root))) !== h))
            fail("Newer source exists. Retry.", 1);
          const key = rel(p2.root, j.dest), next = hash(j.content);
          j.changed = j.prev !== next;
          if (!adopt && !j.changed && data[key]?.sourceHash === hash(j.src + JSON.stringify(j.deps)) && stat(safe(path2.resolve(p2.root, data[key].map), p2.root)))
            continue;
          if ((stat(safe(j.dest, p2.root)) ? hash(read(j.dest)) : null) !== j.prev)
            fail("S403 Output changed during build.", 1);
          const map = path2.join(state, "maps", hash(key) + ".json");
          const origins = j.res.artifact.origins.map((o) => ({
            ...o,
            outStart: o.outStart + j.delta,
            outEnd: o.outEnd + j.delta,
            source: { ...o.source, uri: rel(p2.root, o.source.uri) }
          }));
          atomic(map, JSON.stringify({ file: key, hash: next, origins }), p2.root);
          if (j.changed) atomic(j.dest, j.content, p2.root);
          data[key] = {
            source: rel(p2.root, j.file),
            hash: next,
            sourceHash: hash(j.src + JSON.stringify(j.deps)),
            map: rel(p2.root, map)
          };
          atomic(file, JSON.stringify(data, null, 2) + "\n", p2.root);
        }
      } finally {
        fs.unlinkSync(lock);
      }
    }
    function watch(p2, opt, callback) {
      let stamp = "", cache = /* @__PURE__ */ new Map(), busy = false, lastError = "";
      function signature(file) {
        let st = stat(safe(file, p2.root));
        if (!st) return "gone";
        return opt.poll ? hash(read(file)) : [st.ino, st.size, st.mtimeMs, st.ctimeMs].join(":");
      }
      function tick() {
        if (busy) return;
        busy = true;
        try {
          const current = config(p2.root);
          const files = inputFiles(current, opt);
          const sig = hash(
            JSON.stringify(current) + files.map((f) => f + signature(f)).join("|") + [...cache.values()].flatMap((x) => x.res.dependencies).map(signature).join("|") + (![...cache.values()].every((x) => x.res.ok) ? scan(current.source, /\.fields$/).map((f) => f + hash(read(f))).join("") : "")
          );
          if (stamp === sig) return;
          stamp = sig;
          if (!files.length) {
            callback("No sources. Retaining last output.", []);
            return;
          }
          for (let old of cache.keys()) if (!files.includes(old)) cache.delete(old);
          const jobs = plan(current, opt, cache);
          lastError = "";
          if (jobs.every((j) => j.res.ok)) commit(current, jobs);
          callback(null, jobs);
        } catch (e) {
          if (e.message.includes("busy") || e.message.includes("Newer source"))
            stamp = "";
          if (e.message !== lastError) callback(e.message, []);
          lastError = e.message;
        } finally {
          busy = false;
        }
      }
      tick();
      let interval = setInterval(
        tick,
        opt.poll ? 175 : Math.max(40, Number(p2.config.watch?.debounceMs) || 85)
      );
      return () => clearInterval(interval);
    }
    module2.exports = {
      read,
      hash,
      fail,
      inside,
      rel,
      stat,
      safe,
      atomic,
      config,
      scan,
      resolver,
      plan,
      manifest,
      commit,
      watch
    };
  }
});

// lib/util.js
var require_util = __commonJS({
  "lib/util.js"(exports2, module2) {
    var { analyze } = require_core();
    function format2(src) {
      let fence = "", indent = "", rows = src.split("\n").map((l) => {
        if (fence) {
          if (l.trim() === fence) fence = "";
          return l;
        }
        let s = l.trim();
        fence = s.match(
          /^(?:(?:markup|stylesheet|javascript)\s+)?(`{3,})\w*$/
        )?.[1];
        if (/^(?:endblock|block|markup|stylesheet|javascript)\b/.test(s))
          indent = "";
        let line = (s ? indent : "") + s.replace(/^setting\s+(\w+)\s*:\s*/, "setting $1 : ");
        if (/^block\s+\w/.test(s)) indent = "  ";
        return line;
      });
      return rows.join("\n").trimEnd() + "\n";
    }
    function canonical(x) {
      return JSON.stringify(
        x,
        (_, v2) => v2 && typeof v2 === "object" && !Array.isArray(v2) ? Object.fromEntries(
          Object.keys(v2).sort().map((k) => [k, v2[k]])
        ) : v2
      );
    }
    function schemaOf(text) {
      if ([...text.matchAll(/{%-?\s{0,99}schema\s{0,99}-?%}/g)].length !== 1)
        throw Error("Expected one schema");
      let m = [
        ...text.matchAll(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/g)
      ];
      if (m.length !== 1) throw Error("Expected one schema");
      return JSON.parse(m[0][1]);
    }
    var isReference = (b) => Object.keys(b).join() === "type";
    function withSettings({ presets, ...schema }) {
      return {
        ...schema,
        ...presets?.length && { presets },
        settings: schema.settings || [],
        ...schema.blocks && {
          blocks: schema.blocks.map(
            (b) => isReference(b) ? b : { ...b, settings: b.settings || [] }
          )
        }
      };
    }
    function importLiquid(text) {
      const s = schemaOf(text), q = JSON.stringify;
      const raw = text.split(/{%-?\s*schema\s*-?%}/)[1].split(/{%-?\s*endschema\s*-?%}/)[0];
      const levels = [];
      for (let m of raw.matchAll(/"(?:[^"\\]|\\.)*"|[{}]/g)) {
        if (m[0] === "{") levels.push(/* @__PURE__ */ new Set());
        else if (m[0] === "}") levels.pop();
        else if (raw.slice(m.index + m[0].length).trimStart().startsWith(":")) {
          let k = JSON.parse(m[0]);
          if (levels.at(-1).has(k)) throw Error("Duplicate schema key " + k);
          levels.at(-1).add(k);
        }
      }
      if (!text.match(/{%-?\s*endschema\s*-?%}\s*$/))
        throw Error("Only trailing section schemas can round-trip.");
      const original = text.slice(0, text.search(/{%-?\s*schema\s*-?%}/)).replace(/\n\n$/, "");
      let rows = ["section " + q(s.name)];
      for (let k of [
        "class",
        "tag",
        "limit",
        "max_blocks",
        "locales",
        "enabled_on",
        "disabled_on",
        "default"
      ])
        if (k in s) rows.push(k + ": " + q(s[k]));
      function field(f) {
        let { type, id, label, content, ...rest } = f;
        rows.push(
          (id ? "setting " + id + " : " + type + " " + q(label) : type + " " + q(content)) + Object.entries(rest).map(([k, v2]) => " " + k + "=" + q(v2)).join("")
        );
      }
      s.settings?.forEach(field);
      for (let b of s.blocks || []) {
        if (b.type.startsWith("@")) rows.push("block " + b.type);
        else if (isReference(b)) rows.push("block " + b.type + " @theme");
        else {
          rows.push(
            "block " + b.type + " " + q(b.name) + (b.limit ? " limit=" + b.limit : "")
          );
          b.settings?.forEach(field);
          rows.push("endblock");
        }
      }
      if (!s.presets?.length) rows.push("presets: none");
      else s.presets.forEach((p2) => rows.push("preset " + q(p2)));
      rows.push("markup ```", original, "```", "");
      let src = rows.join("\n"), res = analyze(src);
      if (!res.ok || canonical(withSettings(s)) !== canonical(res.artifact.schema) || !res.artifact.liquid.startsWith(original + "\n\n{% schema %}"))
        throw Error(
          "Conversion could lose data. Kept original. " + res.diagnostics.map((d) => d.message).join(" ")
        );
      return src;
    }
    function diff(a, b) {
      let changes = [];
      function fields(aa, bb, prefix) {
        for (let x of aa || []) {
          if (!x.id) continue;
          const y = bb?.find((y2) => y2.id === x.id), key = prefix + x.id;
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
        let y = b.blocks?.find((b2) => b2.type === x.type);
        if (!y) changes.push("Removed block " + x.type);
        else fields(x.settings, y.settings, x.type + ".");
      }
      return changes;
    }
    module2.exports = { format: format2, importLiquid, diff, schemaOf };
  }
});

// vscode/extension.js
var v = require("vscode");
var path = require("node:path");
var c = require_core();
var p = require_project();
var { format } = require_util();
function activate(context) {
  const { workspace: w, window: win, languages: l, commands: cmd } = v, select = { language: "sect", scheme: "file" };
  const problems = l.createDiagnosticCollection("sect"), change = new v.EventEmitter(), cache = /* @__PURE__ */ new Map(), views = /* @__PURE__ */ new Map();
  const add = (...x) => context.subscriptions.push(...x);
  const is = (d) => d?.languageId === "sect" && d.uri.scheme === "file";
  const range = (doc, a) => new v.Range(doc.positionAt(a.start), doc.positionAt(a.end));
  const conf = (d) => w.getConfiguration("sect", d.uri);
  const key = (d) => d.uri.toString();
  function project(d) {
    const home = w.getWorkspaceFolder(d.uri)?.uri.fsPath || path.dirname(d.fileName);
    let root = p.config(home);
    if (!root.out) {
      let dir = conf(d).get("outDir", "sections");
      root.out = path.resolve(home, dir);
      if (!p.inside(home, root.out))
        throw Error("Output is outside the workspace.");
    }
    return root;
  }
  function refresh(d) {
    if (!is(d)) return;
    const old = cache.get(key(d));
    let res;
    try {
      res = c.analyze(d.getText(), {
        uri: d.fileName,
        resolve: p.resolver(project(d).root),
        revision: d.version
      });
    } catch (e) {
      problems.set(d.uri, [new v.Diagnostic(d.lineAt(0).range, e.message)]);
      return;
    }
    const good = res.artifact || old?.good;
    cache.set(key(d), { res, good, doc: d });
    problems.set(
      d.uri,
      res.diagnostics.map((x) => {
        let issue = new v.Diagnostic(
          x.span.uri === d.fileName ? range(d, x.span) : d.lineAt(0).range,
          x.message,
          {
            error: v.DiagnosticSeverity.Error,
            warning: v.DiagnosticSeverity.Warning,
            info: v.DiagnosticSeverity.Information
          }[x.severity]
        );
        issue.source = "Sect";
        issue.code = x.code;
        return issue;
      })
    );
    for (let [k, value] of views)
      if (value.doc === d) change.fire(v.Uri.parse(k));
    return res;
  }
  const get = (d) => cache.get(key(d))?.res || refresh(d);
  function build(d, force = false) {
    if (!is(d) || !w.isTrusted) return;
    try {
      if (d.isDirty)
        return win.showWarningMessage("Save the source before writing Liquid.");
      const pr = project(d), jobs = p.plan(pr, { input: d.fileName });
      refresh(d);
      if (!jobs[0].res.ok)
        return win.setStatusBarMessage(
          "$(error) Sect: errors found, output unchanged",
          4e3
        );
      p.commit(pr, jobs, { force });
      win.setStatusBarMessage(
        "$(check) Sect: wrote " + w.asRelativePath(jobs[0].dest),
        3e3
      );
    } catch (e) {
      if (e.code === "S403") return resolveConflict(d, e.dest);
      win.showErrorMessage("Sect: " + e.message);
    }
  }
  async function resolveConflict(d, dest) {
    const file = w.asRelativePath(dest), choice = await win.showWarningMessage(
      `Sect: ${file} was not written by Sect, or was edited since the last build.`,
      "Compare",
      "Replace"
    );
    if (choice === "Replace") return build(d, true);
    if (choice !== "Compare") return;
    await cmd.executeCommand(
      "vscode.diff",
      v.Uri.file(dest),
      track(d, "liquid"),
      `${path.basename(dest)}: current file and Sect output`
    );
  }
  function track(d, mode) {
    const uri = d.uri.with({
      scheme: "sect-preview",
      path: d.uri.path + "." + mode,
      query: mode
    });
    views.set(uri.toString(), { doc: d, mode });
    return uri;
  }
  async function show(mode) {
    const editor = win.activeTextEditor, d = editor?.document;
    if (!is(d)) return;
    const i = d.offsetAt(editor.selection.active), r = get(d);
    let virtual = await w.openTextDocument(track(d, mode));
    if (mode === "liquid" && virtual.languageId === "plaintext" && !(await v.languages.getLanguages()).includes("liquid"))
      virtual = await v.languages.setTextDocumentLanguage(virtual, "html");
    const e = await win.showTextDocument(virtual, {
      viewColumn: v.ViewColumn.Beside,
      preserveFocus: true,
      preview: true
    });
    const o = r?.artifact?.origins.find(
      (x) => x.source.uri === d.fileName && x.source.start <= i && x.source.end > i
    );
    if (o && mode === "liquid") {
      let a = virtual.positionAt(o.outStart);
      e.selection = new v.Selection(a, a);
      e.revealRange(e.selection);
    }
  }
  add(
    problems,
    change,
    w.registerTextDocumentContentProvider("sect-preview", {
      onDidChange: change.event,
      provideTextDocumentContent(uri) {
        let view = views.get(uri.toString());
        if (!view) return "";
        let state = cache.get(key(view.doc));
        if (!state?.good) return "Waiting for a valid section.";
        let text = view.mode === "schema" ? JSON.stringify(state.good.schema, null, 2) : state.good.liquid;
        return state.res.ok ? text : "Last valid output. Fix the source errors to update it.\n" + text;
      }
    }),
    cmd.registerCommand(
      "sect.build",
      () => build(win.activeTextEditor?.document)
    ),
    cmd.registerCommand("sect.preview", () => show("liquid")),
    cmd.registerCommand("sect.schema", () => show("schema")),
    cmd.registerCommand("sect.origin", async () => {
      let ed = win.activeTextEditor, view = ed && views.get(key(ed.document));
      if (!view || view.mode !== "liquid") return;
      let r = get(view.doc);
      if (!r?.ok) return;
      let a = c.originAt(
        r.artifact.origins,
        ed.document.offsetAt(ed.selection.active)
      );
      if (a) {
        let d = await w.openTextDocument(v.Uri.file(a.uri));
        await win.showTextDocument(d, {
          viewColumn: v.ViewColumn.One,
          selection: range(d, a)
        });
      }
    }),
    w.onDidOpenTextDocument(refresh),
    w.onDidChangeTextDocument((e) => refresh(e.document)),
    w.onDidSaveTextDocument((d) => {
      if (d.fileName.endsWith(".fields"))
        for (let other of w.textDocuments) {
          if (is(other) && get(other)?.dependencies.includes(d.fileName)) {
            refresh(other);
            if (!other.isDirty && conf(other).get("buildOnSave", true))
              build(other);
          }
        }
      if (is(d) && conf(d).get("buildOnSave", true)) build(d);
    }),
    w.onDidCloseTextDocument((d) => {
      problems.delete(d.uri);
      cache.delete(key(d));
      if (!w.textDocuments.some((x) => key(x) === key(d))) views.delete(key(d));
      for (let [k, a] of views) if (a.doc === d) views.delete(k);
    })
  );
  function inFence(d, line) {
    let fence = "";
    for (let i = 0; i < line; i++) {
      const text = d.lineAt(i).text.trim();
      if (fence) {
        if (text === fence) fence = "";
      } else
        fence = text.match(
          /^(?:(?:markup|stylesheet|javascript)\s+)?(`{3,})\w*$/
        )?.[1] || "";
    }
    return !!fence;
  }
  const insideQuotes = (text) => (text.replace(/\\./g, "").match(/"/g) || []).length % 2 === 1;
  function symbol(d, pos) {
    const r = get(d), i = d.offsetAt(pos);
    return [...r?.symbols || [], ...r?.references || []].find(
      (x) => x.span.uri === d.fileName && x.span.start <= i && x.span.end >= i
    );
  }
  function matches(d, pos) {
    const x = symbol(d, pos), r = get(d);
    if (!x) return [];
    return [...r.symbols, ...r.references].filter(
      (a) => a.id === x.id && a.block === x.block && a.span.uri === d.fileName
    );
  }
  add(
    l.registerCompletionItemProvider(
      select,
      {
        provideCompletionItems(d, pos) {
          const before = d.lineAt(pos.line).text.slice(0, pos.character), typed = before.match(/[\w-]*$/)[0], field = before.match(/(@@?)[\w-]*$/), setting = before.match(/^\s*setting\s+[\w-]+\s*:\s*(\w*)(\s+)?/);
          let kind = v.CompletionItemKind.Keyword, options = [];
          if (field) {
            kind = v.CompletionItemKind.Field;
            options = (get(d)?.symbols || []).filter((s) => !!s.block === (field[1] === "@@")).map((s) => s.id);
          } else if (inFence(d, pos.line)) return [];
          else if (setting?.[2]) {
            kind = v.CompletionItemKind.Property;
            if (/\s[\w-]*$/.test(before) && !insideQuotes(before))
              options = c.attributes(setting[1]).map((x) => x + "=");
          } else if (setting) {
            kind = v.CompletionItemKind.TypeParameter;
            options = c.types;
          } else if (/^\s*\w*$/.test(before))
            options = [
              "section",
              "block",
              "setting",
              "endblock",
              "markup",
              "stylesheet",
              "javascript",
              "header",
              "paragraph",
              "preset",
              ...c.directives.map((x) => x + ":")
            ];
          const area = new v.Range(
            new v.Position(pos.line, pos.character - typed.length),
            pos
          );
          return [...new Set(options)].map((label) => {
            const item = new v.CompletionItem(label, kind);
            item.range = area;
            return item;
          });
        }
      },
      "@",
      ":",
      " "
    ),
    l.registerHoverProvider(select, {
      provideHover(d, pos) {
        let x = matches(d, pos)[0];
        if (x)
          return new v.Hover(
            [
              x.id + ": " + x.type,
              x.label,
              x.block ? "Block " + x.block : "Section field"
            ].filter(Boolean).map((s) => new v.MarkdownString().appendText(s))
          );
      }
    }),
    l.registerDefinitionProvider(select, {
      provideDefinition(d, pos) {
        let x = matches(d, pos)[0];
        if (x) return new v.Location(d.uri, range(d, x.span));
      }
    }),
    l.registerReferenceProvider(select, {
      provideReferences(d, pos) {
        return matches(d, pos).map(
          (x) => new v.Location(d.uri, range(d, x.span))
        );
      }
    }),
    l.registerRenameProvider(select, {
      async provideRenameEdits(d, pos, next) {
        let xs = matches(d, pos), r = get(d);
        if (!xs.length || !xs[0].type || !r.ok || !/^[a-zA-Z_][\w-]*$/.test(next) || r.symbols.some((x) => x.id === next && x.block === xs[0].block))
          throw Error("Select a valid local field and a unique ID.");
        if (await win.showWarningMessage(
          "Renaming a setting can disconnect saved merchant values. Review templates, presets and dynamic references.",
          { modal: true },
          "Rename"
        ) !== "Rename")
          return;
        let edit = new v.WorkspaceEdit();
        for (let x of xs) {
          const target = range(d, x.span), s = d.getText(target);
          if (!s.endsWith(x.id))
            throw Error("Review indirect references manually.");
          edit.replace(d.uri, target, s.slice(0, -x.id.length) + next);
        }
        return edit;
      }
    }),
    l.registerCodeActionsProvider(select, {
      provideCodeActions(d, area) {
        return (get(d)?.diagnostics || []).flatMap((x) => x.fixes || []).filter(
          (f) => f.span.uri === d.fileName && area.intersection(range(d, f.span))
        ).map((f) => {
          let a = new v.CodeAction(
            "Replace with " + f.text,
            v.CodeActionKind.QuickFix
          );
          a.edit = new v.WorkspaceEdit();
          a.edit.replace(d.uri, range(d, f.span), f.text);
          return a;
        });
      }
    }),
    l.registerDocumentFormattingEditProvider(select, {
      provideDocumentFormattingEdits(d) {
        const old = d.getText(), next = format(old);
        const opts = { uri: d.fileName, resolve: p.resolver(project(d).root) };
        if (!get(d)?.ok || c.analyze(next, opts).artifact?.liquid !== get(d).artifact.liquid)
          return [];
        return [
          v.TextEdit.replace(range(d, { start: 0, end: old.length }), next)
        ];
      }
    })
  );
  for (let d of w.textDocuments) refresh(d);
}
module.exports = { activate };
