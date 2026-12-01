// The account endpoint accepts only the v2 format produced by the current editor.
// Local file import/export remains unrestricted by these hosted-storage bounds.
export const MAX_BYTES = 512 * 1024;
export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const valid = (ok) => {
  if (!ok)
    throw new Problem(
      422,
      "Unsupported sprite content or dimensions. Use Save as .piskel for larger sprites."
    );
};
const integer = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
function parse(s) {
  try {
    return JSON.parse(s);
  } catch {
    throw new Problem(400, "Invalid sprite JSON.");
  }
}
export function inspectSprite(text) {
  if (new TextEncoder().encode(text).byteLength > MAX_BYTES)
    throw new Problem(413, "Account saves are limited to 512 KiB.");
  const doc = parse(text),
    p = doc?.piskel;
  valid(
    doc?.modelVersion === 2 &&
      p &&
      typeof p.name === "string" &&
      p.name.trim() &&
      p.name.length <= 120 &&
      typeof p.description === "string" &&
      p.description.length <= 2048
  );
  valid(
    integer(p.width, 1, 1024) &&
      integer(p.height, 1, 1024) &&
      Number.isFinite(p.fps) &&
      p.fps >= 0 &&
      p.fps <= 120 &&
      Array.isArray(p.layers) &&
      integer(p.layers.length, 1, 64)
  );
  let frames;
  for (const raw of p.layers) {
    valid(typeof raw === "string");
    const l = parse(raw);
    valid(
      l &&
        typeof l.name === "string" &&
        l.name &&
        l.name.length <= 256 &&
        Number.isFinite(l.opacity) &&
        l.opacity >= 0 &&
        l.opacity <= 1 &&
        integer(l.frameCount, 1, 256)
    );
    frames ??= l.frameCount;
    valid(
      frames === l.frameCount &&
        frames * p.layers.length * p.width * p.height <= 4194304 &&
        Array.isArray(l.chunks) &&
        integer(l.chunks.length, 1, frames)
    );
    const seen = new Set();
    for (const c of l.chunks) {
      valid(
        c && Array.isArray(c.layout) && integer(c.layout.length, 1, frames)
      );
      for (const col of c.layout) {
        valid(
          Array.isArray(col) &&
            col.length === 1 &&
            integer(col[0], 0, frames - 1) &&
            !seen.has(col[0])
        );
        seen.add(col[0]);
      }
      valid(
        typeof c.base64PNG === "string" &&
          /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(
            c.base64PNG
          )
      );
      valid(c.base64PNG.length >= 54 && c.base64PNG.length % 4 === 2);
      const hdr = atob(c.base64PNG.slice(22, 54));
      const n = (i) =>
        ((hdr.charCodeAt(i) * 256 + hdr.charCodeAt(i + 1)) * 256 +
          hdr.charCodeAt(i + 2)) *
          256 +
        hdr.charCodeAt(i + 3);
      valid(
        hdr.slice(12, 16) === "IHDR" &&
          n(16) === c.layout.length * p.width &&
          n(20) === p.height
      );
    }
    valid(seen.size === frames);
  }
  valid(
    Array.isArray(p.hiddenFrames) &&
      p.hiddenFrames.length <= frames &&
      p.hiddenFrames.every((v) => integer(v, 0, frames - 1))
  );
  return { name: p.name, width: p.width, height: p.height, frames };
}
