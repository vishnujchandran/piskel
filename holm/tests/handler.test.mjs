import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/main.js";
import { host } from "./fixture.mjs";
const origin = "http://piskel.test",
  key = "01234567-89ab-4def-9000-123456789abc";
const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const sprite = JSON.stringify({
  modelVersion: 2,
  piskel: {
    width: 1,
    height: 1,
    name: "Blink",
    description: "",
    fps: 7,
    hiddenFrames: [0],
    layers: [
      JSON.stringify({
        name: "Pixels",
        opacity: 1,
        frameCount: 2,
        chunks: [0, 1].map((i) => ({ base64PNG: png, layout: [[i]] }))
      })
    ]
  }
});
async function setup() {
  const env = host();
  const call = (id, path, method = "GET", body, headers = {}) =>
    handler.fetch(
      new Request(origin + path, {
        method,
        headers: { origin, "content-type": "application/json", ...headers },
        body
      }),
      env(id)
    );
  const scope = async (id) =>
    (await (await call(id, "/api/session")).json()).scope;
  return { call, scope };
}
test("ordinary member owns private saves; another account and guest cannot list or fetch them", async () => {
  const { call, scope } = await setup(),
    a = { "x-piskel-scope": await scope("a") },
    b = { "x-piskel-scope": await scope("b") },
    p = "/api/sprites/" + key;
  assert.equal(
    (await call("a", p, "PUT", sprite, { ...a, "x-piskel-revision": "0" }))
      .status,
    201
  );
  assert.equal(
    (await (await call("a", p, "GET", undefined, a)).json()).sprite,
    sprite
  );
  assert.equal(
    (await (await call("a", "/api/sprites", "GET", undefined, a)).json())[0]
      .frames,
    2
  );
  assert.deepEqual(
    await (await call("b", "/api/sprites", "GET", undefined, b)).json(),
    []
  );
  assert.equal((await call("b", p, "GET", undefined, b)).status, 404);
  assert.equal((await call(null, p)).status, 401);
  assert.equal(
    (await call("b", p, "PUT", sprite, { ...a, "x-piskel-revision": "0" }))
      .status,
    409
  );
  assert.equal(
    (
      await call("a", p, "PUT", sprite, {
        ...a,
        "x-piskel-revision": "1",
        origin: "http://other.test"
      })
    ).status,
    403
  );
});
test("stale writes and deletes do not remove or replace newer work", async () => {
  const { call, scope } = await setup(),
    p = "/api/sprites/" + key,
    s = await scope("a");
  const send = (m, b, r) =>
    call("a", p, m, b, { "x-piskel-scope": s, "x-piskel-revision": String(r) });
  assert.equal((await send("PUT", sprite, 0)).status, 201);
  const changed = sprite.replace("Blink", "Blink blue");
  assert.equal((await send("PUT", changed, 1)).status, 200);
  assert.equal((await send("PUT", sprite, 1)).status, 409);
  assert.equal((await send("DELETE", undefined, 1)).status, 409);
  assert.equal(
    (await (await send("GET", undefined, 2)).json()).sprite,
    changed
  );
  assert.equal((await send("DELETE", undefined, 2)).status, 200);
  assert.equal((await send("GET", undefined, 2)).status, 404);
});
test("session returns to the local editor or known example, never a supplied external return", async () => {
  const { call } = await setup();
  for (const [input, expected] of [
    ["/p/create/sprite/", "/p/create/sprite/"],
    [
      "/p/create/sprite/?example=moon-moth",
      "/p/create/sprite/?example=moon-moth"
    ],
    ["//outside.test", "/"],
    ["/p/create/sprite/?example=unknown", "/"]
  ]) {
    const s = await (
      await call(null, "/api/session?return=" + encodeURIComponent(input))
    ).json();
    assert.equal(
      new URL(s.login, origin).searchParams.get("redirect"),
      expected
    );
  }
});
test("reject over-limit or unsupported files without altering a save", async () => {
  const { call, scope } = await setup(),
    p = "/api/sprites/" + key,
    h = { "x-piskel-scope": await scope("a"), "x-piskel-revision": "0" };
  assert.equal((await call("a", p, "PUT", "x".repeat(524289), h)).status, 413);
  assert.equal(
    (
      await call(
        "a",
        p,
        "PUT",
        sprite.replace('"modelVersion":2', '"modelVersion":1'),
        h
      )
    ).status,
    422
  );
  assert.equal(
    (await call("a", p, "PUT", sprite.replace('"width":1', '"width":2'), h))
      .status,
    422
  );
  assert.deepEqual(
    await (await call("a", "/api/sprites", "GET", undefined, h)).json(),
    []
  );
});
