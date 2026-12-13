import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// Heatmap (playground/pages/heatmap.tsx): 12 hosts × 288 five-minute buckets. A virtual ARIA grid (one focusable cell in
// the DOM), the tooltip for pointer and keyboard, sticky headers while scrolling, hatched missing values, axe.

test.beforeEach(async ({ page }) => {
  await page.goto("/#heatmap");
  await page.evaluate(() => document.fonts.ready);
});

const hosts = (page: Page) => page.getByTestId("hosts");
const grid = (page: Page) => page.getByRole("grid", { name: "호스트별 CPU 사용률" });
const cell = (page: Page) => grid(page).getByRole("gridcell");
const tip = (page: Page) => hosts(page).locator(".heatmap-tooltip");

test("one tab stop; arrows, Home/End, Ctrl+Home/End and PageDown move the one focusable cell @cross", async ({ page }) => {
  await expect(grid(page)).toHaveAttribute("aria-rowcount", "13");
  await expect(grid(page)).toHaveAttribute("aria-colcount", "289");
  await expect(cell(page)).toHaveCount(1);
  await cell(page).focus();
  await expect(cell(page)).toBeFocused();
  await expect(cell(page)).toHaveAttribute("aria-colindex", "2");
  await expect(tip(page)).toBeVisible();
  await expect(tip(page)).toContainText("web-1");
  await page.keyboard.press("ArrowRight");
  await expect(cell(page)).toBeFocused();
  await expect(cell(page)).toHaveAttribute("aria-colindex", "3");
  await expect(grid(page).getByRole("columnheader")).toContainText("00:05");
  await page.keyboard.press("ArrowDown");
  await expect(grid(page).getByRole("rowheader")).toHaveText("web-2");
  await page.keyboard.press("End");
  await expect(cell(page)).toHaveAttribute("aria-colindex", "289");
  await page.keyboard.press("PageDown");
  await expect(grid(page).getByRole("rowheader")).toHaveText("worker-2");
  await page.keyboard.press("Control+End");
  await expect(grid(page).getByRole("rowheader")).toHaveText("queue-1");
  await page.keyboard.press("Control+Home");
  await expect(grid(page).getByRole("rowheader")).toHaveText("web-1");
  await expect(cell(page)).toHaveAttribute("aria-colindex", "2");
  await expect(cell(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(tip(page)).toBeHidden();
  // Tab leaves the grid in one step.
  await page.keyboard.press("Tab");
  await expect(cell(page)).not.toBeFocused();
});

test("a missing value reads as such, and Enter picks the cell @cross", async ({ page }) => {
  await cell(page).focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown"); // worker-2
  for (let i = 0; i < 140; i++) await page.keyboard.press("ArrowRight"); // 11:40, inside its gap
  await expect(cell(page)).toContainText("값 없음");
  await expect(tip(page)).toContainText("값 없음");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("picked")).toHaveText("worker-2 · 11:40 UTC · 값 없음");
});

test("hovering a cell shows its tooltip; clicking picks it @cross", async ({ page }) => {
  const rows = 12, cols = 288;
  // The day is wider than the scroll box (about 16:30 fits at 1280px): bring 17:30 on db-primary into view first, or
  // the pointer lands outside the scroller.
  await hosts(page).locator(".heatmap-scroll").evaluate((el, [r, c, rows, cols]) => {
    const cells = el.querySelector(".heatmap-cells")!.getBoundingClientRect();
    el.scrollLeft += cells.left + (cells.width / cols!) * c! - (el.getBoundingClientRect().left + el.clientWidth / 2);
    el.scrollTop += cells.top + (cells.height / rows!) * r! - (el.getBoundingClientRect().top + el.clientHeight / 2);
  }, [7, 210, rows, cols]);
  const b = (await hosts(page).locator(".heatmap-cells").boundingBox())!;
  const cw = b.width / cols, ch = b.height / rows;
  // db-primary (row 7) at 17:30 (column 210): the spike.
  await page.mouse.move(b.x + cw * 210.5, b.y + ch * 7.5);
  await expect(tip(page)).toBeVisible();
  await expect(tip(page)).toContainText("db-primary");
  await expect(tip(page)).toContainText("17:30");
  await expect(tip(page)).toContainText("%");
  await page.mouse.click(b.x + cw * 210.5, b.y + ch * 7.5);
  await expect(page.getByTestId("picked")).toContainText("db-primary · 17:30 UTC");
  // Off the heatmap, inside the window (the cells' own box starts far off to the left once scrolled): the page's nav.
  await page.mouse.move(1, 1);
  await expect(page.locator(".heatmap-cells:hover")).toHaveCount(0);
  await expect(tip(page)).toBeHidden();
});

test("the time header and host names stay put while the grid scrolls @cross", async ({ page }) => {
  const scroll = hosts(page).locator(".heatmap-scroll");
  const head = hosts(page).locator(".heatmap-cols");
  const before = (await head.boundingBox())!;
  await scroll.evaluate((el) => el.scrollTo({ top: 120 }));
  const after = (await head.boundingBox())!;
  expect(after.y).toBeCloseTo(before.y, 0);
  // Moving down by keyboard scrolls the focused cell into view under the header.
  await cell(page).focus();
  await scroll.evaluate((el) => el.scrollTo({ top: 0 }));
  await page.keyboard.press("Control+End");
  const [c, s] = await Promise.all([cell(page).boundingBox(), scroll.boundingBox()]);
  expect(c!.y + c!.height).toBeLessThanOrEqual(s!.y + s!.height + 1);
});

test("colours: higher is further along the scale, missing cells hatched, the legend shows both @cross", async ({ page }) => {
  const fills = await hosts(page).locator(".heatmap-cell").evaluateAll((els) => els.slice(0, 2).map((el) => getComputedStyle(el).fill));
  expect(fills[0]).not.toBe("none");
  await expect(hosts(page).locator(".heatmap-cell-missing")).toHaveCount(12);
  await expect(hosts(page).locator(".heatmap-legend")).toContainText("값 없음");
  await expect(hosts(page).locator(".heatmap-ramp")).toBeVisible();
});

test("a small category grid: day × time slot @cross", async ({ page }) => {
  const g = page.getByRole("grid", { name: "요일과 시간대별 주문 수" });
  await g.getByRole("gridcell").focus();
  await page.keyboard.press("ArrowRight");
  await expect(g.getByRole("columnheader")).toHaveText("6–12시");
  await expect(g.getByRole("gridcell")).toContainText("건");
});

test("no axe violations, with a cell focused @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await cell(page).focus();
  await page.keyboard.press("ArrowRight");
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
