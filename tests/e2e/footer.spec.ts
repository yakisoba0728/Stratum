import { test, expect, type Locator, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Footer (playground/pages/footer.tsx): link columns as named navigation landmarks that wrap by width, and the bottom row.

const go = async (page: Page, width = 1280) => {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/#footer");
  await page.evaluate(() => document.fonts.ready);
};
const box = async (loc: Locator) => (await loc.boundingBox())!;
const css = (loc: Locator, prop: string) => loc.evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), prop);

test("each column is a navigation landmark named by its heading, holding a list of links", async ({ page }) => {
  await go(page);
  const names = await page.getByTestId("footer").locator("nav").evaluateAll((navs) => navs.map((n) => {
    const by = n.getAttribute("aria-labelledby");
    return by ? document.getElementById(by)?.textContent : n.getAttribute("aria-label");
  }));
  expect(names).toEqual(["제품", "자료", "회사", "지원", "약관"]);
  const col = page.getByTestId("col-제품");
  await expect(col.locator("h2.footer-column-title")).toHaveText("제품");
  await expect(col.locator("ul > li > a.footer-link")).toHaveCount(4);
  expect(await page.getByTestId("footer").evaluate((el) => el.tagName)).toBe("FOOTER");
});

test("wide: the brand and the columns share one row, the brand about twice as wide; the bottom row splits copyright and legal links", async ({ page }) => {
  await go(page);
  const brand = await box(page.getByTestId("footer-brand"));
  const cols = await Promise.all(["제품", "자료", "회사", "지원"].map((t) => box(page.getByTestId(`col-${t}`))));
  for (const c of cols) expect(Math.abs(c.y - brand.y)).toBeLessThan(1);
  expect(brand.width).toBeGreaterThan(cols[0]!.width * 1.5);
  const bottom = page.getByTestId("footer-bottom");
  const [copy, legal] = [await box(bottom.locator("p")), await box(bottom.locator("nav"))];
  expect(legal.x).toBeGreaterThan(copy.x + copy.width);
  expect(await css(bottom, "border-top-style")).toBe("solid");
});

test("phone: columns wrap two to a row under the brand", async ({ page }) => {
  await go(page, 390);
  const brand = await box(page.getByTestId("footer-brand"));
  const [a, b, c] = await Promise.all(["제품", "자료", "회사"].map((t) => box(page.getByTestId(`col-${t}`))));
  expect(a!.y).toBeGreaterThan(brand.y + brand.height - 1);
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(1);
  expect(b!.x).toBeGreaterThan(a!.x);
  expect(c!.y).toBeGreaterThan(a!.y);
  // No sideways scroll.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("links are in the hint colour and turn to the text colour, underlined, under the pointer", async ({ page }) => {
  await go(page);
  const link = page.getByTestId("col-자료").locator("a").first();
  const before = await css(link, "color");
  expect(await css(link, "text-decoration-line")).toBe("none");
  await link.hover();
  await expect.poll(() => css(link, "text-decoration-line")).toBe("underline");
  await expect.poll(() => css(link, "color")).not.toBe(before);
});

test("no axe violations @chromium", async ({ page }) => {
  await go(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});
