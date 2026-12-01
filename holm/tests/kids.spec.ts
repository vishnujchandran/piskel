import test, { expect } from "@playwright/test";
import fs from "node:fs/promises";
import {
  clickTool,
  drawAtPixel,
  getAddFrameButton,
  saveInBrowser,
  openBrowseLocalSaves,
  loadLocalSave,
  downloadPiskelFile,
  openImportSettingsPanel
} from "../../tests/e2e/playwright/testutils";
const base = `http://127.0.0.1:${Number(process.env.PISKEL_TEST_PORT ?? 15262)}`;
test("Kids is a local editor even with a member cookie: save, recover and export without server calls", async ({
  page,
  baseURL
}, info) => {
  expect(baseURL).toBe(base);
  await page
    .context()
    .addCookies([{ name: "fixture", value: "alice", url: base }]);
  await page.goto("/p/create/sprite/");
  await expect(
    page.getByRole("button", { name: "Holm account" })
  ).toBeVisible();
  await saveInBrowser(page, "Normal editor drawing");
  const requests: string[] = [],
    errors: string[] = [];
  page.on("request", (r) => {
    if (
      r.url().startsWith("http") &&
      (!r.url().startsWith(base + "/") ||
        r.method() !== "GET" ||
        new URL(r.url()).pathname.startsWith("/api/"))
    )
      requests.push(r.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page
    .getByRole("link", { name: "For teachers and parents", exact: true })
    .first()
    .click();
  await page
    .getByRole("link", { name: "Piskel for Kids", exact: true })
    .click();
  await expect(page).toHaveURL(base + "/kids/");
  await expect(page.locator(".piskel-name")).toHaveText("New Piskel");
  await expect(page).toHaveTitle("Piskel for Kids");
  await expect(page.getByRole("button", { name: "Holm account" })).toHaveCount(
    0
  );
  await expect(
    page.getByRole("link", { name: "Create Sprite" })
  ).toHaveAttribute("href", "/kids/");
  expect(
    await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute("content")
  ).toContain("connect-src 'none'");
  await openBrowseLocalSaves(page);
  expect(
    await page.evaluate(async () =>
      (await window.pskl.app.indexedDbStorageService.getKeys()).map(
        (r: { name: string }) => r.name
      )
    )
  ).toEqual([]);
  await expect(
    page.locator(".local-piskel-list tbody .local-piskel-name")
  ).toHaveCount(0);
  await page.locator("#dialog-container .dialog-close").click();
  await expect(page.locator("#dialog-container-wrapper")).not.toHaveClass(
    /\bshow\b/
  );
  await clickTool(page, "tool-pen");
  await drawAtPixel(page, 2, 3);
  await getAddFrameButton(page).click();
  await drawAtPixel(page, 3, 4);
  await saveInBrowser(page, "Classroom sketch", "Synthetic test");
  await page.evaluate(() => window.pskl.app.backupService.backup());
  await page.reload();
  await openBrowseLocalSaves(page);
  await expect(
    page.locator(".local-piskel-list tbody .local-piskel-name")
  ).toHaveCount(1);
  await loadLocalSave(page, "Classroom sketch");
  await expect(page.locator(".piskel-name")).toContainText("Classroom sketch");
  const native = JSON.parse(
    await fs.readFile(await downloadPiskelFile(page), "utf8")
  );
  expect(JSON.parse(native.piskel.layers[0]).frameCount).toBe(2);
  expect(native.piskel.name).toBe("Classroom sketch");
  await openImportSettingsPanel(page);
  await page.locator(".browse-backups-button").click();
  await expect(page.locator(".session-item").first()).toContainText(
    "Classroom sketch"
  );
  await expect(page.locator("[data-holm-save],[data-holm-browse]")).toHaveCount(
    0
  );
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
  await page.locator("#dialog-container .dialog-close").click();
  await page.screenshot({ path: info.outputPath("kids-drawing.png") });
  await page.goto("/p/create/sprite/");
  await expect(
    page.getByRole("button", { name: "Holm account" })
  ).toBeVisible();
  await openBrowseLocalSaves(page);
  await expect(
    page.locator(".local-piskel-list tbody .local-piskel-name")
  ).toHaveCount(1);
  await expect(
    page.locator(".local-piskel-list tbody .local-piskel-name")
  ).toHaveText("Normal editor drawing");
});
test("public navigation has the three official About links and the local mobile Kids path", async ({
  page,
  baseURL
}) => {
  expect(baseURL).toBe(base);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const about = page.getByRole("button", { name: "About", exact: true });
  await about.focus();
  await page.keyboard.press("Enter");
  const entries = page.locator("#about-menu a");
  expect(await entries.allTextContents()).toEqual([
    "Terms & Conditions",
    "Privacy policy",
    "FAQ"
  ]);
  expect(
    await entries.evaluateAll((es) => es.map((a) => a.getAttribute("href")))
  ).toEqual([
    "https://www.piskelapp.com/terms",
    "https://www.piskelapp.com/privacy",
    "https://www.piskelapp.com/faq"
  ]);
  await page.keyboard.press("Escape");
  await expect(about).toBeFocused();
  await page.getByRole("button", { name: "Navigation" }).click();
  await page
    .locator("#small-menu")
    .getByRole("link", { name: "For teachers and parents" })
    .click();
  await expect(page.locator("#small-menu")).toBeHidden();
  await page
    .getByRole("link", { name: "Piskel for Kids", exact: true })
    .click();
  await expect(page.locator(".piskel-name")).toHaveText("New Piskel");
});
