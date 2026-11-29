import { test, expect } from "./fixtures";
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

test("no axe violations @chromium", async ({ page }) => {
  await expect(page.getByTestId("controlled").locator(".pagination-status")).toBeHidden();
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test("link mode: real links that load the page, the current one marked, a disabled end focusable and going nowhere", async ({ page }) => {
  const nav = page.getByTestId("links");
  await expect(nav.getByRole("button")).toHaveCount(0);
  const prev = nav.locator(".pagination-prev");
  // A disabled end is a link to the page it stands on (a router Link always gets an href), aria-disabled.
  expect(await prev.evaluate((el) => el.tagName)).toBe("A");
  await expect(prev).not.toHaveAttribute("role");
  await expect(prev).toHaveAttribute("aria-disabled", "true");
  expect(await prev.getAttribute("href")).toBe("?notice=1#pagination");
  await prev.focus();
  await expect(prev).toBeFocused();
  // Clicking it (or pressing Enter) doesn't load anything.
  await page.evaluate(() => ((window as { mark?: number }).mark = 2));
  const b = (await prev.boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); // a real click (locator.click waits on aria-disabled)
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => (window as { mark?: number }).mark)).toBe(2);
  await expect(prev).toBeFocused();
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("1");
  await nav.locator(".pagination-next").click();
  await page.waitForURL(/notice=2#pagination$/);
  await expect(page.getByTestId("links-page")).toHaveText("공지 2쪽");
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("2");
  expect(await nav.locator(".pagination-prev").getAttribute("href")).toBe("?notice=1#pagination");
  // The current page's link doesn't reload.
  await page.evaluate(() => ((window as { mark?: number }).mark = 1));
  await nav.locator('a[aria-current="page"]').click();
  expect(await page.evaluate(() => (window as { mark?: number }).mark)).toBe(1);
});

test("link mode with a router Link: Enter walks the pages without a load, focus stays, back works", async ({ page }) => {
  const nav = page.getByTestId("router");
  await page.evaluate(() => ((window as { mark?: number }).mark = 1));
  const next = nav.locator(".pagination-next");
  await expect(next).toHaveAttribute("data-router-link", "");
  await next.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("Enter");
  await expect(page.getByTestId("router-page")).toHaveText("파일 7쪽");
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("7");
  await expect(next).toBeFocused();
  expect(page.url()).toMatch(/files=7#pagination$/);
  const x0 = (await next.boundingBox())!.x;
  await page.keyboard.press("Enter");
  expect((await next.boundingBox())!.x).toBeCloseTo(x0, 0);
  await page.goBack();
  await expect(page.getByTestId("router-page")).toHaveText("파일 7쪽");
  expect(await page.evaluate(() => (window as { mark?: number }).mark)).toBe(1); // never reloaded
});

test("link mode: no axe violations @chromium", async ({ page }) => {
  await page.locator('[data-testid="router"] .pagination-next').focus();
  const r = await new AxeBuilder({ page }).include('[aria-labelledby="links-h"]').analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test("link mode with onPageChange: a plain click stays put and reports; Ctrl/⌘-click still opens a new tab", async ({ page, context }) => {
  const nav = page.getByTestId("own");
  const url = page.url();
  await nav.locator("a.pagination-item", { hasText: /^3$/ }).click();
  await expect(page.getByTestId("own-page")).toHaveText("일정 3쪽");
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("3");
  expect(page.url()).toBe(url);
  const popup = context.waitForEvent("page");
  await nav.locator("a.pagination-item", { hasText: /^5$/ }).click({ modifiers: ["ControlOrMeta"] });
  const tab = await popup;
  await tab.waitForLoadState("domcontentloaded");
  expect(tab.url()).toMatch(/plan=5#pagination$/);
  await tab.close();
  await expect(page.getByTestId("own-page")).toHaveText("일정 3쪽");
  expect(page.url()).toBe(url);
});
