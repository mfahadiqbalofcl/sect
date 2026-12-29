# Language reference

A `.sect` file has three parts: a title, declarations, and fenced blocks of code. Declarations are one per line. Lines that start with `#` or `//` are comments.

## Title and section options

````sect
section "Product highlights"
tag: section
class: highlights
limit: 1
max_blocks: 6
enabled_on: {"templates":["product"]}

setting heading : text "Heading"

markup ```liquid
<h2>{{ @heading | escape }}</h2>
```
````

| Option | Meaning |
|---|---|
| `tag` | Wrapper element: `article`, `aside`, `div`, `footer`, `header` or `section` |
| `class` | Extra class on the wrapper |
| `limit` | How many times the section can be added to a template, 1 or 2 |
| `max_blocks` | How many blocks a merchant can add, 1 to 50 |
| `enabled_on`, `disabled_on` | Where the section is allowed. Use one of them, as JSON. |
| `locales`, `default` | Passed to the schema as JSON |

## Settings

```text
setting <id> : <type> [name=value ...] ["Label"]
```

Every Shopify section input type works. The label is optional and falls back to the id, so `button_text` becomes "Button Text".

```text
setting heading  : text default="Hello" info="Keep it short" "Heading"
setting overlay  : range min=0 max=100 step=5 unit="%" default=40 "Overlay"
setting layout   : select options=[left,right] default="left" "Layout"
setting film     : video_url accept=[youtube,vimeo] "Film"
setting subtitle : text visible_if="{{ @heading }}" "Subtitle"
```

- `options=[left,right]` creates labels for you. Use `options=[left:On the left,right:On the right]` to write your own, or JSON objects when you need groups.
- `range` needs `min` and `max`, and a `default` that lands on a step.
- `header "Text"` and `paragraph "Text"` add sidebar text.

## Markup

Use a field by name inside Liquid tags and output:

| You write | You get |
|---|---|
| `{{ @heading }}` | `{{ section.settings.heading }}` |
| `{% if @show %}` | `{% if section.settings.show %}` |
| `{{ @@title }}` | `{{ block.settings.title }}` for the current loop |
| `{% for block in blocks %}` | `{% for block in section.blocks %}` |

Everything else is copied as you wrote it. An `@` in CSS, an email address, a quoted string, `{% raw %}` or a comment is left alone. Full paths such as `section.settings.heading` still work and are checked too.

Add a `stylesheet` or `javascript` fence for the section's assets. These cannot contain Liquid, which is Shopify's rule.

If your code contains three backticks, open and close the fence with four.

## Blocks

````sect
section "Slides"
max_blocks: 4

block slide "Slide"
  setting title : text "Title"
endblock

markup ```liquid
{% for slide in blocks %}
  <p {{ slide.shopify_attributes }}>{{ @@title | escape }}</p>
{% endfor %}
```
````

`shopify_attributes` lets a merchant click the block in the theme editor. Sect warns when it is missing.

### App and theme blocks

| Declaration | Schema |
|---|---|
| `block @app` | Accept app blocks |
| `block @theme` | Accept any block in the theme's `blocks/` folder |
| `block _divider @theme` | Accept one named theme block |

Render them with `{% content_for 'blocks' %}`. Shopify does not allow theme blocks and local blocks in the same section, so Sect reports that as an error.

````sect
section "Flexible content"

block @theme
block @app

markup ```liquid
{% content_for 'blocks' %}
```
````

## Presets

Every section gets one preset named after it, so it appears in the theme editor. To write your own, use one JSON object per line:

```text
preset {"name":"Sale","settings":{"heading":"Weekend sale"}}
preset {"name":"Three slides","blocks":[{"type":"slide"},{"type":"slide"},{"type":"slide"}]}
```

`preset: slide slide` is a short form that only lists blocks. `presets: none` leaves the section out of the picker.

## Shared fields

Put declarations you reuse in a `.fields` file:

```text
# _heading.fields
setting heading : text "Heading"
```

Then import it under a name and use that name as a prefix:

```text
use "./_heading.fields" as hero
```

`{{ @hero.heading }}` reads the setting, which is saved in the schema as `hero_heading`.

## Older .sec files

Files from Sect 0.1 still build. They differ from `.sect` in three ways: blocks need no `endblock`, `limit:` means `max_blocks`, and the output is named after the title instead of the file. `sect migrate --dry-run` lists what to change.
