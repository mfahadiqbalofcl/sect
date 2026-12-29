"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  core = require("./core");
const read = (f) => fs.readFileSync(f, "utf8");
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
const slash = (s) => s.split(path.sep).join("/");
const fail = (msg, status = 2) => {
  throw Object.assign(Error(msg), { status });
};
const rel = (root, f) => slash(path.relative(root, f));
const inside = (root, f) => {
  let r = path.relative(root, f);
  return !path.isAbsolute(r) && r !== ".." && !r.startsWith(".." + path.sep);
};
function stat(f) {
  try {
    return fs.lstatSync(f);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
}
// Refuse to follow a symbolic link at f, or at any folder between f and root.
// Links above the project root are the user's own layout and are left alone.
function safe(f, root) {
  let d = path.resolve(f);
  const top = root && inside(root, d) ? path.resolve(root) : path.dirname(d);
  while (d !== top && d !== path.dirname(d)) {
    if (stat(d)?.isSymbolicLink()) fail("Refusing symbolic link " + d);
    d = path.dirname(d);
  }
  return f;
}
// Express a path the way the project root is written, so a file reached through
// a symlinked parent folder keeps one identity.
function locate(root, f) {
  const target = path.resolve(f);
  if (inside(root, target)) return target;
  try {
    const real = path.join(
      fs.realpathSync(path.dirname(target)),
      path.basename(target),
    );
    const base = fs.realpathSync(root);
    if (inside(base, real)) return path.join(root, path.relative(base, real));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  return target;
}
const pause = (ms) =>
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function replace(from, to) {
  for (let attempt = 1; ; attempt++) {
    try {
      return fs.renameSync(from, to);
    } catch (e) {
      // Windows briefly denies a rename while another program has the file open.
      if (!["EPERM", "EACCES", "EBUSY"].includes(e.code) || attempt > 5)
        throw e;
      pause(attempt * 15);
    }
  }
}
function atomic(f, bytes, root) {
  safe(f, root);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = path.join(
    path.dirname(f),
    ".sect-" + crypto.randomUUID() + ".tmp",
  );
  try {
    fs.writeFileSync(tmp, bytes, { flag: "wx" });
    replace(tmp, f);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
// The lock file holds the writer's process id. A lock whose process is gone was
// left by a crash and can be taken over.
function lockOwnerAlive(lock) {
  const pid = Number(read(lock));
  if (!Number.isInteger(pid) || pid < 1) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
}
function acquire(lock) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      if (attempt || lockOwnerAlive(lock)) break;
      fs.rmSync(lock, { force: true });
    }
  }
  fail("Sect writer busy. Retry after the active build.", 3);
}
function config(cwd) {
  let d = path.resolve(cwd);
  while (true) {
    let file = path.join(d, "sect.config.json");
    if (stat(file)) {
      let c;
      try {
        c = JSON.parse(read(safe(file)));
      } catch (e) {
        fail("Invalid config: " + e.message);
      }
      for (let k of Object.keys(c))
        if (
          ![
            "languageVersion",
            "source",
            "themeRoot",
            "outputs",
            "header",
            "watch",
            "extensions",
            "legacy",
            "writeOn",
            "schemaProfile",
          ].includes(k)
        )
          fail("Unknown config key " + k);
      let source = path.resolve(d, c.source || "src/sections"),
        theme = path.resolve(d, c.themeRoot || "theme");
      if (c.languageVersion && !["2", 2].includes(c.languageVersion))
        fail("Use languageVersion 2.");
      if (!inside(d, source) || !inside(d, theme))
        fail("Configured paths must stay in the project.");
      return {
        root: d,
        source,
        theme,
        out: path.join(theme, "sections"),
        config: c,
      };
    }
    if (d === path.dirname(d)) break;
    d = path.dirname(d);
  }
  return { root: path.resolve(cwd), source: path.resolve(cwd), config: {} };
}
function scan(dir, filter = /\.sect?$/) {
  let files = [];
  for (let e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      e.name.startsWith(".") ||
      e.name === "node_modules" ||
      e.isSymbolicLink()
    )
      continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...scan(p, filter));
    else if (e.isFile() && filter.test(e.name)) files.push(p);
  }
  return files.sort();
}
function resolver(root) {
  return (spec, from) => {
    const uri = path.resolve(path.dirname(from), spec);
    if (
      !inside(root, uri) ||
      !spec.endsWith(".fields") ||
      path.isAbsolute(spec)
    )
      fail("Only relative .fields imports inside the project are allowed.");
    if (!stat(safe(uri, root))?.isFile() || stat(uri).size > 512000)
      fail("Invalid partial " + spec);
    return { uri, text: read(uri) };
  };
}
function inputFiles(p, opt) {
  const target = locate(p.root, opt.input || p.source);
  if (!stat(safe(target, p.root))) fail("Source missing: " + target, 3);
  const d = fs.statSync(target);
  if (d.isDirectory()) {
    if (opt.o || opt.stdout)
      fail("A directory requires --out-dir, not -o or --stdout.");
    return scan(target);
  }
  if (!/\.sect?$/.test(target)) fail("Expected .sec or .sect.");
  return [target];
}
function plan(p, opt = {}, cache = new Map()) {
  const files = inputFiles(p, opt),
    seen = new Map(),
    jobs = [];
  if (!files.length) fail("No section sources found.");
  let known;
  const sourceSet = new Set(files.map((f) => f.toLowerCase()));
  for (const file of files) {
    const src = read(file),
      isLegacy = file.endsWith(".sec");
    const key = hash(src + JSON.stringify([opt.strict, p.config]));
    let prev = cache.get(file),
      res;
    if (
      prev?.key === key &&
      prev.res.ok &&
      prev.deps.every(([f, h]) => stat(safe(f, p.root)) && hash(read(f)) === h)
    )
      res = prev.res;
    else {
      const deps = [];
      res = core.analyze(src, {
        uri: file,
        legacy: isLegacy,
        strict: opt.strict,
        resolve: (s, from) => {
          const v = resolver(p.root)(s, from);
          deps.push([v.uri, hash(v.text)]);
          return v;
        },
      });
      cache.set(file, { res, key, deps });
    }
    let base = path.basename(file, path.extname(file)),
      slug = res.doc.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const dir = locate(p.root, opt.outDir || p.out || path.dirname(file));
    let name = p.config.outputs?.[rel(p.source, file)];
    if (!name && isLegacy && !opt.stdout && !opt.o) {
      known ??= manifest(p);
      const prior = Object.keys(known).find(
        (k) =>
          known[k].source === rel(p.root, file) &&
          path.dirname(path.resolve(p.root, k)) === dir,
      );
      if (prior) name = path.basename(prior);
    }
    name ||= (isLegacy && slug ? slug : base) + ".liquid";
    if (!opt.o && !opt.stdout && !/^[\w.-]+\.liquid$/.test(name))
      fail("Set a safe output filename for " + base);
    const dest = opt.o ? locate(p.root, opt.o) : path.join(dir, name);
    if (!opt.stdout) {
      if (sourceSet.has(dest.toLowerCase()) || !dest.endsWith(".liquid"))
        fail("S401 " + core.messages.S401);
      if (p.out && !inside(p.out, dest))
        fail("Output outside theme sections: " + dest);
      safe(dest, p.root);
      const info = stat(dest);
      if (info && (!info.isFile() || info.nlink > 1))
        fail("Unsafe destination: " + dest);
      const norm = dest.normalize("NFC").toLowerCase();
      if (seen.has(norm))
        fail(
          "S402 " + seen.get(norm) + " and " + file + " both target " + dest,
        );
      seen.set(norm, file);
    }
    let content = res.artifact?.liquid;
    if (p.config.header && content) {
      const header =
        "{% comment %}Generated by Sect from " +
        rel(p.root, file).replace(/[^\w.\/-]/g, "_") +
        ". Edit the source.{% endcomment %}";
      content = header + content;
    }
    jobs.push({
      file,
      dest,
      src,
      res,
      content,
      deps: cache.get(file).deps,
      delta: (content?.length || 0) - (res.artifact?.liquid.length || 0),
    });
  }
  return jobs;
}
function manifest(p) {
  const state = safe(path.join(p.root, ".sect", "outputs.json"), p.root);
  return stat(state) ? JSON.parse(read(state)) : {};
}
function commit(p, jobs, { adopt = false, force = false } = {}) {
  if (jobs.some((j) => !j.res.ok)) fail("Invalid source.", 1);
  const state = safe(path.join(p.root, ".sect"), p.root),
    lock = path.join(state, "writer.lock");
  fs.mkdirSync(state, { recursive: true });
  acquire(lock);
  try {
    const data = manifest(p),
      file = path.join(state, "outputs.json");
    for (let j of jobs) {
      const key = rel(p.root, j.dest),
        old = data[key],
        info = stat(safe(j.dest, p.root));
      if (info && (!info.isFile() || info.nlink > 1))
        fail("Unsafe destination: " + j.dest);
      const current = info ? hash(read(j.dest)) : null,
        same = current === hash(j.content),
        // Sect wrote this file and nobody has edited it since.
        untouched = !!old && old.hash === current;
      if (adopt && !same)
        fail("Only identical existing outputs can be adopted.", 1);
      if (
        old &&
        old.source !== rel(p.root, j.file) &&
        stat(path.resolve(p.root, old.source))
      )
        fail("S402 " + key + " belongs to " + old.source);
      if (info && !same && !untouched && !force)
        throw Object.assign(
          Error("S403 " + core.messages.S403 + " " + j.dest),
          { status: 1, code: "S403", dest: j.dest },
        );
      j.prev = current;
    }
    for (const j of jobs) {
      if (
        read(j.file) !== j.src ||
        j.deps.some(([file, h]) => hash(read(safe(file, p.root))) !== h)
      )
        fail("Newer source exists. Retry.", 1);
      const key = rel(p.root, j.dest),
        next = hash(j.content);
      j.changed = j.prev !== next;
      if (
        !adopt &&
        !j.changed &&
        data[key]?.sourceHash === hash(j.src + JSON.stringify(j.deps)) &&
        stat(safe(path.resolve(p.root, data[key].map), p.root))
      )
        continue;
      if ((stat(safe(j.dest, p.root)) ? hash(read(j.dest)) : null) !== j.prev)
        fail("S403 Output changed during build.", 1);
      const map = path.join(state, "maps", hash(key) + ".json");
      const origins = j.res.artifact.origins.map((o) => ({
        ...o,
        outStart: o.outStart + j.delta,
        outEnd: o.outEnd + j.delta,
        source: { ...o.source, uri: rel(p.root, o.source.uri) },
      }));
      atomic(map, JSON.stringify({ file: key, hash: next, origins }), p.root);
      if (j.changed) atomic(j.dest, j.content, p.root);
      data[key] = {
        source: rel(p.root, j.file),
        hash: next,
        sourceHash: hash(j.src + JSON.stringify(j.deps)),
        map: rel(p.root, map),
      };
      atomic(file, JSON.stringify(data, null, 2) + "\n", p.root);
    }
  } finally {
    fs.unlinkSync(lock);
  }
}
function watch(p, opt, callback) {
  let stamp = "",
    cache = new Map(),
    busy = false,
    lastError = "";
  function signature(file) {
    let st = stat(safe(file, p.root));
    if (!st) return "gone";
    return opt.poll
      ? hash(read(file))
      : [st.ino, st.size, st.mtimeMs, st.ctimeMs].join(":");
  }
  function tick() {
    if (busy) return;
    busy = true;
    try {
      const current = config(p.root);
      const files = inputFiles(current, opt);
      const sig = hash(
        JSON.stringify(current) +
          files.map((f) => f + signature(f)).join("|") +
          [...cache.values()]
            .flatMap((x) => x.res.dependencies)
            .map(signature)
            .join("|") +
          (![...cache.values()].every((x) => x.res.ok)
            ? scan(current.source, /\.fields$/)
                .map((f) => f + hash(read(f)))
                .join("")
            : ""),
      );
      if (stamp === sig) return;
      stamp = sig;
      if (!files.length) {
        callback("No sources. Retaining last output.", []);
        return;
      }
      for (let old of cache.keys()) if (!files.includes(old)) cache.delete(old);
      const jobs = plan(current, opt, cache);
      lastError = "";
      if (jobs.every((j) => j.res.ok)) commit(current, jobs);
      callback(null, jobs);
    } catch (e) {
      if (e.message.includes("busy") || e.message.includes("Newer source"))
        stamp = "";
      if (e.message !== lastError) callback(e.message, []);
      lastError = e.message;
    } finally {
      busy = false;
    }
  }
  tick();
  let interval = setInterval(
    tick,
    opt.poll ? 175 : Math.max(40, Number(p.config.watch?.debounceMs) || 85),
  );
  return () => clearInterval(interval);
}
module.exports = {
  read,
  hash,
  fail,
  inside,
  rel,
  stat,
  safe,
  atomic,
  config,
  scan,
  resolver,
  plan,
  manifest,
  commit,
  watch,
};
