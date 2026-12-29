"use strict";
const http = require("node:http"),
  crypto = require("node:crypto"),
  path = require("node:path"),
  fs = require("node:fs");
const { safe, atomic, stat, read, fail } = require("./project");
const { analyze } = require("./core");
const digest = (s) => crypto.createHash("sha256").update(s).digest();
const sameSecret = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));
function serve({
  host = "127.0.0.1",
  port = 4173,
  root = process.env.SECT_DATA || ".sect/studio",
  token = process.env.SECT_TOKEN,
} = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) fail("Invalid port");
  const local = ["127.0.0.1", "localhost", "::1"].includes(host);
  if (!local && (!token || token.length < 24))
    fail("Set SECT_TOKEN (24+ characters) before using a network interface.");
  const dir = safe(path.resolve(root), process.cwd());
  fs.mkdirSync(dir, { recursive: true });
  const html = read(path.join(__dirname, "../web/dist/index.html")).replace(
    "<html ",
    "<html data-server ",
  );
  const server = http.createServer(async (req, res) => {
    function reply(status, data) {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(data));
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      if (
        local &&
        !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(
          req.headers.host || "",
        )
      )
        return reply(403, { error: "Invalid host" });
      if (
        req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host
      )
        return reply(403, { error: "Use the same origin" });
      if (req.url === "/" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(html);
      }
      if (
        req.headers["x-sect-client"] !== "studio" ||
        (token &&
          !sameSecret(req.headers.authorization || "", "Bearer " + token))
      )
        return reply(401, { error: "Enter your Studio key." });
      if (req.url === "/api/files" && req.method === "GET")
        return reply(
          200,
          fs
            .readdirSync(dir)
            .filter((x) => /^[\w-]+\.sect?\.json$/.test(x))
            .map((x) => x.slice(0, -5)),
        );
      const match = req.url.match(
        /^\/api\/files\/([A-Za-z0-9_-]{1,90}\.sect?)$/,
      );
      if (!match) return reply(404, { error: "Unknown path" });
      const name = match[1],
        file = safe(path.join(dir, name + ".json"));
      const current = () =>
        stat(file) ? JSON.parse(read(file)) : { revision: 0 };
      if (req.method === "GET") return reply(200, current());
      if (req.method !== "PUT") return reply(405, { error: "Use PUT" });
      let body = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        body += part;
        if (body.length > 524288)
          return reply(413, { error: "Draft is too large" });
      }
      const { source, base } = JSON.parse(body);
      if (typeof source !== "string" || source.length > 256000)
        return reply(400, { error: "Invalid source or over 256k characters" });
      let prev = current();
      if (!Number.isSafeInteger(prev.revision))
        return reply(400, {
          error: "The saved copy of this draft is damaged.",
        });
      if (base !== prev.revision)
        return reply(409, {
          error:
            "Newer remote revision. Download your local source before reloading.",
          revision: prev.revision,
        });
      const revision = base + 1,
        r = analyze(source, { uri: name, revision });
      const record = {
        revision,
        source,
        good: r.ok ? { revision, liquid: r.artifact.liquid } : prev.good,
      };
      // Point to a revision only after its immutable source and artifact exist.
      const revDir = path.join(dir, "history", name, String(revision));
      atomic(path.join(revDir, name), source, dir);
      if (r.ok)
        atomic(
          path.join(revDir, name.replace(/\.sect?$/, ".liquid")),
          r.artifact.liquid,
          dir,
        );
      atomic(file, JSON.stringify(record), dir);
      return reply(200, {
        revision,
        ok: r.ok,
        diagnostics: r.diagnostics,
        goodRevision: record.good?.revision,
      });
    } catch (e) {
      reply(400, { error: "Unable to process this draft." });
    }
  });
  server.on("error", (e) => {
    console.error("Studio: " + e.message);
    process.exitCode = 3;
  });
  server.listen(port, host, () =>
    console.error(
      "Sect Studio at http://" + host + ":" + server.address().port,
    ),
  );
  return server;
}
module.exports = { serve };
