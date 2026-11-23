import { test, expect, seek, release, stretch } from "./fixtures";

// The seek helper itself, in every engine (stretched tokens: a slow WebKit had finished the 180 ms entrance before seek looked): a dialog's entrance frozen half-way shows a mid opacity, released it ends at 1.
test("seek freezes a transition mid-way and release lets it finish @cross", async ({ page }) => {
  await page.goto("/#dialog");
  await stretch(page);
  await page.getByTestId("open-confirm").click();
  const dialog = page.locator("dialog.dialog[open]");
  const opacity = () => dialog.evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(await seek(page, 0.5, "dialog.dialog[open]")).toBeGreaterThan(0);
  const mid = await opacity();
  expect(mid).toBeGreaterThan(0.05);
  expect(mid).toBeLessThan(0.98);
  expect(await opacity()).toBe(mid); // frozen: the clock does not move it
  await seek(page, 0.9, "dialog.dialog[open]");
  expect(await opacity()).toBeGreaterThan(mid);
  await release(page);
  await expect.poll(opacity).toBe(1);
  await page.evaluate(() => document.documentElement.removeAttribute("style"));
});
