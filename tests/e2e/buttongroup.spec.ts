import { test, expect, type Page, stretch, seek, release, settled } from "./fixtures";
import AxeBuilder from "./axe";

// ButtonGroup and SplitButton (playground/pages/buttongroup.tsx): joined corners and the parting hairline, sizes and
// fills handed down, right to left, a Toolbar around a group, the split button's menu (keys, focus return, loading) and
// its chevron turning over.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#buttongroup`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

/** Each button's box and corner radii (start-start, start-end, end-end, end-start as the browser computes them). */
const shape = (page: Page, group: string) =>
  page.locator(group).evaluate((g) =>
    [...g.querySelectorAll<HTMLElement>(":scope > .btn, :scope > .icon-btn")].map((b) => {
      const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
      return {
        left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height,
        tl: parseFloat(cs.borderTopLeftRadius), tr: parseFloat(cs.borderTopRightRadius),
        br: parseFloat(cs.borderBottomRightRadius), bl: parseFloat(cs.borderBottomLeftRadius),
        bg: cs.backgroundColor,
      };
    }));

test("a joined row: square inner corners, rounded outer ones, a 1px hairline between, one height", async ({ page }) => {
  const b = await shape(page, '[data-testid="range"]');
  expect(b).toHaveLength(3);
  expect(b[0]!.tl).toBeGreaterThan(0);
  expect(b[0]!.bl).toBeGreaterThan(0);
  expect([b[0]!.tr, b[0]!.br, b[1]!.tl, b[1]!.tr, b[1]!.br, b[1]!.bl, b[2]!.tl, b[2]!.bl]).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  expect(b[2]!.tr).toBeGreaterThan(0);
  for (let i = 1; i < b.length; i++) expect(b[i]!.left - b[i - 1]!.right).toBeCloseTo(1, 1);
  expect(new Set(b.map((x) => x.height)).size).toBe(1);
  // The group's variant reached the buttons: secondary fill.
  await expect(page.locator('[data-testid="range"] > .btn').first()).toHaveClass(/btn-secondary/);
});

test("IconButtons take the group's size and fill; a press doesn't shrink a joined button", async ({ page }) => {
  const z = await shape(page, '[data-testid="zoom"]');
  expect(new Set(z.map((x) => Math.round(x.height))).size).toBe(1);
  expect(z[0]!.bg).toBe(z[1]!.bg); // the minus IconButton has the Button's secondary fill
  const minus = page.locator('[data-testid="zoom"] > .icon-btn').first();
  const before = (await minus.boundingBox())!;
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await settled(page);
  expect(await minus.evaluate((el) => getComputedStyle(el).scale)).toBe("none");
  await page.mouse.up();
});

test("vertical: square corners along the block axis; detached keeps every corner", async ({ page }) => {
  const v = await shape(page, '[data-testid="vertical"]');
  expect(v[0]!.tl).toBeGreaterThan(0);
  expect([v[0]!.bl, v[0]!.br, v[1]!.tl, v[1]!.tr, v[2]!.tl]).toEqual([0, 0, 0, 0, 0]);
  expect(v[1]!.top - v[0]!.bottom).toBeCloseTo(1, 1);
  const d = await shape(page, '[data-testid="detached"]');
  expect(d.every((x) => x.tl > 0 && x.tr > 0 && x.br > 0 && x.bl > 0)).toBe(true);
  expect(d[1]!.left - d[0]!.right).toBeCloseTo(8, 0);
});

test("right to left: the first button is on the right and its rounded corners face outward", async ({ page }) => {
  await go(page, "?dir=rtl");
  const b = await shape(page, '[data-testid="range"]');
  expect(b[0]!.left).toBeGreaterThan(b[2]!.left);
  expect(b[0]!.tr).toBeGreaterThan(0);
  expect(b[0]!.tl).toBe(0);
  expect(b[2]!.tl).toBeGreaterThan(0);
});

test("each button is its own Tab stop; a disabled group's buttons are all off", async ({ page, browserName }) => {
  await page.locator('[data-testid="range-일"]').focus();
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab"); // WebKit tabs to buttons only with Option
  await expect(page.locator('[data-testid="range-주"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("range-out")).toHaveText("주 보기");
  for (const b of await page.locator('[data-testid="export"] > .btn').all()) await expect(b).toBeDisabled();
});

test("inside a Toolbar the group's buttons join its arrow-key order", async ({ page }) => {
  const items = page.locator('[data-testid="toolbar"] button');
  await items.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(items.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(items.nth(2)).toBeFocused();
});

// data-testid goes to the main button (native props do); the group is the .split-btn around it.
const SAVE = '.split-btn:has(> [data-testid="save"])';
const chevron = (page: Page) => page.locator(`${SAVE} .split-btn-menu`);

test("split button: the main button runs its action; the chevron opens the menu under its end edge, a pick returns focus", async ({ page }) => {
  await page.locator(`${SAVE} .split-btn-main`).click();
  await expect(page.getByTestId("log")).toHaveText("저장");
  const c = chevron(page);
  // The demo's save keeps the pair loading for 1.2s, and a loading split button won't open its menu.
  await expect(c).not.toHaveAttribute("aria-disabled", { timeout: 5000 });
  await settled(page);
  // Under the edge only when there is room. The page ends just under the pair (bottom 651px), so it can't be scrolled
  // up, and in a 720px window the menu (about 140px) rightly flips above it: a taller window gives it the room.
  await page.setViewportSize({ width: 1280, height: 1000 });
  await c.click();
  const panel = page.locator(".menu:popover-open");
  await expect(panel).toBeVisible();
  await settled(page);
  const [cb, pb, gb] = await Promise.all([c.boundingBox(), panel.boundingBox(), page.locator(SAVE).boundingBox()]);
  expect(pb!.y).toBeGreaterThanOrEqual(cb!.y + cb!.height - 1);
  expect(Math.abs(pb!.x + pb!.width - (gb!.x + gb!.width))).toBeLessThan(2); // aligned to the pair's end edge
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("log")).toHaveText("저장하고 닫기");
  await expect(panel).toHaveCount(0);
  await expect(c).toBeFocused();
});

test("split button: ↓ on the chevron opens on the first row; while loading it stays shut and keeps focus", async ({ page }) => {
  const c = chevron(page);
  await c.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".menu:popover-open .menu-item").first()).toBeFocused();
  await page.keyboard.press("Enter"); // 임시 저장: starts a 1.2s save
  await expect(c).toBeFocused();
  await expect(c).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator(".menu:popover-open")).toHaveCount(0);
  await expect(c).toBeFocused();
  await expect(page.locator(`${SAVE} .split-btn-main`)).toHaveAttribute("aria-busy", "true");
  await expect(c).not.toHaveAttribute("aria-disabled", { timeout: 5000 });
});

test("split button: the chevron turns over as the menu opens, part way mid-motion", async ({ page }) => {
  await stretch(page);
  await chevron(page).click();
  expect(await seek(page, 0.4, `${SAVE} .menu-chevron`)).toBeGreaterThan(0);
  const mid = await page.locator(`${SAVE} .menu-chevron`).evaluate((el) => parseFloat(getComputedStyle(el).rotate) || 0);
  await release(page);
  expect(mid).toBeGreaterThan(10);
  expect(mid).toBeLessThan(200);
  await settled(page);
  expect(await page.locator(`${SAVE} .menu-chevron`).evaluate((el) => parseFloat(getComputedStyle(el).rotate))).toBe(180);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator(`${SAVE} .split-btn-menu`).click();
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
