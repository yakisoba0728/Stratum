import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "./axe";

// Sparkline (playground/pages/sparkline.tsx): inside Stat.Chart it takes the stat's colour and width; with a label it
// is an image that reads out its values, without one it's hidden; fixed sizes stay fixed.

test.beforeEach(async ({ page }) => {
  await page.goto("/#sparkline");
  await page.evaluate(() => document.fonts.ready);
});

const rect = (page: Page, id: string) => page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);

test("inside a Stat it fills the chart slot and follows the stat's colour @cross", async ({ page }) => {
  const [stat, spark] = await Promise.all([rect(page, "stat-visitors"), rect(page, "spark-visitors")]);
  expect(spark.width).toBeGreaterThan(stat.width - 40);
  expect(spark.width).toBeLessThanOrEqual(stat.width);
  // currentColor: the line is the Stat.Chart's colour.
  const [line, slot] = await page.getByTestId("spark-visitors").evaluate((svg) => [
    getComputedStyle(svg.querySelector(".sparkline-line")!).stroke,
    getComputedStyle(svg.closest(".stat-chart")!).color,
  ]);
  expect(line).toBe(slot);
  // Narrower page: the stats reflow (four across → one column, so each Stat may get wider) and the line follows its
  // Stat's new width, whichever way that went.
  await page.setViewportSize({ width: 390, height: 900 });
  await settled(page);
  const [stat2, narrow] = await Promise.all([rect(page, "stat-visitors"), rect(page, "spark-visitors")]);
  expect(stat2.width).not.toBeCloseTo(stat.width, 0);
  expect(narrow.width).toBeGreaterThan(stat2.width - 40);
  expect(narrow.width).toBeLessThanOrEqual(stat2.width);
  expect(narrow.right).toBeLessThanOrEqual(390);
});

test("a label makes it an image that reads its values; without one it is hidden @cross", async ({ page }) => {
  const img = page.getByRole("img", { name: /주간 방문자/ });
  await expect(img).toBeVisible();
  await expect(img).toHaveAccessibleName(/최저 820.*최고 1,610.*마지막 1,610/);
  await expect(page.getByTestId("spark-errors")).toHaveAttribute("aria-hidden", "true");
  await page.getByTestId("spark-next").click();
  await expect(img).toHaveAccessibleName(/마지막 1,707/);
});

test("bars, a gap for missing values, and the min and max dots @cross", async ({ page }) => {
  await expect(page.getByTestId("spark-errors").locator(".sparkline-bar")).toHaveCount(12);
  // One null splits the shipping line in two.
  const d = await page.getByTestId("spark-shipping").locator(".sparkline-line").getAttribute("d");
  expect(d!.match(/M/g)).toHaveLength(2);
  await expect(page.getByTestId("spark-shipping").locator(".sparkline-extreme")).toHaveCount(2);
  await expect(page.getByTestId("spark-shipping").locator(".sparkline-dot")).toHaveCount(1); // the last point
});

test("a fixed size stays fixed in a list @cross", async ({ page }) => {
  const sizes = await page.locator("li svg.sparkline").evaluateAll((els) => els.map((el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]));
  expect(sizes.length).toBeGreaterThan(0);
  for (const [w, h] of sizes) {
    expect(w).toBeCloseTo(96, 0);
    expect(h).toBeCloseTo(24, 0);
  }
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
