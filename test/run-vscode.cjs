// Runs extension-host.cjs inside a real VS Code window with a throwaway
// profile and workspace. Set SECT_VSCODE to use an installed copy.
const { runTests } = require("@vscode/test-electron"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const root = path.join(__dirname, ".."),
  work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sect-host-")));
const folder = path.join(work, "theme");
fs.mkdirSync(folder);
fs.copyFileSync(
  path.join(root, "examples/banner.sect"),
  path.join(folder, "delivery-bar.sect"),
);
fs.mkdirSync(path.join(work, "u/User"), { recursive: true });
fs.writeFileSync(
  path.join(work, "u/User/settings.json"),
  JSON.stringify({
    "workbench.colorTheme": "Default Dark Modern",
    "workbench.startupEditor": "none",
    "workbench.secondarySideBar.defaultVisibility": "hidden",
    "workbench.tips.enabled": false,
    "chat.disableAIFeatures": true,
    "telemetry.telemetryLevel": "off",
    "update.mode": "none",
    "editor.minimap.enabled": false,
    "editor.fontSize": 15,
    "editor.wordWrap": "on",
    "git.enabled": false,
  }),
);
runTests({
  vscodeExecutablePath: process.env.SECT_VSCODE,
  version: process.env.SECT_VSCODE_VERSION || "stable",
  extensionDevelopmentPath: path.join(root, "vscode"),
  extensionTestsPath: path.join(__dirname, "extension-host.cjs"),
  launchArgs: [
    folder,
    "--extensions-dir=" + path.join(work, "x"),
    "--disable-workspace-trust",
    "--user-data-dir=" + path.join(work, "u"),
  ],
})
  .then(() => console.log("PASS real VS Code host"))
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() =>
    fs.rmSync(work, { recursive: true, force: true, maxRetries: 5 }),
  );
