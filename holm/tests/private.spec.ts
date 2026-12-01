import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs/promises";
import {
  fillSpriteTitleAndDescription,
  openImportSettingsPanel,
  drawAtPixel,
  clickTool,
  getAddFrameButton,
  getAddLayerButton,
  renameCurrentLayer,
  toggleFrameVisibility,
  setFps,
  setTopLayerOpacity,
  downloadPiskelFile,
  openSaveSettingsPanel
} from "../../tests/e2e/playwright/testutils";
const origin = `http://127.0.0.1:${Number(process.env.PISKEL_TEST_PORT ?? 15262)}`;
async function openEditor(page: Page) {
  await page.goto("/p/create/sprite/");
  await expect(
    page.getByRole("button", { name: "Holm account" })
  ).toBeVisible();
}
async function member(page: Page, value: string) {
  await page.context().addCookies([{ name: "fixture", value, url: origin }]);
  await openEditor(page);
  await expect(page.locator(".holm-member")).toBeVisible();
}
async function library(page: Page) {
  await openImportSettingsPanel(page);
  await page.getByRole("button", { name: "Browse my sprites" }).click();
  await expect(page.locator("dialog.holm-library")).toBeVisible();
}
async function scope(page: Page) {
  return (await (await page.request.get(origin + "/api/session")).json()).scope;
}

test("explicit ordinary-member save round-trips pixel/layer/frame content; guest, other member and signed-out backups stay isolated", async ({
  browser,
  baseURL
}, info) => {
  expect(baseURL).toBe(origin);
  const a = await browser.newContext({ baseURL }),
    a2 = await browser.newContext({ baseURL }),
    b = await browser.newContext({ baseURL });
  const first = await a.newPage(),
    second = await a2.newPage(),
    other = await b.newPage();
  const errors: string[] = [];
  for (const p of [first, second, other])
    p.on("pageerror", (e) => errors.push(e.message));
  await openEditor(first);
  await first.getByRole("button", { name: "Holm account" }).click();
  await expect(first.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    /\/auth\/login/
  );
  await first.keyboard.press("Escape");
  await member(first, "alice");
  await clickTool(first, "tool-pen");
  await drawAtPixel(first, 2, 3);
  await getAddFrameButton(first).click();
  await drawAtPixel(first, 0, 1);
  await getAddLayerButton(first).click();
  await renameCurrentLayer(first, "Glow");
  await drawAtPixel(first, 3, 5);
  await setTopLayerOpacity(first, 0.5);
  await toggleFrameVisibility(first, 0);
  await setFps(first, 7);
  const aHeaders = { "x-piskel-scope": await scope(first) };
  expect(
    await (
      await first.request.get(origin + "/api/sprites", { headers: aHeaders })
    ).json()
  ).toEqual([]);
  await fillSpriteTitleAndDescription(
    first,
    "Night owl",
    "Two frames in a private save"
  );
  const saveReply = first.waitForResponse(
    (r) => r.url().includes("/api/sprites/") && r.request().method() === "PUT"
  );
  await first.getByRole("button", { name: "Save to my account" }).click();
  const r = await saveReply;
  expect(await r.text()).toContain("Night owl");
  expect(r.status()).toBe(201);
  const saved = await r.json();
  await expect(first.locator("#user-message")).toContainText(
    "Saved to your account"
  );
  const nativeBefore = JSON.parse(
    await fs.readFile(await downloadPiskelFile(first), "utf8")
  );
  expect(nativeBefore.piskel.layers.length).toBe(2);
  expect(nativeBefore.piskel.hiddenFrames).toEqual([0]);
  expect(nativeBefore.piskel.fps).toBe(7);
  await member(second, "alice");
  await library(second);
  await expect(second.locator(".holm-row")).toContainText("Night owl");
  await second.screenshot({ path: info.outputPath("member-library.png") });
  second.once("dialog", (d) => d.accept());
  await second.getByRole("button", { name: "Open", exact: true }).click();
  await expect(second.locator(".piskel-name")).toHaveText("Night owl");
  const nativeAfter = JSON.parse(
    await fs.readFile(await downloadPiskelFile(second), "utf8")
  );
  expect(nativeAfter).toEqual(nativeBefore);
  await second.screenshot({ path: info.outputPath("reopened.png") });
  await member(other, "bob");
  await library(other);
  await expect(other.locator(".holm-list")).toContainText("No account saves");
  expect(
    (
      await other.request.get(origin + "/api/sprites/" + saved.key, {
        headers: { "x-piskel-scope": await scope(other) }
      })
    ).status()
  ).toBe(404);
  await openSaveSettingsPanel(second);
  await second.locator("#save-description").fill("Newer revision");
  const update = second.waitForResponse((r) => r.request().method() === "PUT");
  await second.getByRole("button", { name: "Save to my account" }).click();
  expect((await update).status()).toBe(200);
  await drawAtPixel(first, 4, 4);
  await openSaveSettingsPanel(first);
  const stale = first.waitForResponse((r) => r.request().method() === "PUT");
  await first.getByRole("button", { name: "Save to my account" }).click();
  expect((await stale).status()).toBe(409);
  await expect(first.locator("#user-message")).toContainText(
    "changed in another tab"
  );
  await expect(first.locator(".piskel-name")).toContainText("*");
  await expect(first.locator("#save-name")).toBeVisible();
  // Invoke the same backup operation the editor timer invokes; confirm a real IndexedDB snapshot exists.
  await first.evaluate(async () => {
    await window.pskl.app.backupService.backup();
  });
  const named = await first.evaluate(async () => {
    const bs = window.pskl.app.backupService;
    const snapshots = await bs.getSnapshotsBySessionId(
      window.pskl.app.sessionId
    );
    return snapshots.some((s: { name: string }) => s.name === "Night owl");
  });
  expect(named).toBe(true);
  await first.getByRole("button", { name: "Holm account" }).click();
  first.once("dialog", (d) => d.dismiss());
  await first.getByRole("button", { name: "Sign out" }).click();
  await expect(first.getByRole("button", { name: "Sign out" })).toBeVisible();
  await first.route("**/auth/logout", (route) =>
    route.fulfill({ status: 503, body: "{}" })
  );
  first.once("dialog", (d) => d.accept());
  await first.getByRole("button", { name: "Sign out" }).click();
  await expect(first.locator(".holm-panel")).toContainText("Sign out failed");
  await first.unroute("**/auth/logout");
  first.once("dialog", (d) => d.accept());
  await first.getByRole("button", { name: "Sign out" }).click();
  await expect(first.locator(".piskel-name")).toHaveText("New Piskel");
  await expect(first.locator("body")).not.toHaveClass(/holm-member/);
  expect(
    (await first.request.get(origin + "/api/sprites/" + saved.key)).status()
  ).toBe(401);
  for (const who of ["guest", "bob"]) {
    if (who === "bob") await member(first, "bob");
    await openImportSettingsPanel(first);
    await first.locator(".browse-backups-button").click();
    await expect(first.locator(".session-list-empty")).toBeVisible();
    await expect(first.locator(".session-item")).toHaveCount(0);
    await first.reload();
  }
  expect(errors).toEqual([]);
  await Promise.all([a.close(), a2.close(), b.close()]);
});
