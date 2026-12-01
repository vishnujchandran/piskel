import { inspectSprite, MAX_BYTES, Problem } from "./sprite.js";

const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff"
};
const json = (status, data) =>
  new Response(JSON.stringify(data), { status, headers });
const check = (ok, status, msg) => {
  if (!ok) throw new Problem(status, msg);
};
const row = (r) => ({
  key: r.key,
  revision: r.revision,
  name: r.name,
  width: r.width,
  height: r.height,
  frames: r.frames,
  updated: r.updated
});
async function memberScope(id) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("piskel-v1:" + id)
  );
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0")
  ).join("");
}
const META = "sprites",
  BODY = "sprite_content",
  CAP = 64;
export default {
  async fetch(req, env) {
    const url = new URL(req.url),
      path = url.pathname,
      method = req.method;
    if (!path.startsWith("/api/")) return env.holm.web.fetch(req);
    try {
      const auth = env.holm.auth,
        member = auth.getMember();
      if (path === "/api/session" && method === "GET") {
        const requested = url.searchParams.get("return") ?? "";
        const back =
          /^\/p\/create\/sprite\/(?:\?example=(?:moon-moth|pond-scout|ember-lamp))?$/.test(
            requested
          )
            ? requested
            : "/";
        return json(
          200,
          member
            ? {
                member: true,
                scope: await memberScope(member.id),
                picture: member.picture || null,
                account: auth.getAccountURL(back),
                logout: auth.getLogoutURL()
              }
            : { member: false, login: auth.getLoginURL(back) }
        );
      }
      const match =
        /^\/api\/sprites(?:\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}))?$/.exec(
          path
        );
      check(match, 404, "Not found.");
      check(member && auth.isLoggedIn(), 401, "Sign in to access your saves.");
      // Stale tabs must not write the previous member's drawing into the new account.
      // Authorization itself always comes from the authenticated member storage namespace.
      check(
        req.headers.get("x-piskel-scope") === (await memberScope(member.id)),
        409,
        "Account changed. Reload the editor."
      );
      const ds = env.holm.app.member.ds,
        key = match[1];
      if (method === "GET" && !key)
        return json(
          200,
          ds
            .find(META, {}, { limit: CAP })
            .map(row)
            .sort((a, b) => b.updated - a.updated)
        );
      check(key, 405, "Method not allowed.");
      if (method === "GET") return readOne(ds, key);
      check(
        method === "PUT" || method === "DELETE",
        405,
        "Method not allowed."
      );
      check(
        req.headers.get("origin") === url.origin,
        403,
        "Same-origin request required."
      );
      const expected = req.headers.get("x-piskel-revision");
      check(
        expected !== null && /^(0|[1-9]\d{0,9})$/.test(expected),
        428,
        "Revision required."
      );
      let sprite, fields;
      if (method === "PUT") {
        check(
          (req.headers.get("content-type") || "").split(";")[0] ===
            "application/json",
          415,
          "Expected sprite JSON."
        );
        check(
          Number(req.headers.get("content-length") || 0) <= MAX_BYTES,
          413,
          "Account saves are limited to 512 KiB."
        );
        sprite = await req.text();
        fields = inspectSprite(sprite);
      }
      const result = ds.transaction((tx) => {
        const prev = tx.findOne(META, { key });
        if (!prev && method === "DELETE")
          return { status: 404, error: "Sprite not found." };
        if (Number(expected) !== (prev?.revision || 0))
          return {
            status: 409,
            error:
              "This save changed in another tab. Reopen it or save a copy with a different title."
          };
        if (method === "DELETE") {
          tx.delete(META, { key });
          tx.delete(BODY, { key });
          return { status: 200, data: { deleted: true } };
        }
        const meta = {
          key,
          ...fields,
          revision: Number(expected) + 1,
          updated: Date.now()
        };
        if (prev) {
          tx.update(BODY, { key }, { $set: { sprite } });
          tx.update(META, { key }, { $set: meta });
        } else {
          if (tx.count(META, {}) >= CAP)
            return {
              status: 409,
              error:
                "Account save limit reached (64). Delete a save or download a .piskel file."
            };
          tx.insert(META, meta);
          tx.insert(BODY, { key, sprite });
        }
        return { status: prev ? 200 : 201, data: row(meta) };
      });
      return json(
        result.status,
        result.error ? { error: result.error } : result.data
      );
    } catch (e) {
      if (e instanceof Problem) return json(e.status, { error: e.message });
      throw e;
    }
  }
};
function readOne(ds, key) {
  const record = ds.transaction((tx) => {
    const meta = tx.findOne(META, { key }),
      content = tx.findOne(BODY, { key });
    return meta && content ? { meta: row(meta), sprite: content.sprite } : null;
  });
  return record ? json(200, record) : json(404, { error: "Sprite not found." });
}
