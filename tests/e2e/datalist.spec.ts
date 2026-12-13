import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// DataList (playground/pages/datalist.tsx): a <dl> of label–value pairs. Horizontal pairs line their labels up per
// column; columns fold by the list's own width (a container query); bordered draws a hairline around every cell;
// an empty value shows "—" and reads "없음".

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#datalist`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const ORDER = '[data-testid="order"]';
const rects = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }));

test("a <dl> of <dt>/<dd> pairs in two columns; labels in a column line up; span full takes the row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator(ORDER)).toHaveJSProperty("tagName", "DL");
  await expect(page.locator(`${ORDER} > div > dt`)).toHaveCount(7);
  await expect(page.locator(`${ORDER} > div > dd`)).toHaveCount(7);
  const items = await rects(page, `${ORDER} > .datalist-item`);
  // Two per row: 1 and 2 side by side, 3 under 1.
  expect(items[0]!.y).toBe(items[1]!.y);
  expect(items[1]!.x).toBeGreaterThan(items[0]!.x);
  expect(items[2]!.x).toBe(items[0]!.x);
  expect(items[2]!.y).toBeGreaterThan(items[0]!.y);
  // The values of one column start at the same x, past the longest label of that column.
  const values = await rects(page, `${ORDER} .datalist-value`);
  expect(values[0]!.x).toBe(values[2]!.x);
  expect(values[2]!.x).toBe(values[4]!.x);
  // The address spans the whole row.
  const list = (await page.locator(ORDER).boundingBox())!;
  expect(items[6]!.x).toBe(Math.round(list.x));
  expect(items[6]!.w).toBeGreaterThan(list.width - 2);
});

test("an empty value shows a dash and reads 'None' for screen readers; a custom empty value replaces it", async ({ page }) => {
  const coupon = page.locator(`${ORDER} .datalist-item`).nth(4).locator("dd");
  await expect(coupon).toHaveAttribute("data-empty", "");
  await expect(coupon).toHaveText("—없음");
  await expect(coupon.locator('[aria-hidden="true"]')).toHaveText("—");
  // The word is visually hidden.
  const hidden = (await coupon.locator(".datalist-empty-label").boundingBox())!;
  expect(hidden.width).toBeLessThanOrEqual(1);
  await expect(page.locator('[data-testid="file"] .datalist-item').nth(3).locator("dd")).toHaveText("없음");
});

test("bordered: hairlines between cells, labels on a tinted ground; vertical puts the label above", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const A = '[data-testid="account"]';
  const list = page.locator(A);
  expect(await list.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("1px");
  const [label, value] = await page.locator(`${A} .datalist-item`).first().evaluate((el) => [el.querySelector("dt")!, el.querySelector("dd")!].map((e) => getComputedStyle(e).backgroundColor));
  expect(label).not.toBe(value);
  const [dt, dd] = await page.locator(`${A} .datalist-item`).first().evaluate((el) => [el.querySelector("dt")!, el.querySelector("dd")!].map((e) => e.getBoundingClientRect().top));
  expect(dd!).toBeGreaterThan(dt!);
  // Three columns: items 1–3 on one row; "마지막 로그인" spans two.
  const items = await rects(page, `${A} > .datalist-item`);
  expect(new Set(items.slice(0, 3).map((r) => r.y)).size).toBe(1);
  expect(items[4]!.w).toBeGreaterThan(items[3]!.w * 1.8);
});

test("columns fold by the list's own width, not the viewport's", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const F = '[data-testid="fold"] > .datalist-item';
  const perRow = async () => { const r = await rects(page, F); return r.filter((x) => x.y === r[0]!.y).length; };
  // 900px frame: the 4 columns fold to 3 (under 960px); the 3-wide item takes the row.
  expect(await perRow()).toBe(3);
  const list = (await page.locator('[data-testid="fold"]').boundingBox())!;
  expect((await page.getByTestId("fold-wide").boundingBox())!.width).toBeGreaterThan(list.width - 2);
  await page.getByTestId("fold-width").getByText("560px").click();
  await expect.poll(perRow).toBe(2);
  await page.getByTestId("fold-width").getByText("320px").click();
  await expect.poll(perRow).toBe(1);
});

test("right to left: labels on the right of their values", async ({ page }) => {
  await go(page, "?dir=rtl");
  const [dt, dd] = await page.locator(`${ORDER} .datalist-item`).first().evaluate((el) => [el.querySelector("dt")!, el.querySelector("dd")!].map((e) => e.getBoundingClientRect().left));
  expect(dt!).toBeGreaterThan(dd!);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
