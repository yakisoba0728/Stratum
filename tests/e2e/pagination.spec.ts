import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#pagination");
  await page.evaluate(() => document.fonts.ready);
});

test("clicking pages and arrows moves through the list; the controls never shift", async ({ page }) => {
  const nav = page.getByTestId("controlled");
  await expect(nav).toHaveAccessibleName("알림 페이지");
  const next = nav.getByRole("button", { name: "다음 페이지" });
  const prev = nav.getByRole("button", { name: "이전 페이지" });
  await expect(prev).toHaveAttribute("aria-disabled", "true");
  const x0 = (await next.boundingBox())!.x;
  for (let p = 2; p <= 18; p++) {
    await next.click();
    await expect(nav.getByRole("button", { name: `${p}`, exact: true })).toHaveAttribute("aria-current", "page");
    expect((await next.boundingBox())!.x).toBeCloseTo(x0, 0);
  }
  await expect(page.getByTestId("list")).toContainText("알림 86");
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await nav.getByRole("button", { name: "1", exact: true }).click();
  await expect(page.getByTestId("list").locator("li").first()).toHaveText(/^알림 1 /);
  await expect(nav.locator("li.pagination-ellipsis")).toHaveCount(1);
  await expect(nav.locator("li.pagination-ellipsis")).toHaveAttribute("aria-hidden", "true");
});

test("holding Enter on the next arrow walks to the end without losing focus", async ({ page }) => {
  const nav = page.getByTestId("short");
  const next = nav.getByRole("button", { name: "다음 페이지" });
  await next.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Enter");
  await expect(nav.getByRole("button", { name: "5", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Space");
  await expect(nav.getByRole("button", { name: "5", exact: true })).toHaveAttribute("aria-current", "page");
});

test("phone width: only the arrows and “page / count” remain", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const nav = page.getByTestId("controlled");
  await expect(nav.locator(".pagination-status")).toHaveText("1 / 18");
  await expect(nav.getByRole("button", { name: "1", exact: true })).toBeHidden();
  await nav.getByRole("button", { name: "다음 페이지" }).click();
  await expect(nav.locator(".pagination-status")).toHaveText("2 / 18");
  const prev = (await nav.getByRole("button", { name: "이전 페이지" }).boundingBox())!, next = (await nav.getByRole("button", { name: "다음 페이지" }).boundingBox())!;
  expect(next.x + next.width - prev.x).toBeLessThan(200);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});

test("no axe violations", async ({ page }) => {
  await expect(page.getByTestId("controlled").locator(".pagination-status")).toBeHidden();
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
