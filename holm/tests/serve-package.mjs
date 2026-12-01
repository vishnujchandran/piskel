// Only start locally, from repo root. Never included in dist/holm.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Readable } from "node:stream";
import { host } from "./fixture.mjs";
const pkg = path.resolve(process.argv[2] ?? "dist/holm"),
  // An optional loopback-only visual review supplies static files, never API code.
  overlay = process.argv[3] ? fs.realpathSync(process.argv[3]) : null,
  web = path.join(pkg, "web"),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sprite-test-"));
fs.cpSync(path.join(pkg, "api"), tmp, { recursive: true });
fs.writeFileSync(path.join(tmp, "package.json"), '{"type":"module"}');
const api = (await import(pathToFileURL(path.join(tmp, "main.js")))).default,
  environment = host(),
  port = Number(process.env.PISKEL_TEST_PORT ?? 15262),
  origin = `http://127.0.0.1:${port}`;
const headers = JSON.parse(fs.readFileSync(path.join(pkg, "holm.json"))).web
  .headers[0].set;
const mimes = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".svg": "image/svg+xml",
  ".gif": "image/gif",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".piskel": "application/json",
  ".txt": "text/plain",
  ".webmanifest": "application/manifest+json"
};
const server = http.createServer(async (req, res) => {
  try {
    if (req.headers.host !== `127.0.0.1:${port}`) {
      res.writeHead(400);
      return res.end();
    }
    const u = new URL(req.url, origin),
      pathname = decodeURIComponent(u.pathname);
    if (u.origin !== origin) {
      res.writeHead(400);
      return res.end();
    }
    if (pathname === "/auth/logout" && req.method === "POST") {
      res.writeHead(200, { "set-cookie": "fixture=; Max-Age=0; Path=/" });
      return res.end("{}");
    }
    if (pathname.startsWith("/api/")) {
      const id = (req.headers.cookie || "").match(
        /(?:^|; )fixture=(alice|bob)(?:;|$)/
      )?.[1];
      const init = { method: req.method, headers: req.headers };
      if (!["GET", "HEAD"].includes(req.method))
        Object.assign(init, { body: Readable.toWeb(req), duplex: "half" });
      const r = await api.fetch(new Request(u, init), environment(id));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    if (pathname === "/p/create/sprite" || pathname === "/kids") {
      res.writeHead(308, { location: pathname + "/" + u.search });
      return res.end();
    }
    const rel =
      "." + (pathname.endsWith("/") ? pathname + "index.html" : pathname);
    const f = (overlay ? [overlay, web] : [web])
      .map((dir) => {
        const candidate = path.resolve(dir, rel);
        if (!candidate.startsWith(dir + path.sep) || !fs.existsSync(candidate))
          return null;
        const real = fs.realpathSync(candidate);
        return real.startsWith(dir + path.sep) && fs.statSync(real).isFile()
          ? real
          : null;
      })
      .find(Boolean);
    if (!f) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, {
      "content-type": mimes[path.extname(f)] || "application/octet-stream",
      ...headers
    });
    res.end(fs.readFileSync(f));
  } catch (e) {
    console.error(e.message);
    res.writeHead(500);
    res.end();
  }
});
server.listen(port, "127.0.0.1");
process.on("SIGTERM", () =>
  server.close(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
    process.exit();
  })
);
