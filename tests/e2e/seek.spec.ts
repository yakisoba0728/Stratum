import { test, expect, seek, release } from "./fixtures";

// The seek helper itself (Chromium for now: in CI's WebKit it found no running animation to freeze — to investigate): a dialog's entrance frozen half-way shows a mid opacity, released it ends at 1.
test("seek freezes a transition mid-way and release lets it finish", async ({ page }) => {
  await page.goto("/#dialog");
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
});
