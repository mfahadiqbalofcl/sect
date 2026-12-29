// Exercise the actual packaged extension in a minimal VS Code API host.
// This complements the optional native integration runner in extension-host.cjs.
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  Module = require("node:module");
test("VSIX adapter: activation, preview, diagnostics, settings, completion and build", async (t) => {
  let root = fs.mkdtempSync(path.join(os.tmpdir(), "sect-vs-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  let input = path.join(root, "sample.sect"),
    output = path.join(root, "sections", "sample.liquid");
  const source = fs.readFileSync(
    path.join(__dirname, "../examples/banner.sect"),
    "utf8",
  );
  let data = source,
    uri = {
      scheme: "file",
      fsPath: input,
      toString: () => input,
      with: ({ scheme, path }) => ({ toString: () => scheme + ":" + path }),
    };
  let doc = {
    fileName: input,
    uri,
    languageId: "sect",
    version: 1,
    getText: () => data,
    positionAt: (i) => i,
    offsetAt: (i) => i,
  };
  let commands = {},
    events = {},
    providers = {},
    diags = [],
    view,
    buildOnSave = true;
  const register = (key) => (fn) => {
    events[key] = fn;
  };
  const stub = {
    Uri: { parse: (x) => x },
    Selection: class {},
    EventEmitter: class {
      fire() {}
    },
    Range: class {
      constructor(start, end) {
        Object.assign(this, { start, end });
      }
    },
    Diagnostic: class {
      constructor(range, message) {
        Object.assign(this, { range, message });
      }
    },
    Position: class {
      constructor(line, character) {
        Object.assign(this, { line, character });
      }
    },
    DiagnosticSeverity: { Error: 0, Warning: 1, Information: 2 },
    CompletionItem: class {
      constructor(label) {
        this.label = label;
      }
    },
    CompletionItemKind: { Keyword: 1, Property: 2, Field: 3, TypeParameter: 4 },
    ViewColumn: { Beside: 1 },
    commands: {
      registerCommand: (k, f) => {
        commands[k] = f;
      },
    },
    languages: new Proxy(
      {
        createDiagnosticCollection: () => ({
          set: (_, ds) => (diags = ds),
          delete: () => {},
        }),
      },
      {
        get: (o, k) =>
          o[k] ||
          ((sel, f) => {
            providers[k] = f;
          }),
      },
    ),
    window: {
      activeTextEditor: { document: doc, selection: { active: 0 } },
      setStatusBarMessage: () => {},
      showErrorMessage: (msg) => assert.fail(msg),
      showTextDocument: async () => ({ revealRange() {} }),
    },
    workspace: {
      getWorkspaceFolder: () => ({ uri: { fsPath: root } }),
      asRelativePath: (s) => s,
      isTrusted: true,
      textDocuments: [doc],
      getConfiguration: () => ({
        get: (k, d) => (k === "buildOnSave" ? buildOnSave : d),
      }),
      onDidOpenTextDocument: register("open"),
      onDidChangeTextDocument: register("change"),
      onDidSaveTextDocument: register("save"),
      onDidCloseTextDocument: register("close"),
      registerTextDocumentContentProvider: (_, provider) => {
        view = provider;
      },
      openTextDocument: async (u) => {
        events.preview = () => view.provideTextDocumentContent(u);
        return { positionAt: (i) => i };
      },
    },
  };
  const orig = Module._load;
  let ext;
  try {
    Module._load = (k, ...rest) => (k === "vscode" ? stub : orig(k, ...rest));
    ext = require(
      process.env.SECT_TEST_EXTENSION || "../vscode/dist/extension.js",
    );
  } finally {
    Module._load = orig;
  }
  ext.activate({ subscriptions: [] });
  assert.equal(diags.length, 0);
  fs.writeFileSync(input, source);
  await commands["sect.preview"]();
  assert.match(events.preview(), /section.settings.heading/);
  commands["sect.build"]();
  let first = fs.readFileSync(output, "utf8");
  data = source.replace("@heading", "@headng");
  events.change({ document: doc });
  assert.equal(diags[0].code, "S201");
  assert.equal(diags[0].range.start, data.indexOf("@headng"));
  assert.match(events.preview(), /^Last valid output/);
  fs.writeFileSync(input, data);
  events.save(doc);
  assert.equal(fs.readFileSync(output, "utf8"), first);
  buildOnSave = false;
  data = source.replace("Free delivery", "Fast delivery");
  events.change({ document: doc });
  assert.equal(diags.length, 0);
  fs.writeFileSync(input, data);
  events.save(doc);
  assert.equal(fs.readFileSync(output, "utf8"), first);
  buildOnSave = true;
  events.save(doc);
  assert.match(fs.readFileSync(output, "utf8"), /Fast delivery/);
  const complete = (...lines) => {
    doc.lineAt = (i) => ({ text: lines[i] });
    return providers.registerCompletionItemProvider
      .provideCompletionItems(doc, {
        line: lines.length - 1,
        character: lines.at(-1).length,
      })
      .map((x) => x.label);
  };
  assert.ok(complete("markup ```", "{{ @").includes("heading"));
  assert.ok(complete("setting a : ").includes("checkbox"));
  assert.ok(complete("setting a : range ").includes("min="));
  assert.ok(complete("se").includes("section"));
  assert.deepEqual(complete("markup ```", "<p "), []);
  assert.deepEqual(complete('setting a : text default="one '), []);
  // A hand-edited file is only replaced after the user chooses Replace.
  const answer = async (choice) => {
    fs.writeFileSync(output, "edited by hand");
    stub.window.showWarningMessage = async () => choice;
    commands["sect.build"]();
    await new Promise((r) => setImmediate(r));
    return fs.readFileSync(output, "utf8");
  };
  assert.equal(await answer(undefined), "edited by hand");
  assert.match(await answer("Replace"), /Fast delivery/);
  events.close(doc);
});
