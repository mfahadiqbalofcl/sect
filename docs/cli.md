# Command line and configuration

## Commands

| Command | What it does |
|---|---|
| `sect init --theme .` | Create `sect.config.json` and the source folder |
| `sect new section hero --template banner` | Add a section from a template: `banner`, `slides`, `offer` or `video` |
| `sect dev` | Rebuild on save |
| `sect build` | Compile the project, or one file or folder |
| `sect build hero.sect -o out.liquid` | Choose the output file |
| `sect build - --stdout` | Read from standard input, write to standard output |
| `sect check --strict` | Report problems without writing. Strict turns warnings into errors. |
| `sect check --format json` | The same, for CI and other tools |
| `sect diff` | List settings, blocks and options that would be removed or changed |
| `sect fmt`, `sect fmt --check` | Format declarations, or only check them |
| `sect fix --dry-run` | Preview suggested fixes. Run it without the flag to apply them. |
| `sect import old.liquid --dry-run` | Print a Sect version of an existing section |
| `sect explain S201` | Describe a diagnostic |
| `sect doctor` | Show the paths in use |
| `sect studio` | Start the [browser editor](studio.md) |

Exit codes: `0` success, `1` problems in a source file, `2` wrong usage or configuration, `3` file system error.

## Configuration

`sect.config.json` sits at the root of the project:

```json
{
  "languageVersion": "2",
  "source": "src/sections",
  "themeRoot": "theme",
  "outputs": { "hero.sect": "hero-banner.liquid" },
  "header": false,
  "watch": { "debounceMs": 85 }
}
```

| Key | Meaning |
|---|---|
| `source` | Folder with your `.sect` files |
| `themeRoot` | The theme. Output goes to its `sections` folder. |
| `outputs` | Output names that differ from the source name |
| `header` | Add a comment naming the source file to each output |

Without a config file, the command line writes next to the source and the VS Code extension writes to `sections`.

## Overwriting

Sect records what it wrote in a `.sect` folder. You do not need to commit it. On a fresh clone, output that matches the source is accepted as it is.

When a Liquid file has content Sect did not write, the build stops with `S403`. Run `sect diff` or compare the files, then either move the change into the source or replace the file with `sect build --force`.

Deleting a source does not delete its Liquid, because templates may still use the section.

## Using it from Node

```js
const { analyze } = require("sect-shopify");
const result = analyze(source, { uri: "hero.sect" });

result.ok;                // false when there are errors
result.diagnostics;       // code, message, line, column and suggested fixes
result.artifact?.liquid;  // the compiled section
result.artifact?.schema;  // the schema as an object
```
