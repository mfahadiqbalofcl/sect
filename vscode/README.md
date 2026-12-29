# Sect for Shopify

Write a Shopify section in one short file. Every save builds the Liquid and the `{% schema %}`, and a misspelled setting shows up as an error while you type.

![A Sect file and its generated Liquid side by side](https://raw.githubusercontent.com/mfahadiqbalofcl/sect/main/docs/images/vscode.png)

To look around without installing anything, open [Sect Studio](https://mfahadiqbalofcl.github.io/sect/) in your browser.

## Try it

1. Open your theme folder and trust it.
2. Create `src/hero.sect`, type `sect` and accept the snippet.
3. Save. The section is written to `sections/hero.liquid`.

````sect
section "Hero"

setting heading : text default="Welcome" "Heading"
setting image : image_picker "Image"

markup ```liquid
{% if @image %}{{ @image | image_url: width: 1600 | image_tag }}{% endif %}
<h1>{{ @heading | escape }}</h1>
```
````

`@heading` becomes `section.settings.heading`. Inside a block loop, `@@title` becomes that block's setting.

## Features

- **Build on save.** Files with errors never replace your last good output.
- **Live preview.** See the generated Liquid or schema beside the source, and jump from a line of Liquid back to where it came from.
- **Diagnostics** for unknown and unused fields, wrong setting attributes, invalid defaults and unclosed tags. Close misspellings get a quick fix.
- **Completion** for setting types, attributes and your own fields.
- **Go to definition, find references, rename and format.**
- **Protection for hand edits.** If a Liquid file was changed outside Sect, you can compare both versions before replacing it.

## Commands

| Command | What it does |
|---|---|
| Sect: Build Active Section | Compile the open file now |
| Sect: Open Liquid Preview to the Side | Show the generated Liquid as you type |
| Sect: Open Schema Preview to the Side | Show the generated schema as JSON |
| Sect: Go to Source from Liquid Preview | Jump from the preview to the source line |

## Settings

| Setting | Default | What it does |
|---|---|---|
| `sect.buildOnSave` | `true` | Write the Liquid file on save. Turn it off while `sect dev` is running. |
| `sect.outDir` | `sections` | Output folder, used when the project has no `sect.config.json`. |

## Learn more

[Language reference](https://github.com/mfahadiqbalofcl/sect/blob/main/docs/language.md) · [Command line](https://github.com/mfahadiqbalofcl/sect/blob/main/docs/cli.md) · [Report a problem](https://github.com/mfahadiqbalofcl/sect/issues)

The extension sends no telemetry and makes no network requests. MIT licensed. Sect is an independent project and is not affiliated with Shopify.
