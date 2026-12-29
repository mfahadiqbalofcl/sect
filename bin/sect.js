#!/usr/bin/env node
"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const c = require("../lib/core"),
  p = require("../lib/project"),
  u = require("../lib/util");
const help = `Sect ${c.version}
Compiles .sect files to Shopify section Liquid.

Usage: sect <command> [options]

Project
  init [--theme theme]           Create sect.config.json and the source folders
  new section <name>             Add a section (--template banner|video|slides|offer)
  dev                            Build on save (--shopify --store name.myshopify.com)
  studio                         Open the browser editor (--port 4173 --host 127.0.0.1)
  doctor                         Show the resolved paths and versions

Build
  build [file|folder|-]          Compile (-o file | --out-dir folder | --stdout | --force)
  check [path]                   Report problems, write nothing (--strict --format json)
  watch [path]                   Rebuild on save (--poll --out-dir folder)
  diff [file]                    Compare with the Liquid already in the theme
  adopt <file>                   Record an identical existing Liquid file as Sect output

Source
  fmt [path]                     Format declarations (--check | --dry-run)
  fix [path]                     Apply suggested fixes (--dry-run)
  import <file.liquid> --dry-run Print a Sect version of an existing section
  migrate --dry-run              List the steps for moving .sec files to .sect
  explain <code>                 Describe a diagnostic such as S201

Docs: https://github.com/mfahadiqbalofcl/sect`;
const say = console.log,
  err = console.error;
function main(args) {
  if (args.includes("--version") || args.includes("-v")) return say(c.version);
  if (!args.length || args.includes("--help") || args.includes("-h"))
    return say(help);
  const cmd = args.shift(),
    flags = {},
    pos = [];
  const allowed = {
    adopt: "",
    init: "theme",
    new: "template",
    build: "strict force o out-dir stdout stdin-filename",
    check: "strict format stdin-filename",
    dev: "out-dir strict poll shopify store",
    watch: "out-dir strict poll",
    studio: "host port",
    doctor: "",
    fmt: "check dry-run",
    fix: "dry-run",
    diff: "",
    import: "dry-run",
    migrate: "dry-run",
    explain: "",
  };
  if (!Object.hasOwn(allowed, cmd)) p.fail("Unknown command " + cmd);
  while (args.length) {
    const a = args.shift();
    if (!a.startsWith("-") || a === "-") {
      pos.push(a);
      continue;
    }
    const k = a === "-o" ? "o" : a.slice(2);
    if (
      !allowed[cmd].split(" ").includes(k) ||
      !k ||
      k in flags ||
      (a !== "-o" && !a.startsWith("--"))
    )
      p.fail("Unknown or duplicate flag " + a);
    if (
      [
        "theme",
        "o",
        "out-dir",
        "stdin-filename",
        "format",
        "template",
        "host",
        "store",
        "port",
      ].includes(k)
    ) {
      if (!args.length || args[0].startsWith("-")) p.fail("Missing value " + a);
      flags[k] = args.shift();
    } else flags[k] = true;
  }
  let [input, name] = pos;
  if (
    pos.length >
    (cmd === "new" ? 2 : ["init", "doctor", "studio"].includes(cmd) ? 0 : 1)
  )
    p.fail("Unexpected argument");
  const opt = { input, outDir: flags["out-dir"], ...flags },
    cwd = process.cwd(),
    project = p.config(cwd);
  if ([opt.o, opt.stdout, opt.outDir].filter(Boolean).length > 1)
    p.fail("Use one output mode");
  if (flags.format && flags.format !== "json") p.fail("Use --format json");
  if (opt.store && !/^[a-z0-9][a-z0-9-]*(\.myshopify\.com)?$/i.test(opt.store))
    p.fail("Use --store your-store.myshopify.com");
  if (cmd === "init") {
    let themeRoot = flags.theme || "theme";
    if (!p.inside(cwd, path.resolve(themeRoot)))
      p.fail("Theme must be inside this workspace.");
    const file = path.resolve("sect.config.json");
    if (p.stat(file)) p.fail("Already initialized.");
    for (let d of ["src/sections", path.join(themeRoot, "sections")])
      fs.mkdirSync(p.safe(path.resolve(d), cwd), { recursive: true });
    fs.writeFileSync(
      file,
      JSON.stringify(
        {
          languageVersion: "2",
          source: "src/sections",
          themeRoot,
          outputs: {},
        },
        null,
        2,
      ) + "\n",
      { flag: "wx" },
    );
    return say("Sect ready. Run sect new section hero");
  }
  if (cmd === "new") {
    let template = flags.template || "banner";
    if (
      input !== "section" ||
      !name ||
      !/^[a-zA-Z][\w-]*$/.test(name) ||
      !["banner", "slides", "offer", "video"].includes(template)
    )
      p.fail("Use sect new section hero --template banner");
    const target = p.safe(
      path.join(project.source, name + ".sect"),
      project.root,
    );
    fs.mkdirSync(project.source, { recursive: true });
    fs.writeFileSync(
      target,
      p
        .read(path.join(__dirname, "../examples", template + ".sect"))
        .replace(
          /^section ".+"/,
          'section "' +
            name
              .replace(/[-_]/g, " ")
              .replace(/\b\w/g, (x) => x.toUpperCase()) +
            '"',
        ),
      { flag: "wx" },
    );
    return say("Created " + target);
  }
  if (cmd === "doctor")
    return say(
      JSON.stringify(
        {
          ...project,
          version: c.version,
          node: process.version,
          watch: "content polling",
          writer: p.stat(path.join(project.root, ".sect/writer.lock"))
            ? "busy"
            : "available",
        },
        null,
        2,
      ),
    );
  if (cmd === "studio")
    return require("../lib/server").serve({
      port: Number(opt.port || process.env.PORT || 4173),
      host: opt.host || process.env.SECT_HOST || "127.0.0.1",
    });
  if (cmd === "explain")
    return say(c.messages[input] || p.fail("Unknown diagnostic " + input));
  if (cmd === "import") {
    if (!input || !flags["dry-run"]) p.fail("Use import file.liquid --dry-run");
    return process.stdout.write(u.importLiquid(p.read(input)));
  }
  function display(jobs) {
    let ds = jobs.flatMap((j) => j.res.diagnostics);
    if (opt.format === "json")
      say(
        JSON.stringify({
          version: c.version,
          diagnostics: ds,
          files: jobs.length,
        }),
      );
    else
      for (let d of ds)
        err(
          d.span.uri +
            ":" +
            d.line +
            ":" +
            d.column +
            " " +
            d.severity +
            " " +
            d.code +
            " " +
            d.message,
        );
    return jobs.every((j) => j.res.ok);
  }
  if (input === "-") {
    if (!["build", "check"].includes(cmd) || (cmd === "build" && !opt.stdout))
      p.fail("Use stdin with --stdout or check");
    let res = c.analyze(fs.readFileSync(0, "utf8"), {
      uri: path.resolve(flags["stdin-filename"] || "stdin.sect"),
      strict: opt.strict,
      resolve: p.resolver(project.root),
    });
    if (!display([{ res }])) process.exitCode = 1;
    else if (opt.stdout) process.stdout.write(res.artifact.liquid);
    return;
  }
  if (["watch", "dev"].includes(cmd)) {
    let child;
    const stop = p.watch(project, opt, (error, jobs) => {
      if (error) return err(error);
      if (!display(jobs))
        return err("Build stopped. The last good output is unchanged.");
      for (let j of jobs) if (j.changed) err("✓ " + j.dest);
      if (opt.shopify && !child) {
        // npm installs shopify as a .cmd file on Windows, which needs a shell.
        const shell = process.platform === "win32",
          theme = project.theme || cwd;
        if (shell && theme.includes("%"))
          return err("Preview unavailable: the theme path contains %.");
        child = spawn(
          "shopify",
          [
            "theme",
            "dev",
            "--path",
            shell ? `"${theme}"` : theme,
            ...(opt.store ? ["--store", opt.store] : []),
          ],
          {
            stdio: "inherit",
            shell,
            // Never run a "shopify" file that sits in the project itself.
            env: { ...process.env, NoDefaultCurrentDirectoryInExePath: "1" },
          },
        );
        child.on("error", (e) => err("Preview unavailable: " + e.message));
        child.on("exit", (code) => err("Preview stopped " + code));
      }
    });
    for (let sig of ["SIGINT", "SIGTERM"])
      process.once(sig, () => {
        stop();
        if (child) child.kill();
      });
    return err("Sect watching " + (input || project.source));
  }
  if (cmd === "adopt" && !input) p.fail("Use sect adopt file.sect");
  let jobs = p.plan(project, opt);
  if (cmd === "fmt" || cmd === "fix") {
    for (let j of jobs) {
      let next = j.src;
      if (cmd === "fmt") next = u.format(next);
      else
        for (let fix of j.res.diagnostics
          .flatMap((d) => d.fixes || [])
          .filter((x) => x.span.uri === j.file)
          .sort((a, b) => b.span.start - a.span.start))
          next =
            next.slice(0, fix.span.start) + fix.text + next.slice(fix.span.end);
      if (next !== j.src) {
        if (flags.check) {
          err("Needs formatting " + j.file);
          process.exitCode = 1;
        } else if (flags["dry-run"]) say(j.file + "\n" + next);
        else {
          let result = c.analyze(next, {
            uri: j.file,
            resolve: p.resolver(project.root),
          });
          if (
            !result.ok ||
            (cmd === "fmt" &&
              j.res.artifact?.liquid !== result.artifact?.liquid) ||
            p.read(j.file) !== j.src
          )
            p.fail("Unsafe transformation: " + j.file, 1);
          p.atomic(j.file, next);
        }
      }
    }
    return;
  }
  if (cmd === "migrate") {
    if (!flags["dry-run"]) p.fail("Migration is review-only. Use --dry-run");
    return say(
      JSON.stringify(
        jobs.map((j) => ({
          source: p.rel(project.source, j.file),
          next: path.basename(j.file).replace(/\.sec$/, ".sect"),
          preserveOutput: path.basename(j.dest),
          review: j.res.diagnostics,
          actions: j.file.endsWith(".sec")
            ? [
                "Insert endblock at old block boundaries",
                "Map previous filename before renaming",
                "Review legacy limit as max_blocks",
              ]
            : [],
        })),
        null,
        2,
      ),
    );
  }
  if (!display(jobs)) {
    process.exitCode = 1;
    return;
  }
  if (cmd === "diff")
    return say(
      JSON.stringify(
        jobs.map((j) => ({
          file: j.file,
          changes: p.stat(j.dest)
            ? u.diff(u.schemaOf(p.read(j.dest)), j.res.artifact.schema)
            : ["New section"],
        })),
        null,
        2,
      ),
    );
  if (cmd === "check") return;
  if (opt.stdout) return process.stdout.write(jobs[0].content);
  p.commit(project, jobs, { adopt: cmd === "adopt", force: opt.force });
  for (const j of jobs) err((j.changed ? "✓ " : "= ") + j.dest);
}
try {
  main(process.argv.slice(2));
} catch (e) {
  err("sect: " + e.message);
  process.exitCode = e.status || 3;
}
