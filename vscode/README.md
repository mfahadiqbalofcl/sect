# Sect for VS Code

Syntax highlighting and compile-on-save for [Sect](https://github.com/mfahadiqbalofcl/sect) — a tiny language that turns one short `.sec` file into a ready-to-drop Shopify section, markup and `{% schema %}` in sync.

## What you get

- **Highlighting** for `.sec` files — keywords, setting types, `@field` refs, and the embedded Liquid/HTML markup.
- **Compile on save** — every time you save a `.sec`, the finished section Liquid is written to your theme.
- **Inline diagnostics** — errors show as red squiggles on the offending line; lint warnings (a `@ref` with no field, a field you never used, a block loop missing `shopify_attributes`) show as yellow.

## Settings

| Setting | Default | What it does |
|---|---|---|
| `sect.buildOnSave` | `true` | Compile the `.sec` to Liquid on every save. |
| `sect.outDir` | `sections` | Folder (relative to the workspace root) the `.liquid` is written to. Empty writes it next to the `.sec`. |

Run **Sect: Build section to Liquid** from the command palette to compile on demand.

## Install

Grab the `.vsix` from the [releases](https://github.com/mfahadiqbalofcl/sect/releases) and run **Extensions: Install from VSIX…** in VS Code, or from a terminal:

```bash
code --install-extension sect-vscode-0.1.0.vsix
```

MIT licensed.

## Keeping the compiler in sync

The extension bundles a copy of the root `sect.js`. After changing the compiler, run `npm run sync:ext` from the project root before repackaging so the two stay identical.
