import { test, expect, type Page, stretch, seek, release } from "./fixtures";
import AxeBuilder from "./axe";

// IncidentBanner (playground/pages/incidentbanner.tsx): a named region in Alert's tones; one notice at a time with a
// count and previous/next that keep focus while the content swaps (with a fade); folding and hiding reported to the
// app; later notices announced (critical ones assertively); --incidentbanner-height for an AppShell under it.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#incidentbanner`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const P = '[data-testid="pager"]';

test("a named region in the tone's wash: title, status, affected services, start time and action", async ({ page }) => {
  const region = page.locator(P);
  await expect(region).toHaveAttribute("aria-label", "장애 알림");
  const item = region.locator(".incidentbanner-item");
  await expect(item).toHaveAttribute("data-tone", "danger");
  await expect(item.locator(".incidentbanner-title")).toHaveText("카드 결제 승인 지연");
  await expect(item.locator(".incidentbanner-status")).toHaveText("원인 확인");
  await expect(item.locator(".incidentbanner-services")).toHaveText("영향: 결제 API, 웹훅");
  await expect(item.locator(".incidentbanner-time")).toHaveText(/분 전 시작$/);
  await expect(item.locator(".incidentbanner-actions a")).toHaveText("상태 페이지");
  const [bg, surface] = await Promise.all([item.evaluate((el) => getComputedStyle(el).backgroundColor), page.locator("main").evaluate((el) => getComputedStyle(el).backgroundColor)]);
  expect(bg).not.toBe(surface);
});

test("previous/next page through the notices, keep focus, and fade the new one in", async ({ page }) => {
  const position = page.locator(`${P} .incidentbanner-position`);
  await expect(position).toHaveText("3건 중 1번째");
  const next = page.locator(`${P} .incidentbanner-step[data-dir="next"]`);
  await next.focus();
  await stretch(page);
  await page.keyboard.press("Enter");
  await expect(position).toHaveText("3건 중 2번째");
  await expect(next).toBeFocused();
  expect(await seek(page, 0.3, `${P} .incidentbanner-content`)).toBeGreaterThan(0);
  const o = parseFloat(await page.locator(`${P} .incidentbanner-content`).evaluate((el) => getComputedStyle(el).opacity));
  expect(o).toBeGreaterThan(0.05);
  expect(o).toBeLessThan(0.95);
  await release(page);
  await expect(page.locator(`${P} .incidentbanner-item`)).toHaveAttribute("data-tone", "warning");
  await page.keyboard.press("Enter");
  await expect(position).toHaveText("3건 중 3번째");
  // Off at the last one, and the focus stays on it (aria-disabled, not disabled).
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await expect(next).toBeFocused();
  await expect(page.locator(`${P} .incidentbanner-item`)).toHaveAttribute("data-tone", "info");
});

test("fold and hide: the app is told, and stores them", async ({ page }) => {
  await page.locator(`${P} .incidentbanner-fold`).click();
  await expect(page.getByTestId("stored")).toHaveText('{"collapsed":["pay"],"dismissed":[]}');
  await expect(page.locator(`${P} .incidentbanner-services`)).toHaveCount(0);
  await expect(page.locator(`${P} .incidentbanner-fold`)).toHaveAttribute("aria-expanded", "false");
  const hide = page.locator(`${P} .incidentbanner-controls .icon-btn`).last();
  await hide.click();
  await expect(page.getByTestId("stored")).toHaveText('{"collapsed":["pay"],"dismissed":["pay"]}');
  await expect(page.locator(`${P} .incidentbanner-position`)).toHaveText("2건 중 1번째");
  await expect(hide).toBeFocused(); // the item stays: focus isn't dropped
  await expect(page.locator(`${P} .incidentbanner-title`)).toHaveText("알림 메일 지연");
});

test("later notices are announced: critical assertively, minor politely; those at load are not", async ({ page }) => {
  const polite = page.locator(`${P} ~ .incidentbanner-announcer [role="status"]`);
  const urgent = page.locator(`${P} ~ .incidentbanner-announcer [role="alert"]`);
  await expect(polite).toHaveText("");
  await expect(urgent).toHaveText("");
  await page.getByTestId("add-minor").click();
  await expect(polite).toHaveText("새 장애 알림: 검색 느림, 조사 중");
  await page.getByTestId("add-critical").click();
  await expect(urgent).toHaveText("새 장애 알림: 로그인 장애, 조사 중");
  await expect(page.locator(`${P} .incidentbanner-position`)).toHaveText("5건 중 1번째");
});

test("a resolved incident turns green", async ({ page }) => {
  await page.getByTestId("resolve").click();
  await expect(page.locator(`${P} .incidentbanner-item`)).toHaveAttribute("data-tone", "success");
  await expect(page.locator(`${P} .incidentbanner-status`)).toHaveText("해결됨");
});

test("list: every notice stacked; a folded one shows its first line only", async ({ page }) => {
  const L = '[data-testid="list"]';
  await expect(page.locator(`${L} .incidentbanner-item`)).toHaveCount(3);
  await expect(page.locator(`${L} .incidentbanner-pager`)).toHaveCount(0);
  await expect(page.locator(`${L} .incidentbanner-item`).nth(2)).toHaveAttribute("data-collapsed");
  await expect(page.locator(`${L} .incidentbanner-item`).nth(2).locator(".incidentbanner-details")).toHaveCount(0);
});

test("--incidentbanner-height on <html>; a viewport-filling AppShell gives that much up", async ({ page }) => {
  const h = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--incidentbanner-height").trim());
  expect(h).toMatch(/^\d+(\.\d+)?px$/);
  const shell = await page.evaluate(() => {
    const el = document.createElement("div");
    el.className = "shell";
    document.body.append(el);
    const r = el.getBoundingClientRect().height;
    el.remove();
    return r;
  });
  // Both banners are on the page; the variable holds one of them (the last measured): the shell is shorter than the viewport by it.
  expect(Math.round(shell)).toBe(Math.round(page.viewportSize()!.height - parseFloat(h)));
});

test("a sticky TopNav sticks under a sticky banner, not behind it; a static one, or one under a banner that scrolls away, doesn't move", async ({ page }) => {
  const tops = () =>
    page.evaluate(() => {
      const nav = (cls: string) => Object.assign(document.createElement("header"), { className: cls });
      const sticky = nav("topnav"), plain = nav("topnav topnav-static");
      document.body.append(sticky, plain);
      const r = [getComputedStyle(sticky).top, getComputedStyle(plain).top];
      sticky.remove();
      plain.remove();
      return r;
    });
  // The banners on the page scroll away with it: the bar keeps the top. (A relative bar's `top: auto` reads "auto" or
  // "0px", by engine.)
  let [sticky, plain] = await tops();
  expect(sticky).toBe("0px");
  expect(["auto", "0px"]).toContain(plain);
  const h = await page.evaluate(() => {
    document.querySelector(".incidentbanner")!.setAttribute("data-sticky", "");
    return getComputedStyle(document.documentElement).getPropertyValue("--incidentbanner-height").trim();
  });
  expect(h).toMatch(/^[1-9]\d*(\.\d+)?px$/);
  [sticky, plain] = await tops();
  expect(sticky).toBe(h);
  expect(["auto", "0px"]).toContain(plain);
});

test("right to left: the icon and title on the right, the controls on the left", async ({ page }) => {
  await go(page, "?dir=rtl");
  const [icon, controls] = await Promise.all([page.locator(`${P} .incidentbanner-icon`).boundingBox(), page.locator(`${P} .incidentbanner-controls`).boundingBox()]);
  expect(icon!.x).toBeGreaterThan(controls!.x);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="resolve"]').click();
  await page.locator(`${P} .incidentbanner-fold`).click();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
