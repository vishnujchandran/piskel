import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { buildStudies } from "./landing/studies.mjs";
import { brand, editorPath, landing, tabIcon } from "./landing/page.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.dirname(here),
  built = path.join(root, "dest/holm-client"),
  dist = path.join(root, "dist"),
  out = path.join(dist, "holm");
const read = (p) => fs.readFileSync(p, "utf8");
const copy = fs.copyFileSync;
process.chdir(root);
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "piskel-build-home-"));
const env = { PATH: process.env.PATH, HOME: scratch, PISKEL_TARGET: "holm" };
try {
  execFileSync(process.execPath, ["scripts/sprite.js"], {
    env,
    stdio: "inherit"
  });
  execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build"], {
    env,
    stdio: "inherit"
  });
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
fs.mkdirSync(dist, { recursive: true });
const stage = fs.mkdtempSync(path.join(dist, ".piskel-"));
try {
  const web = path.join(stage, "web"),
    api = path.join(stage, "api");
  fs.mkdirSync(web);
  fs.mkdirSync(api);
  for (const name of ["main.js", "sprite.js"])
    copy(path.join(here, "api", name), path.join(api, name));
  for (const name of ["holm.json", "holm.symbol.svg"])
    copy(path.join(here, name), path.join(stage, name));
  const pick = (dir, re) => {
    const found = fs
      .readdirSync(path.join(built, dir))
      .filter((n) => re.test(n));
    if (found.length !== 1) throw Error("Unexpected " + dir + " outputs");
    return found[0];
  };
  const js = pick("js", /^piskel-packaged-min-[\w-]+\.js$/),
    css = pick("css", /^piskel-style-packaged-[\w-]+\.css$/);
  // Only compiled runtime assets; no upstream test hooks as separate pages, maps, partials or build tools.
  for (const d of ["img", "css/fonts"])
    fs.cpSync(path.join(built, d), path.join(web, d), { recursive: true });
  fs.mkdirSync(path.join(web, "js"));
  fs.writeFileSync(
    path.join(web, "js", js),
    read(path.join(built, "js", js)).replace(
      /\n?\/\/# sourceMappingURL=[^\n]+\.map\s*$/,
      ""
    )
  );
  copy(path.join(built, "css", css), path.join(web, "css", css));
  let html = read(path.join(built, "index.html"));
  function once(re, replacement) {
    if ((html.match(new RegExp(re.source, "g")) || []).length !== 1)
      throw Error("Unexpected Piskel template: " + re);
    html = html.replace(re, () => replacement);
  }
  once(
    /<script type="text\/javascript">[\s\S]*?<\/script>/,
    `<script defer src="/js/${js}"></script>`
  );
  once(
    /<\/head>/,
    `<link rel="stylesheet" href="/css/${css}">${tabIcon}<meta name="theme-color" content="#222222"></head>`
  );
  const snapshots = path.join(here, "landing/assets");
  fs.cpSync(snapshots, path.join(web, "home"), { recursive: true });
  once(
    /<div data-test-id="app-header" class="fake-piskelapp-header">/,
    `<div data-test-id="app-header" class="fake-piskelapp-header">${brand}`
  );
  once(
    /<a\s+href="index\.html"[\s\S]*?>\+<\/a\s*>/,
    `<a href="${editorPath}" target="_blank" rel="noopener" class="new-piskel-desktop button button-primary" title="Create a new sprite">Create Sprite</a>`
  );
  // Both entries use the licensed editor; only the normal one receives the account controls.
  const normal = html;
  once(/<html lang="en">/, '<html lang="en" data-piskel-mode="kids">');
  once(
    /<title>Piskel<\/title>/,
    `<title>Piskel for Kids</title><meta http-equiv="Content-Security-Policy" content="connect-src 'none'; form-action 'none'">`
  );
  once(/<span>Piskel<\/span>/, "<span>Piskel <small>for Kids</small></span>");
  once(
    /href="\/p\/create\/sprite\/" target="_blank"/,
    'href="/kids/" target="_blank"'
  );
  html = html.replace(/<a href="https?:\/\/[^"<>]+"[^>]*>([^<>]*)<\/a>/g, "$1");
  fs.mkdirSync(path.join(web, "kids"));
  fs.writeFileSync(path.join(web, "kids/index.html"), html);
  html = normal;
  once(
    /<script type="text\/template" id="save-localstorage-partial">/,
    '<script type="text/template" id="save-localstorage-partial"><div class="holm-private"><div class="settings-title">Save privately on Holm</div><div class="settings-item"><button type="button" class="button button-primary" data-holm-save>Save to my account</button><div class="save-status">Available to you on this installation. Browser saves and backups stay on this device.</div></div></div>'
  );
  once(
    /<div class="settings-section settings-section-import">/,
    '<div class="settings-section settings-section-import"><div class="holm-private"><div class="settings-title">Load from my account</div><div class="settings-item"><button type="button" class="button button-primary" data-holm-browse>Browse my sprites</button></div></div>'
  );
  const editorDir = path.join(web, "p/create/sprite");
  fs.mkdirSync(editorDir, { recursive: true });
  fs.writeFileSync(path.join(editorDir, "index.html"), html);
  fs.mkdirSync(path.join(web, "brand"));
  copy(
    "misc/unused_assets/favicon.png",
    path.join(web, "brand/piskel-tab.png")
  );
  copy(path.join(here, "landing/menu.js"), path.join(web, "home/menu.js"));
  fs.writeFileSync(
    path.join(web, "landing.css"),
    read(path.join(here, "landing/layout.css")) +
      "\n" +
      read(path.join(here, "landing/style.css"))
  );
  const studies = buildStudies(web);
  fs.writeFileSync(
    path.join(web, "examples/catalog.json"),
    JSON.stringify(studies.map((s) => s.key))
  );
  fs.writeFileSync(path.join(web, "index.html"), landing(studies));
  const licenses = [
    "Piskel — original editor by Julian Descottes and contributors. https://github.com/piskelapp/piskel",
    "Independent preview. Modified files: optional entry/build, account saves and recovery scope, template escaping and notification rendering. No upstream endorsement.",
    read("LICENSE"),
    "Includes the original Piskel tab artwork from misc/unused_assets/favicon.png. All 21 example studies are original adapter artwork, distributed under Apache-2.0. The hero is a capture of the licensed editor displaying our Moon moth study. The official website wordmark, gallery art and project files are not redistributed in this package.",
    read(path.join(here, "credits.txt"))
  ];
  for (const name of fs.readdirSync(path.join(here, "licenses")).sort())
    licenses.push(read(path.join(here, "licenses", name)));
  for (const name of ["sheep", "undo-kyle_levi_fox"])
    licenses.push(read(`misc/icons/noun-project/${name}/license.txt`));
  fs.writeFileSync(path.join(web, "notices.txt"), licenses.join("\n\n"));
  execFileSync("holm", ["app", "identity", "generate", stage], {
    stdio: "inherit"
  });
  if (fs.existsSync(out)) {
    const previous = fs.mkdtempSync(path.join(dist, ".previous-"));
    fs.renameSync(out, path.join(previous, "holm"));
  }
  fs.renameSync(stage, out);
  console.log("Built dist/holm");
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
