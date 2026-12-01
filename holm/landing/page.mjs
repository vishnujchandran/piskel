// The website-only bitmap wordmark is not part of the redistributable editor source.
// Use its real upstream tab art with the product name; a private design proof may overlay the website wordmark.
export const editorPath = "/p/create/sprite/";
export const tabIcon =
  '<link rel="icon" type="image/png" sizes="16x16" href="/brand/piskel-tab.png">';
export const brand =
  '<a class="piskel-brand" aria-label="Piskel home" href="/"><img width="24" height="24" src="/brand/piskel-tab.png" alt=""><span>Piskel</span></a>';
export function landing(studies) {
  const editor = (key) => editorPath + "?example=" + key;
  const preview = (s, extra = "") =>
    `<span class="sprite ${extra}" aria-hidden="true" style="--sheet:url('/examples/${s.key}.png');--timing:${4 / s.fps}s"></span>`;
  const moth = studies[0];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#222222"><title>Piskel — Pixel art &amp; animation</title><meta name="description" content="Draw pixel art, animate sprites and export your work in the browser.">${tabIcon}<link rel="stylesheet" href="/landing.css"></head><body>
<header><nav class="wrap">${brand}<div class="nav-links"><a href="#examples">Sprite examples</a><a href="/notices.txt">Credits</a><a class="gold nav-create" href="${editorPath}">Create Sprite</a></div></nav></header>
<main><section class="hero"><div class="wrap hero-grid"><div class="intro"><h1>Pixel art and<br>animated sprites.</h1><p>Draw a character, add a frame, and watch it move. Start with a blank canvas or make a sprite your own.</p><div class="actions"><a class="gold primary" href="${editorPath}">Create Sprite <span aria-hidden="true">→</span></a><a class="example-link" href="${editor(moth.key)}">Try an example</a></div></div>
<a href="${editor(moth.key)}" class="study" aria-label="Open Moon moth animation in the editor"><div class="study-head"><span>Moon moth</span><span>24 × 24 px</span></div><div class="stage">${preview(moth, "large")}</div><div class="strip"><div class="frames">${moth.poses.map((_, i) => `<span class="frame" aria-hidden="true" style="background-position:${(i * 100) / 3}% center"></span>`).join("")}</div><span>4 frames · 6 FPS</span></div></a></div></section>
<section id="examples" class="examples wrap"><h2>Sprite examples</h2><p>Open a study to edit its pixels, colors and timing.</p><div class="tiles">${studies.map((s) => `<a class="tile" href="${editor(s.key)}"><div class="tile-art" style="--tile:${s.bg}">${preview(s)}</div><div class="tile-caption"><strong>${s.name}</strong><span>4 frames</span></div></a>`).join("")}</div></section>
<section class="notes"><div class="wrap note-grid"><div><h2>Save your work</h2><p>Save in this browser or download an editable <b>.piskel</b> file. On Holm, sign in to save a private copy you can reopen on another device.</p></div><div><h2>Export your animation</h2><p>Download a GIF, a PNG spritesheet, or a ZIP of frames from the editor. No account is needed to draw or export.</p></div></div></section></main>
<footer class="wrap"><span>Independent Holm preview of <a href="https://github.com/piskelapp/piskel">Piskel</a> by Julian Descottes and contributors.</span><a href="/notices.txt">Open-source notices</a></footer></body></html>`;
}
