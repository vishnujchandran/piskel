import { test, expect } from "@playwright/test";
const root = `http://127.0.0.1:${Number(process.env.PISKEL_TEST_PORT ?? 15262)}`,
  editor = "/p/create/sprite/";
test("landing → blank editor, editor brand → home, every example opens distinct editable frames", async ({
  page,
  baseURL
}) => {
  expect(baseURL).toBe(root);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("#drawing-canvas-container")).toHaveCount(0);
  await expect(page.locator("link[rel=icon]")).toHaveAttribute(
    "href",
    "/brand/piskel-tab.png"
  );
  await page
    .locator(".lead-action")
    .getByRole("link", { name: "Create Sprite", exact: true })
    .click();
  await expect(page).toHaveURL(root + editor);
  await expect(page.locator(".piskel-name")).toHaveText("New Piskel");
  await expect(page.locator("link[rel=icon]")).toHaveAttribute(
    "href",
    "/brand/piskel-tab.png"
  );
  await expect(
    page.getByRole("button", { name: "Holm account" })
  ).toBeVisible();
  for (const name of ["Moon moth", "Pond scout", "Ember lamp"]) {
    await page.getByRole("link", { name: "Piskel home" }).click();
    await page.getByRole("link", { name: `Open ${name}`, exact: true }).click();
    await expect(page.locator(".piskel-name")).toHaveText(name);
    expect(
      await page.evaluate(() => {
        const m = window.pskl.app.piskelController.getPiskel();
        return [m.getWidth(), m.getHeight(), m.getFrameCount()];
      })
    ).toEqual([24, 24, 4]);
    const count = await page.evaluate(
      () =>
        new Set(
          window.pskl.app.piskelController
            .getPiskel()
            .getLayerAt(0)
            .getFrames()
            .map((f) => Array.from(f.pixels).join(","))
        ).size
    );
    expect(count).toBeGreaterThan(1);
    await page.reload();
    await expect(page.locator(".piskel-name")).toHaveText(name);
  }
  await page.getByRole("button", { name: "Holm account" }).click();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    /redirect=.*ember-lamp/
  );
});
