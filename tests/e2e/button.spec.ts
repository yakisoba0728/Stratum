import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#button");
  await page.evaluate(() => document.fonts.ready);
});

test("click with a real pointer counts once", async ({ page }) => {
  await page.getByTestId("primary-md").click();
  await expect(page.getByTestId("count")).toHaveText("눌린 횟수 1");
});

test("pressing shrinks the button mid-press and it springs back", async ({ page }) => {
  const b = page.getByTestId("primary-md");
  const box = (await b.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(200);
  const pressed = await b.evaluate((el) => getComputedStyle(el).scale);
  expect(Number(pressed)).toBeLessThan(1);
  await page.mouse.up();
  await page.waitForTimeout(600);
  expect(await b.evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(1|none)$/);
});

test("loading keeps the width and shows a spinner", async ({ page }) => {
  const b = page.getByTestId("busy");
  const before = (await b.boundingBox())!.height;
  await b.click();
  await expect(b).toHaveAttribute("aria-busy", "true");
  await expect(b.locator(".btn-spinner")).toBeVisible();
  expect((await b.boundingBox())!.height).toBe(before);
});

test("tokens resolve in both themes and Tailwind utilities exist", async ({ page }) => {
  // Colours transition (180ms), so wait for the switch to settle before reading.
  const bg = async (theme: string) => {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await page.waitForTimeout(400);
    return page.evaluate(() => getComputedStyle(document.querySelector(".btn")!).backgroundColor);
  };
  expect(await bg("light")).toBe("rgb(51, 103, 145)");
  expect(await bg("dark")).toBe("rgb(141, 180, 220)");
  // The token is a live light-dark() expression, not a baked value.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-accent-soft"))).toContain("color-mix");
  // A Tailwind utility generated from a Stratum token, used by the playground nav.
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("nav")!).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
});

test("no axe violations on the page", async ({ page }) => {
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test("loading keeps keyboard focus on the button (aria-disabled, not disabled)", async ({ page }) => {
  const b = page.getByTestId("busy");
  await b.focus();
  await page.keyboard.press("Enter");
  await expect(b).toHaveAttribute("aria-busy", "true");
  await expect(b).toHaveAttribute("aria-disabled", "true");
  await expect(b).toBeFocused();
  await expect(b).not.toHaveAttribute("aria-busy", { timeout: 3000 });
  await expect(b).toBeFocused();
});
