"use strict";
const v = require("vscode"),
  path = require("node:path");
const c = require("../lib/core"),
  p = require("../lib/project"),
  { format } = require("../lib/util");
function activate(context) {
  const { workspace: w, window: win, languages: l, commands: cmd } = v,
    select = { language: "sect", scheme: "file" };
  const problems = l.createDiagnosticCollection("sect"),
    change = new v.EventEmitter(),
    cache = new Map(),
    views = new Map();
  const add = (...x) => context.subscriptions.push(...x);
  const is = (d) => d?.languageId === "sect" && d.uri.scheme === "file";
  const range = (doc, a) =>
    new v.Range(doc.positionAt(a.start), doc.positionAt(a.end));
  const conf = (d) => w.getConfiguration("sect", d.uri);
  const key = (d) => d.uri.toString();
  function project(d) {
    const home =
      w.getWorkspaceFolder(d.uri)?.uri.fsPath || path.dirname(d.fileName);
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
        revision: d.version,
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
            info: v.DiagnosticSeverity.Information,
          }[x.severity],
        );
        issue.source = "Sect";
        issue.code = x.code;
        return issue;
      }),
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
      const pr = project(d),
        jobs = p.plan(pr, { input: d.fileName });
      refresh(d);
      if (!jobs[0].res.ok)
        return win.setStatusBarMessage(
          "$(error) Sect: errors found, output unchanged",
          4000,
        );
      p.commit(pr, jobs, { force });
      win.setStatusBarMessage(
        "$(check) Sect: wrote " + w.asRelativePath(jobs[0].dest),
        3000,
      );
    } catch (e) {
      if (e.code === "S403") return resolveConflict(d, e.dest);
      win.showErrorMessage("Sect: " + e.message);
    }
  }
  // The Liquid file has content Sect did not write. Nothing is replaced until
  // the user has had the chance to compare both versions.
  async function resolveConflict(d, dest) {
    const file = w.asRelativePath(dest),
      choice = await win.showWarningMessage(
        `Sect: ${file} was not written by Sect, or was edited since the last build.`,
        "Compare",
        "Replace",
      );
    if (choice === "Replace") return build(d, true);
    if (choice !== "Compare") return;
    await cmd.executeCommand(
      "vscode.diff",
      v.Uri.file(dest),
      track(d, "liquid"),
      `${path.basename(dest)}: current file and Sect output`,
    );
  }
  function track(d, mode) {
    const uri = d.uri.with({
      scheme: "sect-preview",
      path: d.uri.path + "." + mode,
      query: mode,
    });
    views.set(uri.toString(), { doc: d, mode });
    return uri;
  }
  async function show(mode) {
    const editor = win.activeTextEditor,
      d = editor?.document;
    if (!is(d)) return;
    const i = d.offsetAt(editor.selection.active),
      r = get(d);
    let virtual = await w.openTextDocument(track(d, mode));
    // VS Code has no Liquid language of its own. HTML colors are the closest.
    if (
      mode === "liquid" &&
      virtual.languageId === "plaintext" &&
      !(await v.languages.getLanguages()).includes("liquid")
    )
      virtual = await v.languages.setTextDocumentLanguage(virtual, "html");
    const e = await win.showTextDocument(virtual, {
      viewColumn: v.ViewColumn.Beside,
      preserveFocus: true,
      preview: true,
    });
    const o = r?.artifact?.origins.find(
      (x) =>
        x.source.uri === d.fileName && x.source.start <= i && x.source.end > i,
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
        let text =
          view.mode === "schema"
            ? JSON.stringify(state.good.schema, null, 2)
            : state.good.liquid;
        return state.res.ok
          ? text
          : "Last valid output. Fix the source errors to update it.\n" + text;
      },
    }),
    cmd.registerCommand("sect.build", () =>
      build(win.activeTextEditor?.document),
    ),
    cmd.registerCommand("sect.preview", () => show("liquid")),
    cmd.registerCommand("sect.schema", () => show("schema")),
    cmd.registerCommand("sect.origin", async () => {
      let ed = win.activeTextEditor,
        view = ed && views.get(key(ed.document));
      if (!view || view.mode !== "liquid") return;
      let r = get(view.doc);
      if (!r?.ok) return;
      let a = c.originAt(
        r.artifact.origins,
        ed.document.offsetAt(ed.selection.active),
      );
      if (a) {
        let d = await w.openTextDocument(v.Uri.file(a.uri));
        await win.showTextDocument(d, {
          viewColumn: v.ViewColumn.One,
          selection: range(d, a),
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
      // Changing a preview's language closes and reopens the same document.
      if (!w.textDocuments.some((x) => key(x) === key(d))) views.delete(key(d));
      for (let [k, a] of views) if (a.doc === d) views.delete(k);
    }),
  );
  // True when a line sits inside a markup, stylesheet or javascript fence.
  function inFence(d, line) {
    let fence = "";
    for (let i = 0; i < line; i++) {
      const text = d.lineAt(i).text.trim();
      if (fence) {
        if (text === fence) fence = "";
      } else
        fence =
          text.match(
            /^(?:(?:markup|stylesheet|javascript)\s+)?(`{3,})\w*$/,
          )?.[1] || "";
    }
    return !!fence;
  }
  const insideQuotes = (text) =>
    (text.replace(/\\./g, "").match(/"/g) || []).length % 2 === 1;
  function symbol(d, pos) {
    const r = get(d),
      i = d.offsetAt(pos);
    return [...(r?.symbols || []), ...(r?.references || [])].find(
      (x) => x.span.uri === d.fileName && x.span.start <= i && x.span.end >= i,
    );
  }
  function matches(d, pos) {
    const x = symbol(d, pos),
      r = get(d);
    if (!x) return [];
    return [...r.symbols, ...r.references].filter(
      (a) => a.id === x.id && a.block === x.block && a.span.uri === d.fileName,
    );
  }
  add(
    l.registerCompletionItemProvider(
      select,
      {
        provideCompletionItems(d, pos) {
          const before = d.lineAt(pos.line).text.slice(0, pos.character),
            typed = before.match(/[\w-]*$/)[0],
            field = before.match(/(@@?)[\w-]*$/),
            setting = before.match(/^\s*setting\s+[\w-]+\s*:\s*(\w*)(\s+)?/);
          let kind = v.CompletionItemKind.Keyword,
            options = [];
          if (field) {
            kind = v.CompletionItemKind.Field;
            options = (get(d)?.symbols || [])
              .filter((s) => !!s.block === (field[1] === "@@"))
              .map((s) => s.id);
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
              ...c.directives.map((x) => x + ":"),
            ];
          const area = new v.Range(
            new v.Position(pos.line, pos.character - typed.length),
            pos,
          );
          return [...new Set(options)].map((label) => {
            const item = new v.CompletionItem(label, kind);
            item.range = area;
            return item;
          });
        },
      },
      "@",
      ":",
      " ",
    ),
    l.registerHoverProvider(select, {
      provideHover(d, pos) {
        let x = matches(d, pos)[0];
        if (x)
          return new v.Hover(
            [
              x.id + ": " + x.type,
              x.label,
              x.block ? "Block " + x.block : "Section field",
            ]
              .filter(Boolean)
              .map((s) => new v.MarkdownString().appendText(s)),
          );
      },
    }),
    l.registerDefinitionProvider(select, {
      provideDefinition(d, pos) {
        let x = matches(d, pos)[0];
        if (x) return new v.Location(d.uri, range(d, x.span));
      },
    }),
    l.registerReferenceProvider(select, {
      provideReferences(d, pos) {
        return matches(d, pos).map(
          (x) => new v.Location(d.uri, range(d, x.span)),
        );
      },
    }),
    l.registerRenameProvider(select, {
      async provideRenameEdits(d, pos, next) {
        let xs = matches(d, pos),
          r = get(d);
        if (
          !xs.length ||
          !xs[0].type ||
          !r.ok ||
          !/^[a-zA-Z_][\w-]*$/.test(next) ||
          r.symbols.some((x) => x.id === next && x.block === xs[0].block)
        )
          throw Error("Select a valid local field and a unique ID.");
        if (
          (await win.showWarningMessage(
            "Renaming a setting can disconnect saved merchant values. Review templates, presets and dynamic references.",
            { modal: true },
            "Rename",
          )) !== "Rename"
        )
          return;
        let edit = new v.WorkspaceEdit();
        for (let x of xs) {
          const target = range(d, x.span),
            s = d.getText(target);
          if (!s.endsWith(x.id))
            throw Error("Review indirect references manually.");
          edit.replace(d.uri, target, s.slice(0, -x.id.length) + next);
        }
        return edit;
      },
    }),
    l.registerCodeActionsProvider(select, {
      provideCodeActions(d, area) {
        return (get(d)?.diagnostics || [])
          .flatMap((x) => x.fixes || [])
          .filter(
            (f) =>
              f.span.uri === d.fileName && area.intersection(range(d, f.span)),
          )
          .map((f) => {
            let a = new v.CodeAction(
              "Replace with " + f.text,
              v.CodeActionKind.QuickFix,
            );
            a.edit = new v.WorkspaceEdit();
            a.edit.replace(d.uri, range(d, f.span), f.text);
            return a;
          });
      },
    }),
    l.registerDocumentFormattingEditProvider(select, {
      provideDocumentFormattingEdits(d) {
        const old = d.getText(),
          next = format(old);
        const opts = { uri: d.fileName, resolve: p.resolver(project(d).root) };
        if (
          !get(d)?.ok ||
          c.analyze(next, opts).artifact?.liquid !== get(d).artifact.liquid
        )
          return [];
        return [
          v.TextEdit.replace(range(d, { start: 0, end: old.length }), next),
        ];
      },
    }),
  );
  for (let d of w.textDocuments) refresh(d);
}
module.exports = { activate };
