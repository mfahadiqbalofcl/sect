<img src="brand/icon.png" alt="" width="72" align="right">

# Sect

Write a Shopify section in one short file. Sect builds the Liquid and the `{% schema %}` from it.

[![CI](https://github.com/mfahadiqbalofcl/sect/actions/workflows/ci.yml/badge.svg)](https://github.com/mfahadiqbalofcl/sect/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A custom section normally makes you say everything twice. You add a `heading` setting to the schema JSON, then type `section.settings.heading` in the markup, and nothing tells you when the two stop matching. Misspell one and Shopify renders an empty string.

In Sect you declare the field once and use it as `@heading`. A typo is an error with a line number, before the file reaches your theme.

**[Try it in your browser](https://mfahadiqbalofcl.github.io/sect/)** · [VS Code extension](https://marketplace.visualstudio.com/items?itemName=mfahadiqbal.sect) · [Downloads](https://github.com/mfahadiqbalofcl/sect/releases/latest)

![A Sect file and its generated Liquid side by side in VS Code](docs/images/vscode.png)

## Example

````sect
section "Delivery bar"
class: delivery

setting show : checkbox default=true "Show message"
setting heading : text default="Free delivery" visible_if="{{ @show }}" "Message"

markup ```liquid
{% if @show %}
  <p class="delivery__text">{{ @heading | escape }}</p>
{% endif %}
```

stylesheet ```css
.delivery__text { text-align: center; }
```
````

That compiles to an ordinary section file: the markup with full `section.settings` paths, a `{% stylesheet %}` tag and a complete schema. The output has no runtime and no dependency on Sect. You can stop using it at any point and keep the Liquid.

## Install

**VS Code.** Search for "Sect for Shopify" in the Extensions view, or run `code --install-extension mfahadiqbal.sect`. You can also download the `.vsix` from the [latest release](https://github.com/mfahadiqbalofcl/sect/releases/latest) and run **Extensions: Install from VSIX**.

**Command line.** Needs Node 18 or newer. There are no other dependencies.

```sh
npm install -g https://github.com/mfahadiqbalofcl/sect/releases/download/v1.0.0/sect-cli-1.0.0.tgz
```

**Browser.** Open [Sect Studio](https://mfahadiqbalofcl.github.io/sect/). There is no account and nothing is uploaded: the compiler runs on the page and drafts stay in your browser. For offline use, download `sect-studio-1.0.0.html` from the release.

## Use it with a theme

Run this in the folder that holds your theme:

```sh
sect init --theme .
sect new section delivery-bar
sect dev
```

Edit `src/sections/delivery-bar.sect` and save. Sect writes `sections/delivery-bar.liquid`. Run `shopify theme dev` next to it, or let Sect start it for you with `sect dev --shopify --store your-store.myshopify.com`.

Already have sections? `sect import sections/old.liquid --dry-run` prints a Sect version of one, and refuses if the conversion would change anything.

## What it checks

- Unknown fields, with a suggestion when the name is close
- Fields you declared and never used
- Block fields used outside their loop, or on the wrong block type
- Setting types, attributes, defaults and range steps, against Shopify's published schema definitions
- Presets that refer to missing blocks or settings
- Unclosed Liquid tags and strings

Run `sect explain S201` for any code it reports.

## Your files are safe

Sect only overwrites Liquid that it wrote and nobody has edited since. If a file was changed by hand, the build stops and leaves it alone until you compare the two and choose to replace it. A source with errors never replaces the last good output.

## Limits

- Sect is not a full Liquid interpreter. Keep running [Theme Check](https://shopify.dev/docs/storefronts/themes/tools/theme-check) and test in the theme editor before you publish.
- It compiles sections. Files in `blocks/` and `snippets/` stay as normal Liquid, though a section can reference theme blocks.
- For a single section you will never touch again, plain Liquid is just as quick.

## Documentation

- [Language reference](docs/language.md)
- [Command line and configuration](docs/cli.md)
- [Studio, the browser editor](docs/studio.md)
- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)

## How it is tested

Every push runs on Linux, macOS and Windows, including the extension inside a real copy of VS Code. Before 1.0.0 the compiler was also run against every section in Shopify's Dawn and Horizon themes: 75 of the 79 with a schema came back byte for byte. The other four refer to settings or blocks that do not exist, which is what Sect is meant to catch.

## License

[MIT](LICENSE). The setting definitions come from Shopify's MIT-licensed `@shopify/theme-check-docs-updater`; see [the notice](docs/Shopify-Notice.md). Sect is an independent project and is not affiliated with Shopify.
