// Only editor-distributed identity and original artwork belong in the public package.
export const editorPath = "/p/create/sprite/";
export const tabIcon =
  '<link rel="icon" type="image/png" sizes="16x16" href="/brand/piskel-tab.png">';
export const brand =
  '<a class="piskel-brand" aria-label="Piskel home" href="/"><img width="24" height="24" src="/brand/piskel-tab.png" alt=""><span>Piskel</span></a>';
const official = "https://www.piskelapp.com",
  src = "https://github.com/piskelapp/piskel";
const external = (url, text) =>
  `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`;
const glyph = (path, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="${path}"/></svg>`;
const bag = "M3 8h18v13H3zM8 8V4h8v4M3 13h18M10 13v2h4v-2";
const pencil = "m4 16 12-12 4 4L8 20l-5 1zM13 7l4 4";
const editor = (k) => `${editorPath}?example=${k}`;
function art(s) {
  return `<span class="sheet" role="img" aria-label="${s.name}" style="--src:url('/examples/${s.key}.png');--frames:${s.frames};--speed:${s.frames / s.fps}s"></span>`;
}
function group(title, studies) {
  return `<section class="collection"><div class="shelf"><h2>${title}</h2><ul>${studies.map((s) => `<li style="--w:${title === "Layered backgrounds" ? 200 : 100}px;--h:100px"><a class="pixel-window tile" href="${editor(s.key)}" aria-label="Open ${s.name}">${art(s)}</a><div class="byline">${s.name}</div></li>`).join("")}</ul></div></section>`;
}
export function landing(studies) {
  const sample = studies[0],
    kids = "#piskel-for-kids-section";
  const feature = (title, image, blurb) =>
    `<article class="feature"><div class="feature-img">${image}</div><div class="feature-copy"><h3>${title}</h3><p>${blurb}</p></div></article>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Piskel — Pixel art &amp; animation</title><meta name="description" content="Draw, animate and export sprites, or open the local-only Kids editor."><meta name="theme-color" content="#222222">${tabIcon}<link rel="stylesheet" href="/landing.css"><script defer src="/home/menu.js"></script></head><body><div class="page"><div class="page-column">
<header class="bar">${brand}<div class="about"><button type="button" aria-controls="about-menu" aria-expanded="false">About<span class="arrow"></span></button><ul id="about-menu" class="menu" hidden>${[
    ["/terms", "Terms &amp; Conditions"],
    ["/privacy", "Privacy policy"],
    ["/faq", "FAQ"]
  ]
    .map(([p, t]) => `<li>${external(official + p, t)}</li>`)
    .join(
      ""
    )}</ul></div><nav class="wide-nav"><a class="educators" href="${kids}">${glyph(bag)}For teachers and parents</a><a class="btn" href="${editorPath}" target="_blank" rel="noopener">Create Sprite</a></nav><button class="btn tiny" type="button" aria-label="Navigation" aria-controls="small-menu" aria-expanded="false">… <span class="arrow"></span></button><ul class="menu" id="small-menu" hidden><li><a href="${editorPath}">Create Sprite</a></li><li><a href="${kids}">For teachers and parents</a></li></ul></header>
<main><div class="hero checks"><div class="hero-inner"><div class="lead"><h1>Piskel is a <b>free online editor</b> for <b>animated sprites</b> &amp; <b class="nowrap">pixel art</b></h1><div class="lead-desc"><p>Draw characters, animations, and tiles in your browser.</p><div class="wide-only"><a href="#more-examples">Try an example</a> or <a href="${editorPath}">start from scratch</a>.</div></div><div class="lead-action wide-only"><a class="btn launch" href="${editorPath}">Create Sprite</a></div><div class="narrow-only"><p class="phone-note">Piskel works best on a desktop browser in landscape. <a href="${editorPath}">Open anyway</a></p></div></div>
<div class="hero-media"><a class="browser-shot" href="${editor(sample.key)}" aria-label="Open Moon moth animation"><div class="demo-browser"><div class="toolbar"><div class="dots"><i></i><i></i><i></i></div><div class="url">Piskel · Moon moth</div></div><div class="screenshot"><img class="editor-shot" src="/home/editor-moth.png" width="1275" height="780" alt="Moon moth in the Piskel editor, with four animation frames"></div></div></a></div></div></div>
<div id="more-examples">${[
    "Sprite examples",
    "Gameboy retro",
    "Layered backgrounds",
    "Tilesets"
  ]
    .map((name) =>
      group(
        name,
        studies.filter((s) => s.category === name)
      )
    )
    .join("")}</div>
<section class="kids" id="piskel-for-kids-section"><h2><span class="school-icon">${glyph(bag, 30)}</span>For kids, teachers and parents: Piskel for Kids</h2><p>Draw and animate without signing in. In the Kids editor, projects and recovery copies stay in this browser unless you download a file. There are no account saves, ads or social galleries. ${external(official + "/kids/", "Visit the original Piskel for Kids")}</p><div class="kids-action"><a class="rainbow" href="/kids/"><span>${glyph(pencil, 24)}Piskel for Kids</span></a></div></section>
<div class="features checks"><div class="feature-grid">${feature("Live preview", `<a class="pixel-window" href="${editor("pond-scout")}">${art(studies[1])}</a>`, "Watch your sprite move while you draw. Change the frame rate to adjust its timing.")}${feature("Export to GIF, PNG…", glyph("M4 5h16v15H4zM6 17l4-5 3 3 3-4 3 6z", 46), "Download an animated GIF, a PNG spritesheet, or a ZIP of individual frames.")}${feature("Open source", `<a class="pixel-window" href="${editor("ember-lamp")}">${art(studies[2])}</a>`, "Piskel is open source. Browse the " + external(src, "original project on GitHub") + ".")}${feature("Offline versions", glyph("M3 4h18v13H3zM9 20h6M12 17v3", 46), "Looking for the desktop application? Visit Piskel’s " + external(official + "/download", "download page") + ".")}</div></div></main>
<footer><ul><li><a class="footer-key" href="${src}">GitHub</a><span>Original Piskel editor by Julian Descottes and contributors.</span></li><li><a class="footer-key" href="${official}/faq">Support</a><span>Read the official ${external(official + "/faq", "FAQ")} or view the <a href="/notices.txt">Holm adapter credits</a>.</span></li></ul><div class="footer-mark">${brand}</div></footer></div></div></body></html>`;
}
