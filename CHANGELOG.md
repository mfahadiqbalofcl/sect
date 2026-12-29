# Changelog

## 1.0.0

The first stable release. The compiler, command line and VS Code extension were rewritten since 0.1.0.

### Added

- The `.sect` format, with explicit `endblock`, `stylesheet` and `javascript` fences, `visible_if`, custom presets, shared `.fields` files, app blocks and theme blocks
- Errors and warnings with codes, exact positions and suggested fixes
- Commands: `check`, `dev`, `diff`, `fmt`, `fix`, `import`, `migrate`, `adopt`, `explain`, `doctor` and `studio`
- VS Code: live Liquid and schema previews, completion, hover, go to definition, references, rename, quick fixes and formatting
- Sect Studio, a browser editor that also works as a single offline file

### Changed

- Sect no longer overwrites Liquid it did not write. Use `sect build --force`, or **Replace** in VS Code.
- `@` is only expanded inside Liquid tags and output, so `@media` rules and email addresses are left alone
- Setting types and attributes are checked against Shopify's definitions. Some files that 0.1.0 accepted now report errors.
- The extension id is now `mfahadiqbal.sect`. Uninstall `sect-vscode` 0.1.0 if you installed it by hand.

### Upgrading from 0.1.0

`.sec` files still build. Output that matches the new compiler is accepted as it is. Where it differs, compare the two and build once with `--force`.

## 0.1.0

First public version.
