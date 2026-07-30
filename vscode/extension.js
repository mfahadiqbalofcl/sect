"use strict";
// VS Code integration for Sect: red squiggles on errors, yellow on lint warnings,
// and a compiled section written next to your theme every time you save.
const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
const { compile } = require("./sect.js");

function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function activate(context) {
  const diags = vscode.languages.createDiagnosticCollection("sect");
  context.subscriptions.push(diags);

  function build(doc, { silent } = {}) {
    if (doc.languageId !== "sect" && !doc.fileName.endsWith(".sec")) return;
    diags.delete(doc.uri);

    let res;
    try {
      res = compile(doc.getText());
    } catch (e) {
      const m = /line (\d+)/.exec(e.message || "");
      const ln = m ? Math.max(0, Number(m[1]) - 1) : 0;
      const range = doc.lineAt(Math.min(ln, doc.lineCount - 1)).range;
      diags.set(doc.uri, [new vscode.Diagnostic(range, e.message, vscode.DiagnosticSeverity.Error)]);
      if (!silent) vscode.window.showErrorMessage("Sect: " + e.message);
      return;
    }

    // Surface lint warnings inline. We anchor each to the line that declares or
    // uses the field it names, so the squiggle lands where you'd fix it.
    const text = doc.getText().split(/\r?\n/);
    const warnDiags = res.warnings.map((w) => {
      const idMatch = /"([^"]+)"|@@?([a-zA-Z_]\w*)/.exec(w);
      const needle = idMatch ? (idMatch[1] || idMatch[2]) : null;
      let ln = 0;
      if (needle) {
        const found = text.findIndex((l) => l.includes(needle));
        if (found !== -1) ln = found;
      }
      const range = doc.lineAt(Math.min(ln, doc.lineCount - 1)).range;
      return new vscode.Diagnostic(range, w, vscode.DiagnosticSeverity.Warning);
    });
    diags.set(doc.uri, warnDiags);

    // Decide where the compiled Liquid goes.
    const cfg = vscode.workspace.getConfiguration("sect");
    const outDir = cfg.get("outDir", "sections");
    const base = slug(res.schema.name) || path.basename(doc.fileName, ".sec");
    let outFile;
    if (outDir) {
      const ws = vscode.workspace.getWorkspaceFolder(doc.uri);
      const root = ws ? ws.uri.fsPath : path.dirname(doc.fileName);
      outFile = path.join(root, outDir, base + ".liquid");
    } else {
      outFile = path.join(path.dirname(doc.fileName), base + ".liquid");
    }

    try {
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      fs.writeFileSync(outFile, res.liquid);
      vscode.window.setStatusBarMessage("$(check) Sect → " + vscode.workspace.asRelativePath(outFile), 3000);
    } catch (e) {
      vscode.window.showErrorMessage("Sect: could not write " + outFile + " — " + e.message);
    }
  }

  context.subscriptions.push(
    vscode.commands.registerCommand("sect.build", () => {
      const ed = vscode.window.activeTextEditor;
      if (ed) build(ed.document);
      else vscode.window.showInformationMessage("Open a .sec file first.");
    })
  );

  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (vscode.workspace.getConfiguration("sect").get("buildOnSave", true)) build(doc, { silent: true });
    })
  );
}

function deactivate() {}
module.exports = { activate, deactivate };
