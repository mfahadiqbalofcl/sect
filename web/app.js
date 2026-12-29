import { EditorView, basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { Decoration, ViewPlugin } from "@codemirror/view";
import { autocompletion } from "@codemirror/autocomplete";
import { setDiagnostics } from "@codemirror/lint";
import { types, version, originAt } from "../lib/core";
import { format, importLiquid } from "../lib/util";
const $ = (id) => document.getElementById(id);
const el = (t, s) => {
  const n = document.createElement(t);
  if (s !== undefined) n.textContent = s;
  return n;
};
const btn = (s, fn) => {
  let b = el("button", s);
  b.onclick = fn;
  return b;
};
const worker = new Worker(
  URL.createObjectURL(new Blob([WORKERCODE], { type: "text/javascript" })),
);
const theme = EditorView.theme(
  {
    "&": { backgroundColor: "#0b101b", color: "#dce5f3" },
    ".cm-gutters": { background: "#0b101b", color: "#7f93ad", border: "none" },
    ".cm-activeLine,.cm-activeLineGutter": { background: "#121f30" },
    ".cm-cursor": { borderLeftColor: "#68efbf" },
    ".cm-selectionBackground,&.cm-focused .cm-selectionBackground": {
      background: "#2d4864 !important",
    },
    ".cm-tooltip": {
      background: "#1b2738",
      color: "#e2ecfa",
      border: "1px solid #40506a",
    },
  },
  { dark: true },
);
function paint(v) {
  const marks = [];
  for (const { from, to } of v.visibleRanges) {
    const s = v.state.sliceDoc(from, to);
    for (const m of s.matchAll(
      /"(?:[^"\\]|\\.)*"|'[^'\n]*'|@@?[\w-]+|{[{%]-?|-?[%}]}|<\/?[\w-]+|\b(?:section|setting|block|endblock|markup|stylesheet|javascript|header|preset|class|if|else|endif|for|endfor|true|false|text|range|checkbox|url|settings|default|visible_if)\b/g,
    )) {
      let token = m[0],
        color = token.match(/^['"]/)
          ? "#a4d987"
          : token[0] === "@"
            ? "#62f5c2"
            : token[0] === "<"
              ? "#80caff"
              : /[{}]/.test(token)
                ? "#edbf72"
                : "#c9a7fc";
      marks.push(
        Decoration.mark({ attributes: { style: "color:" + color } }).range(
          from + m.index,
          from + m.index + token.length,
        ),
      );
    }
  }
  return Decoration.set(marks, true);
}
const color = ViewPlugin.fromClass(
  class {
    constructor(v) {
      this.marks = paint(v);
    }
    update(u) {
      if (u.docChanged || u.viewportChanged) this.marks = paint(u.view);
    }
  },
  { decorations: (v) => v.marks },
);
let drafts = {},
  remote = {},
  last = {},
  name,
  revision = 0,
  mode = "liquid",
  result,
  token = "",
  timer,
  started,
  shown = "";
const DRAFTS = "sect:drafts:v1";
function stored() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFTS));
    if (saved && Object.keys(saved).length) return saved;
  } catch {}
}
try {
  remote = JSON.parse(localStorage.getItem("sect:bases")) || {};
} catch {}
drafts = stored() || { ...SAMPLES };
// Writes only the files that changed, so two open tabs keep each other's work.
function persist(...changed) {
  try {
    const all = stored() || { ...drafts };
    for (const k of changed)
      if (drafts[k] === undefined) delete all[k];
      else all[k] = drafts[k];
    localStorage.setItem(DRAFTS, JSON.stringify(all));
    localStorage.setItem("sect:bases", JSON.stringify(remote));
    $("saved").textContent = "✓ Saved in this browser";
  } catch {
    $("saved").textContent = "Not saved. Download before you close.";
  }
}
addEventListener("storage", (e) => {
  const saved = e.key === DRAFTS && stored();
  if (!saved) return;
  const before = drafts[name];
  drafts = saved;
  if (drafts[name] === undefined) choose(Object.keys(drafts)[0]);
  else if (drafts[name] !== before) choose(name);
  else listFiles();
});
function openModal(title, ...nodes) {
  $("title").textContent = title;
  $("content").replaceChildren(...nodes);
  if (!$("modal").open) $("modal").showModal();
}
const note = (title, s) => openModal(title, el("p", s));
function complete(ctx) {
  let m = ctx.matchBefore(/@{0,2}[\w-]*/);
  if (!m || (!ctx.explicit && !m.text)) return null;
  let items = m.text.startsWith("@")
    ? (result?.symbols || []).map((s) => (s.block ? "@@" : "@") + s.id)
    : [
        "section",
        "setting",
        "header",
        "block",
        "endblock",
        "markup",
        "stylesheet",
        "javascript",
        "preset",
        "visible_if",
        "default",
        ...types,
      ];
  return {
    from: m.from,
    options: items.map((label) => ({ label, type: "variable" })),
  };
}
const srcExtensions = [
  basicSetup,
  color,
  theme,
  EditorView.lineWrapping,
  EditorView.contentAttributes.of({ "aria-label": "Sect source" }),
  autocompletion({ override: [complete] }),
  EditorView.updateListener.of((u) => {
    if (u.docChanged) {
      drafts[name] = u.state.doc.toString();
      persist(name);
      request();
    }
    if (u.selectionSet || u.docChanged) {
      let i = u.state.selection.main.head,
        l = u.state.doc.lineAt(i);
      $("cursor").textContent = "Ln " + l.number + " · Col " + (i - l.from + 1);
    }
  }),
];
const src = new EditorView({ parent: $("editor"), extensions: srcExtensions });
const out = new EditorView({
  parent: $("generated"),
  extensions: [
    basicSetup,
    color,
    theme,
    EditorView.lineWrapping,
    EditorState.readOnly.of(true),
    EditorView.editable.of(false),
    EditorView.domEventHandlers({
      click(e, v) {
        if (result?.ok && result.revision === revision && mode === "liquid") {
          let at = v.posAtCoords({ x: e.clientX, y: e.clientY });
          if (at != null) jump(originAt(result.artifact.origins, at));
        }
      },
    }),
  ],
});
function jump(a) {
  if (!a) return;
  let n = src.state.doc.length;
  src.dispatch({
    selection: { anchor: Math.min(n, a.start), head: Math.min(n, a.end) },
    scrollIntoView: true,
  });
  src.focus();
}
function request() {
  clearTimeout(timer);
  revision++;
  $("export").disabled = $("copy").disabled = true;
  $("status").textContent = "Compiling…";
  timer = setTimeout(() => {
    started = performance.now();
    worker.postMessage({ uri: name, source: drafts[name], revision });
  }, 32);
}
function listFiles() {
  $("files").replaceChildren();
  $("switch").replaceChildren();
  const all = Object.keys(drafts);
  for (const k of all) {
    const b = btn(k, () => choose(k));
    b.classList.toggle("on", k === name);
    if (k === name) b.setAttribute("aria-current", "true");
    $("files").append(b);
    $("switch").append(new Option(k, k, false, k === name));
  }
  $("delete").disabled = all.length < 2;
}
function choose(f) {
  name = f;
  result = null;
  $("name").textContent = f;
  src.setState(
    EditorState.create({ doc: drafts[f], extensions: srcExtensions }),
  );
  listFiles();
  $("cursor").textContent = "Ln 1 · Col 1";
  $("outline").replaceChildren();
  $("issues").hidden = true;
  display();
  request();
}
$("switch").onchange = (e) => choose(e.target.value);
function display() {
  const a = last[name];
  $("generated").hidden = mode === "fields";
  $("controls").hidden = mode !== "fields";
  $("copy").hidden = mode === "fields";
  for (let k of ["liquid", "schema", "fields"]) {
    $(k).classList.toggle("on", k === mode);
    $(k).setAttribute("aria-pressed", k === mode);
  }
  shown = !a
    ? ""
    : mode === "schema"
      ? JSON.stringify(a.schema, null, 2)
      : a.liquid;
  if (shown !== out.state.doc.toString()) {
    out.dispatch({
      changes: { from: 0, to: out.state.doc.length, insert: shown },
      selection: { anchor: 0 },
    });
    out.scrollDOM.scrollTop = 0;
  }
  if (mode !== "fields" || !a) {
    $("controls").replaceChildren();
    return;
  }
  const box = $("controls");
  box.replaceChildren(
    el(
      "small",
      "The settings a merchant will see. Changes here are not saved.",
    ),
    el("h2", a.schema.name),
  );
  const values = {},
    rows = [];
  function refresh() {
    for (const [n, key] of rows) n.hidden = key && !values[key];
  }
  for (let f of a.schema.settings) {
    if (!f.id) {
      box.append(el("h3", f.content));
      continue;
    }
    let label = el("label", f.label),
      node = el(f.options ? "select" : "input");
    if (f.options)
      for (let o of f.options) node.add(new Option(o.label, o.value));
    else
      node.type =
        {
          checkbox: "checkbox",
          color: "color",
          range: "range",
          number: "number",
        }[f.type] || "text";
    if (node.type === "range") {
      node.min = f.min;
      node.max = f.max;
      node.step = f.step || 1;
    }
    if (node.type === "checkbox") node.checked = !!f.default;
    else if (f.default !== undefined) node.value = f.default;
    const update = () => {
      values[f.id] = node.type === "checkbox" ? node.checked : node.value;
      refresh();
    };
    node.oninput = update;
    update();
    label.append(node);
    if (f.info) label.append(el("small", f.info));
    box.append(label);
    rows.push([
      label,
      f.visible_if?.match(/^\{\{\s*section\.settings\.([\w-]+)\s*\}\}$/)?.[1],
    ]);
  }
  refresh();
  for (let block of a.schema.blocks || [])
    box.append(el("p", "＋ " + (block.name || block.type)));
}
worker.onmessage = ({ data: r }) => {
  if (r.revision !== revision) return;
  result = r;
  if (r.ok) last[name] = r.artifact;
  $("status").textContent = r.ok
    ? "●  Compiled" +
      (r.diagnostics.length
        ? " · " +
          r.diagnostics.length +
          (r.diagnostics.length > 1 ? " warnings" : " warning")
        : "")
    : last[name]
      ? "●  Fix the error to update. Showing the last working version."
      : "●  Fix the error to see the Liquid";
  $("status").classList.toggle("bad", !r.ok);
  $("metrics").textContent =
    (performance.now() - started).toFixed(1) +
    " ms · " +
    (r.symbols || []).length +
    " fields";
  $("export").disabled = $("copy").disabled = !r.ok;
  $("outline").replaceChildren(
    ...(r.symbols || []).map((s) =>
      btn((s.block ? "@@" : "@") + s.id, () => jump(s.span)),
    ),
  );
  const ds = r.diagnostics;
  $("issues").hidden = !ds.length;
  $("issues").replaceChildren(
    ...ds.map((d) =>
      btn(d.code + " · Line " + d.line + "    " + d.message, () =>
        jump(d.span),
      ),
    ),
  );
  src.dispatch(
    setDiagnostics(
      src.state,
      ds.map((d) => ({
        from: Math.min(d.span.start, src.state.doc.length),
        to: Math.min(d.span.end, src.state.doc.length),
        message: d.message,
        severity: d.severity,
        actions: d.fixes?.map((f) => ({
          name: "Apply fix",
          apply: (v) =>
            v.dispatch({
              changes: { from: f.span.start, to: f.span.end, insert: f.text },
            }),
        })),
      })),
    ),
  );
  display();
};
worker.onerror = () =>
  note(
    "Compiler stopped",
    "Studio compiles in a web worker, and this browser blocked it. Try the latest Chrome, Edge, Firefox or Safari.",
  );
for (let k of ["liquid", "schema", "fields"])
  $(k).onclick = () => {
    mode = k;
    display();
  };
$("status").onclick = () => {
  if (result?.diagnostics.length) $("issues").hidden = !$("issues").hidden;
};
$("format").onclick = () =>
  src.dispatch({
    changes: {
      from: 0,
      to: src.state.doc.length,
      insert: format(drafts[name]),
    },
  });
function download(file, s) {
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([s], { type: "text/plain" }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
$("export").onclick = () =>
  download(name.replace(/\.sect?$/, ".liquid"), last[name].liquid);
$("saveSmall").onclick = $("source").onclick = () =>
  download(name, drafts[name]);
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(shown);
    $("copy").textContent = "Copied";
    setTimeout(() => ($("copy").textContent = "Copy"), 1200);
  } catch {
    note(
      "Copy unavailable",
      "Your browser blocked the clipboard. Use Export Liquid instead.",
    );
  }
};
function askName(title, action, initial, done) {
  const form = el("form"),
    label = el("label", "File name"),
    field = el("input"),
    error = el("p");
  field.value = initial;
  field.spellcheck = false;
  error.setAttribute("role", "alert");
  label.append(field);
  form.append(label, error, el("button", action));
  form.onsubmit = (e) => {
    e.preventDefault();
    let k = field.value.trim();
    if (!k.includes(".")) k += ".sect";
    if (!/^[\w-]{1,90}\.sect?$/.test(k))
      error.textContent = "Use letters, numbers, - and _ only.";
    else if (drafts[k] !== undefined)
      error.textContent = k + " already exists. Pick another name.";
    else {
      $("modal").close();
      done(k);
    }
  };
  openModal(title, form);
  field.select();
}
function create(initial = "my-section.sect", text = SAMPLES["banner.sect"]) {
  askName("New section", "Create", initial, (k) => {
    drafts[k] = text;
    persist(k);
    choose(k);
  });
}
$("rename").onclick = () => {
  const old = name;
  askName("Rename " + old, "Rename", old, (k) => {
    drafts = Object.fromEntries(
      Object.entries(drafts).map(([f, s]) => [f === old ? k : f, s]),
    );
    if (last[old]) last[k] = last[old];
    delete last[old];
    delete remote[old];
    persist(old, k);
    choose(k);
  });
};
$("delete").onclick = () => {
  if (!confirm("Delete " + name + " from this browser?")) return;
  const old = name;
  delete drafts[old];
  delete last[old];
  delete remote[old];
  persist(old);
  choose(Object.keys(drafts)[0]);
};
addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    persist(name);
  }
});
$("new").onclick = $("add").onclick = () => create();
function guide() {
  const steps = el("ol"),
    links = el("p");
  for (const s of [
    'Declare a field: setting heading : text "Heading"',
    "Use it in the markup as {{ @heading }}. Inside a block loop, use @@title for that block's field.",
    "Click Export Liquid and put the file in your theme's sections folder.",
  ])
    steps.append(el("li", s));
  const repo = "https://github.com/mfahadiqbalofcl/sect";
  for (const [text, href] of [
    ["Language reference", repo + "/blob/main/docs/language.md"],
    [
      "VS Code extension",
      "https://marketplace.visualstudio.com/items?itemName=mfahadiqbal.sect",
    ],
    ["GitHub", repo],
  ]) {
    const a = el("a", text);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    links.append(a, " ");
  }
  openModal(
    "How Studio works",
    steps,
    el(
      "p",
      "Ctrl+Space shows suggestions. Click a line of Liquid to find where it came from.",
    ),
    el(
      "p",
      "Nothing is uploaded. Drafts are stored in this browser only, so download the source of anything you want to keep.",
    ),
    links,
  );
}
$("hint").onclick = $("help").onclick = guide;
$("import").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  let f = e.target.files[0];
  if (!f) return;
  try {
    if (f.size > 256000)
      throw Error(
        "This file is over 256 KB. Use sect import on the command line.",
      );
    let text = await f.text();
    create(
      f.name.replace(/\.liquid$/, ".sect"),
      f.name.endsWith(".liquid") ? importLiquid(text) : text,
    );
  } catch (e) {
    note("Cannot import", e.message);
  }
  e.target.value = "";
};
async function api(path, body) {
  let r = await fetch("/api/files" + path, {
    method: body ? "PUT" : "GET",
    headers: {
      "X-Sect-Client": "studio",
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
  let data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
// Only "sect studio" can store revisions. It marks the page it serves.
$("sync").hidden = !("server" in document.documentElement.dataset);
$("sync").onclick = () => {
  let key = el("input");
  key.type = "password";
  key.value = token;
  key.placeholder = "Server key if configured";
  const msg = el(
      "p",
      "Save a version of this draft or load a section from this server.",
    ),
    list = el("div");
  const action = (fn) => async () => {
    token = key.value;
    try {
      await fn();
    } catch (e) {
      msg.textContent = e.message;
    }
  };
  openModal(
    "Workspace server",
    key,
    msg,
    btn(
      "Save revision",
      action(async () => {
        const k = name,
          source = drafts[k],
          r = await api("/" + k, { source, base: remote[k] || 0 });
        remote[k] = r.revision;
        persist(k);
        msg.textContent =
          "Saved r" + r.revision + (r.ok ? " · compiled" : " · draft only");
      }),
    ),
    btn(
      "List sections",
      action(async () => {
        const files = await api("");
        msg.textContent = files.length
          ? "Loading replaces the local copy after confirmation."
          : "No saved sections.";
        list.replaceChildren(
          ...files.map((k) =>
            btn(
              "Load " + k,
              action(async () => {
                let r = await api("/" + k);
                if (
                  drafts[k] !== undefined &&
                  drafts[k] !== r.source &&
                  !confirm(
                    "Replace local " +
                      k +
                      " with server revision " +
                      r.revision +
                      "?",
                  )
                )
                  return;
                drafts[k] = r.source;
                remote[k] = r.revision;
                delete last[k];
                if (r.good) {
                  let json = r.good.liquid
                    .split("\n{% schema %}\n")
                    .at(-1)
                    .split("\n{% endschema %}")[0];
                  last[k] = {
                    liquid: r.good.liquid,
                    schema: JSON.parse(json),
                    origins: [],
                  };
                }
                persist(k);
                $("modal").close();
                choose(k);
              }),
            ),
          ),
        );
      }),
    ),
    list,
  );
};
$("version").textContent = "Sect " + version;
choose(Object.keys(drafts)[0]);
