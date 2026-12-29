const v = require("vscode"),
  fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path");
exports.run = async () => {
  const root = v.workspace.workspaceFolders[0].uri.fsPath;
  const wait = async (f) => {
    for (let i = 0; i < 100; i++) {
      if (await f()) return;
      await new Promise((r) => setTimeout(r, 80));
    }
    throw Error("Timed out " + f);
  };
  let d = await v.workspace.openTextDocument(
    path.join(root, "delivery-bar.sect"),
  );
  const e = await v.window.showTextDocument(d);
  const sect = v.extensions.getExtension("mfahadiqbal.sect");
  assert.ok(sect);
  await sect.activate();
  assert.equal(d.languageId, "sect");
  await v.commands.executeCommand("sect.preview");
  await wait(() =>
    v.window.visibleTextEditors.some(
      (a) =>
        a.document.uri.scheme === "sect-preview" &&
        a.document.getText().includes("section.settings.heading"),
    ),
  );
  const shown = v.window.visibleTextEditors.find(
    (a) => a.document.uri.scheme === "sect-preview",
  );
  await wait(() => shown.document.languageId === "sect-preview");
  let output = path.join(root, "sections", "delivery-bar.liquid");
  if (process.env.SECT_SCREENSHOT) {
    // Linux only: the picture used in the README and the Marketplace.
    await v.commands.executeCommand("notifications.clearAll");
    await v.commands.executeCommand("workbench.action.closeAuxiliaryBar");
    await v.commands.executeCommand("workbench.action.closePanel");
    await new Promise((r) => setTimeout(r, 4000));
    require("node:child_process").execFileSync("import", [
      "-window",
      "root",
      process.env.SECT_SCREENSHOT,
    ]);
  }
  await v.commands.executeCommand("sect.build");
  await wait(() => fs.existsSync(output));
  const first = fs.readFileSync(output, "utf8");
  let i = d.getText().indexOf("@heading") + 1;
  await e.edit((b) =>
    b.replace(new v.Range(d.positionAt(i), d.positionAt(i + 7)), "headng"),
  );
  await wait(() =>
    v.languages.getDiagnostics(d.uri).some((a) => a.code === "S201"),
  );
  await d.save();
  assert.equal(fs.readFileSync(output, "utf8"), first);
  await e.edit((b) =>
    b.replace(new v.Range(d.positionAt(i), d.positionAt(i + 6)), "heading"),
  );
  await e.edit((b) =>
    b.insert(d.positionAt(d.getText().indexOf("Free delivery")), "Fast "),
  );
  await d.save();
  await wait(() =>
    fs.readFileSync(output, "utf8").includes("Fast Free delivery"),
  );
  await wait(() => shown.document.getText().includes("Fast Free delivery"));
  fs.writeFileSync(
    path.join(root, "vscode-pass.txt"),
    "PASS: VS Code extension activated, preview, build, unsaved diagnostics, hold last good output, save recovery.",
  );
};
