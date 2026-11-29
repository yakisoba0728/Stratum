import { test, expect, settled, type Locator, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// TopNav (playground/pages/topnav.tsx): a sticky site bar that turns translucent once the page scrolls under it, the
// current link, the narrow-screen fold into a menu button + Drawer, and a group of links in a Menu.

const go = async (page: Page, width = 1280) => {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/#topnav");
  await page.evaluate(() => document.fonts.ready);
};
const css = (loc: Locator, prop: string, pseudo?: string) =>
  loc.evaluate((el, [prop, pseudo]) => getComputedStyle(el, pseudo).getPropertyValue(prop!), [prop, pseudo] as const);
const box = async (loc: Locator) => (await loc.boundingBox())!;
const bar = (page: Page) => page.getByTestId("topnav");
const menuButton = (page: Page) => bar(page).locator(".topnav-menu-btn");
const scrollPage = (page: Page, y: number) => page.evaluate((y) => new Promise((r) => { window.scrollBy(0, y); requestAnimationFrame(() => requestAnimationFrame(r)); }), y);

test("sticks to the top above the content, and once the page scrolls under it gains a hairline and a translucent blur @cross", async ({ page }) => {
  await go(page);
  const nav = bar(page);
  await expect(nav).not.toHaveAttribute("data-scrolled");
  expect(await css(nav, "position")).toBe("sticky");
  const zSticky = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--z-sticky").trim());
  expect(await css(nav, "z-index")).toBe(zSticky);
  const opaque = await css(nav, "background-color");
  await scrollPage(page, 600);
  await expect(nav).toHaveAttribute("data-scrolled", "");
  expect((await box(nav)).y).toBeCloseTo(0, 0);
  await settled(page);
  // Translucent (an alpha below 1) with the page blurred behind; a hairline under it.
  const bg = await css(nav, "background-color");
  expect(bg).not.toBe(opaque);
  expect(bg).toMatch(/0\.8\)$/);
  const filter = (await css(nav, "backdrop-filter")) || (await css(nav, "-webkit-backdrop-filter"));
  expect(filter).toContain("blur");
  expect(await css(nav, "border-bottom-color")).not.toBe("rgba(0, 0, 0, 0)");
  // Content scrolled under it is drawn below it (the bar is what the pointer hits at its centre).
  const b = await box(nav);
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x!, y!)?.closest(".topnav"), [b.x + b.width / 2, b.y + b.height - 4])).toBe(true);
  await scrollPage(page, -10_000);
  await expect(nav).not.toHaveAttribute("data-scrolled");
});

test("blur={false}, sticky={false}: an opaque bar that scrolls away with the page", async ({ page }) => {
  await go(page);
  const plain = page.getByTestId("topnav-plain");
  expect(await css(plain, "position")).toBe("relative");
  await plain.scrollIntoViewIfNeeded();
  await scrollPage(page, 50);
  expect(await css(plain, "backdrop-filter")).toMatch(/^(none|)$/);
});

test("the current link is in the text colour with an accent bar on the bar's bottom edge; following a link moves it", async ({ page }) => {
  await go(page);
  const nav = page.getByRole("navigation", { name: "주 메뉴" }).first();
  const current = nav.locator('a[aria-current="page"]');
  await expect(current).toHaveText("기능");
  const other = nav.getByRole("link", { name: "요금" });
  expect(await css(current, "color")).not.toBe(await css(other, "color"));
  const accent = await page.evaluate(() => { const i = document.body.appendChild(document.createElement("i")); i.style.color = "var(--color-accent)"; const c = getComputedStyle(i).color; i.remove(); return c; });
  expect(await css(current, "background-color", "::after")).toBe(accent);
  // The bar sits on the bar's bottom edge (64px tall bar, 34px link: 15px below the link).
  const barBox = await box(bar(page)), link = await box(current);
  const indicatorBottom = await current.evaluate((el) => {
    const s = getComputedStyle(el, "::after");
    return el.getBoundingClientRect().bottom - parseFloat(s.bottom);
  });
  expect(indicatorBottom).toBeCloseTo(barBox.y + barBox.height - 1, 0); // inside the 1px bottom border
  expect(link.height).toBe(34);
  await other.click();
  await expect(other).toHaveAttribute("aria-current", "page");
  await expect(nav.locator('a[aria-current="page"]')).toHaveCount(1);
});

test("a group opens a menu from the keyboard; Enter follows the picked link (onNavigate) @cross", async ({ page }) => {
  await go(page);
  const trigger = bar(page).locator(".topnav-group-btn");
  await expect(trigger).toHaveText("자료");
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  const menu = page.locator(".menu:popover-open");
  await expect(menu).toBeVisible();
  await expect(menu.locator('[role="menuitem"]')).toHaveText(["문서", "가이드", "블로그"]);
  await expect(menu.locator('[role="menuitem"]').first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByTestId("went")).toHaveText("메뉴에서 고른 곳: /guides");
});

test("narrow: the links fold into a menu button; the drawer has the same links, focuses the current one, traps Tab, and Escape returns focus @cross", async ({ page }) => {
  await go(page, 600);
  const nav = bar(page);
  await expect(nav.locator(".topnav-nav")).toBeHidden();
  const button = menuButton(page);
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute("aria-label", "메뉴 열기");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  // It sits at the end, after the actions.
  const actions = await box(nav.locator(".topnav-actions"));
  expect((await box(button)).x).toBeGreaterThan(actions.x + actions.width - 1);
  await button.focus();
  await page.keyboard.press("Enter");
  const drawer = page.locator("dialog.topnav-drawer[open]");
  await expect(drawer).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(drawer.locator(".topnav-drawer-link")).toHaveText(["기능", "요금", "문서", "가이드", "블로그", "고객 사례"]);
  await expect(drawer.locator('.topnav-drawer-link[aria-current="page"]')).toBeFocused();
  await expect(drawer.locator(".topnav-drawer-group-label")).toHaveText("자료");
  await expect(drawer.locator(".drawer-footer .btn")).toHaveText("무료로 시작");
  // Tab stays in the drawer.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    // (Past the last control the browser may pass through the document itself on its way round.)
    expect(await page.evaluate(() => { const a = document.activeElement; return !a || a === document.body || !!a.closest("dialog.topnav-drawer"); })).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute("aria-expanded", "false");
});

test("narrow: following a drawer link closes the drawer and marks the new current link", async ({ page }) => {
  await go(page, 600);
  await menuButton(page).click();
  const drawer = page.locator("dialog.topnav-drawer[open]");
  await expect(drawer).toBeVisible();
  await drawer.getByRole("link", { name: "고객 사례" }).click();
  await expect(drawer).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("navigation", { name: "주 메뉴" }).first().locator('a[aria-current="page"]')).toHaveText("고객 사례");
});

test("widening past the fold closes an open drawer, and the links are back in the bar", async ({ page }) => {
  await go(page, 600);
  await menuButton(page).click();
  const drawer = page.locator("dialog.topnav-drawer[open]");
  await expect(drawer).toBeVisible();
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(drawer).toBeHidden();
  await expect(menuButton(page)).toBeHidden();
  await expect(bar(page).locator(".topnav-nav")).toBeVisible();
});

test("collapse=lg folds below 1024px", async ({ page }) => {
  await go(page, 1000);
  const plain = page.getByTestId("topnav-plain");
  await expect(plain.locator(".topnav-nav")).toBeHidden();
  await expect(plain.locator(".topnav-menu-btn")).toBeVisible();
  // The default (md) bar still shows its links at this width.
  await expect(bar(page).locator(".topnav-nav")).toBeVisible();
});

test("no axe violations, wide and in the open drawer @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await go(page);
  const fmt = (r: Awaited<ReturnType<AxeBuilder["analyze"]>>) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect(fmt(await new AxeBuilder({ page }).include("main").analyze())).toEqual([]);
  await page.setViewportSize({ width: 600, height: 800 });
  await menuButton(page).click();
  await expect(page.locator("dialog.topnav-drawer[open]")).toBeVisible();
  await settled(page);
  expect(fmt(await new AxeBuilder({ page }).include("dialog.topnav-drawer[open]").analyze())).toEqual([]);
});

test("forced colours: the scrolled bar's hairline and the current link's bar stay visible @chromium", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await go(page);
  const current = bar(page).locator('a[aria-current="page"]');
  expect(await css(current, "background-color", "::after")).not.toMatch(/rgba\(0, 0, 0, 0\)/);
  await scrollPage(page, 600);
  await expect(bar(page)).toHaveAttribute("data-scrolled", "");
  expect(await css(bar(page), "backdrop-filter")).toMatch(/^(none|)$/);
});

test("in a frame: collapseOn=container folds by the bar's width, the frame's scroll blurs it, --topnav-bg paints it", async ({ page }) => {
  await go(page);
  const frame = page.getByTestId("topnav-frame");
  const framed = page.getByTestId("topnav-framed");
  await frame.scrollIntoViewIfNeeded();
  // A 1280px window, a 480px bar: folded, as the md fold says for 480px.
  await expect(framed).toHaveAttribute("data-collapse-on", "container");
  await expect(framed.locator(".topnav-nav")).toBeHidden();
  await expect(framed.locator(".topnav-menu-btn")).toBeVisible();
  // The page's bar at the same window width is not.
  await expect(bar(page).locator(".topnav-nav")).toBeVisible();
  // --topnav-bg on the frame (the white surface), not the page background.
  const surface = await frame.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await css(framed, "background-color")).toBe(surface);
  // The frame scrolls: the bar stays at its top and turns translucent; back at the top it is plain again.
  await expect(framed).not.toHaveAttribute("data-scrolled");
  await frame.evaluate((el) => new Promise((r) => { el.scrollTop = 200; requestAnimationFrame(() => requestAnimationFrame(r)); }));
  await expect(framed).toHaveAttribute("data-scrolled", "");
  expect(Math.abs((await box(framed)).y - (await box(frame)).y)).toBeLessThanOrEqual(1.5);
  await settled(page);
  expect(await css(framed, "background-color")).toMatch(/0\.8\)$/);
  await frame.evaluate((el) => new Promise((r) => { el.scrollTop = 0; requestAnimationFrame(() => requestAnimationFrame(r)); }));
  await expect(framed).not.toHaveAttribute("data-scrolled");
  // Its drawer opens from the bar's button; widening the frame past the fold closes it and the links come back.
  await framed.locator(".topnav-menu-btn").click();
  const drawer = page.locator("dialog.topnav-drawer[open]");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("navigation", { name: "틀 메뉴" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await framed.locator(".topnav-menu-btn").click();
  await expect(drawer).toBeVisible();
  await page.evaluate(() => { (document.querySelector('[data-testid="topnav-frame"]') as HTMLElement).style.width = "900px"; });
  await expect(drawer).toBeHidden();
  await expect(framed.locator(".topnav-nav")).toBeVisible();
  await expect(framed.locator(".topnav-menu-btn")).toBeHidden();
});
