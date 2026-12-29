# Contributing

You need Node 24 to build. The published command line runs on Node 18 and newer.

```sh
npm ci
npm test              # compiler, files, grammar and extension
npm run test:vscode   # opens a real VS Code window
npm run test:studio   # headless browser, needs Chromium
npm run lint
```

| Folder | Contents |
|---|---|
| `lib/` | Compiler, project files and Studio server |
| `bin/` | Command line |
| `vscode/` | Extension source and grammar |
| `web/` | Studio |
| `test/spec/` | Source and expected output for each language feature |

`vscode/dist` and `web/dist` are built files and are committed. Run `npm run build` after changing `lib/`, `vscode/` or `web/`.

When you report a bug, include the smallest `.sect` file that shows it and the output you expected.

## Releasing

1. Change the version in `package.json`, `vscode/package.json` and `lib/core.js`, and add it to `CHANGELOG.md`. A test checks that the three versions match.
2. Push a tag such as `v1.0.1`. The release workflow runs the tests, builds the files and creates the GitHub release.
3. The same workflow then publishes the extension to the VS Code Marketplace through Trusted Publishing. A published version cannot be replaced, so a fix needs a new version number. To pause publishing, set the repository variable `MARKETPLACE_PUBLISH` to `false`.
