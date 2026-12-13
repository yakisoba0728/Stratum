import { test, expect, type Page, settled, stretch, seek, release } from "./fixtures";
import AxeBuilder from "./axe";

// BottomNav (playground/pages/bottomnav.tsx, hideAbove={false} so it shows at any width): fixed to the bottom, the pill
// gliding to the current item, badges, hiding while scrolling down (at once with reduced motion), --bottomnav-space
// keeping the toasts and the docked SaveBar above it, the default 900px breakpoint, RTL and the axe check.

test.beforeEach(async ({ page }) => {
  await page.goto("/#bottomnav");
  await page.evaluate(() => document.fonts.ready);
});

const bar = (page: Page) => page.getByTestId("bottomnav");
const pillX = (page: Page) =>
  bar(page).locator(".bottomnav-list").evaluate((ul) => {
    const r = ul.getBoundingClientRect();
    const m = new DOMMatrix(getComputedStyle(ul, "::before").transform);
    const t = getComputedStyle(ul, "::before").translate.split(" ")[0]!;
    return r.left + (parseFloat(t) || m.m41) + parseFloat(getComputedStyle(ul, "::before").width) / 2;
  });
/** Wheel over the page body, not the playground nav: the nav is a scroller of its own once the page list outgrows it. */
const wheel = async (page: Page, dy: number) => {
  const m = (await page.locator("main").boundingBox())!;
  await page.mouse.move(m.x + m.width / 2, 300);
  await page.mouse.wheel(0, dy);
};
const centreOf = (page: Page, name: string) =>
  bar(page).getByRole("button", { name }).first().evaluate((el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; });

test("sits on the viewport bottom; items are equal width; the current one is marked and the pill is under it", async ({ page }) => {
  const box = (await bar(page).boundingBox())!;
  const vh = page.viewportSize()!.height;
  expect(Math.round(box.y + box.height)).toBe(vh);
  const widths = await bar(page).locator(".bottomnav-item").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
  expect(new Set(widths).size).toBe(1);
  await expect(bar(page).getByRole("button", { name: /주문/ })).toHaveAttribute("aria-current", "page");
  await settled(page);
  expect(Math.abs((await pillX(page)) - (await centreOf(page, "주문")))).toBeLessThan(1);
  // The page pads itself: --bottomnav-space is the bar's height.
  const space = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bottomnav-space"));
  expect(Math.round(parseFloat(space))).toBe(Math.round(box.height));
});

test("pressing an item moves the pill there, decelerating; a badge clears on its own onSelect", async ({ page }) => {
  await stretch(page);
  const from = await centreOf(page, "주문"), to = await centreOf(page, "알림");
  await bar(page).getByRole("button", { name: /알림/ }).click();
  await expect(page.getByTestId("bn-tab")).toHaveText("alerts");
  expect(await seek(page, 0.25, '[data-testid="bottomnav"] .bottomnav-list')).toBeGreaterThan(0);
  const quarter = await pillX(page);
  expect((quarter - from) / (to - from)).toBeGreaterThan(0.3);
  expect((quarter - from) / (to - from)).toBeLessThan(1);
  await release(page);
  await settled(page);
  expect(Math.abs((await pillX(page)) - to)).toBeLessThan(1);
  await expect(bar(page).getByRole("button", { name: "알림" })).toBeVisible();
  await expect(bar(page).locator('[aria-current="page"] .bottomnav-badge')).toHaveCount(0);
});

test("badges: a count is read after the label, above 99 shows 99+; a disabled item does nothing", async ({ page }) => {
  await expect(bar(page).getByRole("button", { name: "알림, 새 항목 3개" })).toBeVisible();
  await page.getByTestId("bn-alert").click();
  await expect(bar(page).getByRole("button", { name: "알림, 새 항목 4개" })).toBeVisible();
  const off = bar(page).getByRole("link", { name: "통계" });
  await expect(off).toHaveAttribute("aria-disabled", "true");
  await off.click({ force: true });
  await expect(page.getByTestId("bn-tab")).toHaveText("orders");
});

test("hides while scrolling down and comes back scrolling up; Tab brings it back", async ({ page }) => {
  await wheel(page, 600);
  await expect(bar(page)).toHaveAttribute("data-away", "");
  await settled(page);
  const vh = page.viewportSize()!.height;
  expect(Math.round((await bar(page).boundingBox())!.y)).toBeGreaterThanOrEqual(vh);
  await wheel(page, -200);
  await expect(bar(page)).not.toHaveAttribute("data-away");
  await wheel(page, 400);
  await expect(bar(page)).toHaveAttribute("data-away", "");
  await bar(page).getByRole("button", { name: /홈/ }).focus();
  await expect(bar(page)).not.toHaveAttribute("data-away");
});

test("the hide slides out (accelerating) and back in; reduced motion: at once", async ({ page }) => {
  await stretch(page);
  await wheel(page, 600);
  await expect(bar(page)).toHaveAttribute("data-away", "");
  expect(await seek(page, 0.5, '[data-testid="bottomnav"]')).toBeGreaterThan(0);
  const half = await bar(page).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42 || parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
  const h = (await bar(page).boundingBox())!.height;
  // Ease-in: under half the way at half the time.
  expect(half).toBeGreaterThan(0);
  expect(half).toBeLessThan(h / 2);
  await release(page);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await wheel(page, -300);
  await expect(bar(page)).not.toHaveAttribute("data-away");
  expect(await bar(page).evaluate((el) => el.getAnimations().length)).toBe(0);
});

test("the toasts and the docked SaveBar stand above it", async ({ page }) => {
  const top = (await bar(page).boundingBox())!.y;
  await page.getByTestId("bn-toast").click();
  const toast = page.locator(".toast").first();
  await expect(toast).toBeVisible();
  await settled(page);
  expect((await toast.boundingBox())!.y + (await toast.boundingBox())!.height).toBeLessThanOrEqual(top);
  await page.getByTestId("bn-dirty").click();
  const save = page.getByTestId("bn-savebar");
  await expect(save).toBeVisible();
  await settled(page);
  const s = (await save.boundingBox())!;
  expect(s.y + s.height).toBeLessThanOrEqual(top);
  await page.getByTestId("bn-dirty").click();
});

test("by default it shows only at 900px and below", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.evaluate(() => {
    const nav = document.querySelector<HTMLElement>('[data-testid="bottomnav"]')!;
    nav.setAttribute("data-hide-above", "900");
  });
  await expect(bar(page)).toBeHidden();
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(bar(page)).toBeVisible();
});

test("right to left: the first item is on the right, and the pill follows", async ({ page }) => {
  await page.goto("/?dir=rtl#bottomnav");
  const [home, me] = await Promise.all([centreOf(page, "홈"), bar(page).getByRole("link", { name: /내 정보/ }).evaluate((el) => el.getBoundingClientRect().left)]);
  expect(home).toBeGreaterThan(me);
  await settled(page);
  expect(Math.abs((await pillX(page)) - (await centreOf(page, "주문")))).toBeLessThan(1);
});

test("no axe violations @chromium", async ({ page }) => {
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
