<img src="icon.png" alt="Sect" width="84" align="right">

# Sect

Write a Shopify section once. Get the Liquid and its `{% schema %}` back, always matching.

Building a custom section means saying everything twice. You declare a `heading` setting in the schema JSON, then you type `section.settings.heading` into the markup, and from then on you keep the ids, types, and defaults lined up in your head. Miss one and the section quietly breaks in the theme editor. Every section, every time.

Sect kills the double entry. You describe the section in one short file. It writes the finished `sections/*.liquid` — markup and schema — and the two can't drift, because you only wrote each field once.

The output passes Shopify's own Theme Check. What comes out drops straight into a theme.

## What it looks like

You write this:

````
section "Hero Banner"
class: hero-banner
max_blocks: 3
preset: cta

setting heading : text        default="Welcome"  "Heading"
setting bg      : image_picker                    "Background image"
setting overlay : range        min=0 max=100 step=5 unit="%" default=40  "Overlay"

block cta "Call to action"
setting label : text default="Shop now" "Button label"
setting link  : url                      "Button link"

markup ```
<div class="hero-banner" style="--overlay: {{ @overlay }}">
  {% if @bg %}{{ @bg | image_url: width: 2200 | image_tag: alt: @heading }}{% endif %}
  <h1>{{ @heading }}</h1>
  {% for block in blocks %}
    <a href="{{ @@link }}" {{ block.shopify_attributes }}>{{ @@label }}</a>
  {% endfor %}
</div>
```
````

You get a complete `hero-banner.liquid`: the markup above with `@heading` turned into `{{ section.settings.heading }}`, `@@label` into `{{ block.settings.label }}`, the block loop wired up, and a full `{% schema %}` block generated underneath — settings, block, preset, and all. You never touch the JSON.

## Install

Node 18 or newer, no dependencies.

```bash
git clone https://github.com/mfahadiqbalofcl/sect.git
cd sect && npm link      # makes `sect` a command everywhere
```

Or run it in place with `node sect.js`.

## Three commands

```bash
sect init hero                              # drop a starter hero.sec in this folder
sect build hero.sec -o sections/hero.liquid # compile one file
sect build src/sections --out-dir sections  # compile a whole folder
sect watch src/sections --out-dir sections  # rebuild on every save
```

`watch` is the one you'll leave running. Keep your `.sec` files in `src/sections/`, point `--out-dir` at the theme's real `sections/`, and run `shopify theme dev` alongside it. Save a `.sec`, the section updates live.

## The language

A `.sec` file is line-oriented. Keywords start the lines; there's no punctuation to trip over.

### Settings

```text
setting <id> : <type> [attr=value ...] ["Label"]
```

The `<type>` is passed straight through to the schema, so every Shopify input works — `text`, `richtext`, `image_picker`, `url`, `color`, `range`, `select`, `checkbox`, `collection`, `product`, `color_scheme`, and the rest. There's no mapping table to fall out of date when Shopify adds one.

- Attributes: `default=`, `min=`, `max=`, `step=`, `unit=`, `info=`, `placeholder=`, and `options=[a,b,c]` (or `options=[a:Label A,b:Label B]`).
- A trailing `"quoted string"` is the label. Skip it and the id gets title-cased.
- `range` needs `min` and `max`. `select` and `radio` need `options`. Leave them out and you get a clear error with the line number, not a broken editor.
- `header "Text"` makes a sidebar heading; `paragraph "Text"` makes help text. Both become `content`, never an id.

### Blocks

```text
block <type> ["Name"]
```

Every `setting` after a `block` line belongs to that block until the next `block` or the `markup`. `max_blocks:` caps them. `preset:` seeds the theme-editor preset — `preset: cta cta logo` gives a merchant two CTAs and a logo out of the box.

### Markup

Everything between the ` ``` ` fences is your own Liquid and HTML, copied out untouched except for three shorthands:

| You write | You get |
|---|---|
| `@name` | `section.settings.name` |
| `@@name` | `block.settings.name` |
| `{% for block in blocks %}` | `{% for block in section.blocks %}` |

That's the whole trick. Write the field name, not the path.

### The lint that keeps it honest

The compiler cross-checks your markup against your fields both ways. Reference `@headng` when the field is `heading`, and it tells you. Declare a `subtitle` field and never use it, and it tells you that too. A block loop missing `{{ block.shopify_attributes }}` — the bit the theme editor needs to let merchants click a block — gets flagged before you ship it.

## VS Code

There's an extension in [`vscode/`](vscode/). It highlights `.sec` files and compiles them on save, so you never touch the terminal once it's set up. Errors show up as red squiggles on the line that broke; lint warnings show up as yellow.

Grab [`vscode/sect-vscode-0.1.0.vsix`](vscode/sect-vscode-0.1.0.vsix), then run **Extensions: Install from VSIX…** in VS Code. Point `sect.outDir` at your theme's `sections/` folder in settings and you're done.

## What it won't do

Worth being straight about the edges:

- **It doesn't design anything.** You still write the HTML and CSS. Sect handles the plumbing between your markup and the schema, not how the section looks.
- **For a one-off section** you'll build once and never reopen, writing the Liquid by hand is about as quick. The payoff shows up when you build a lot of sections and keep changing them.
- **It's version 0.1.** The core is solid and tested, but the surface is small on purpose.

## How it works

Sect transpiles. It doesn't run anything at request time, and it invents no new runtime. The file it hands you is ordinary Liquid a Shopify developer can read, edit, and commit like any other section. That's deliberate — you can walk away from Sect on any given section and keep the output, no lock-in, no framework to rip out later.

There are 26 tests in [`test/`](test/), and every example in [`examples/`](examples/) is checked against Shopify Theme Check.

## License

MIT.
