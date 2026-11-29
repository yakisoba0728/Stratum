import { test, expect, type Locator, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Testimonial (playground/pages/testimonial.tsx): a figure named by who said it, the author row at the bottom of the card,
// and the balanced-column grid.

const go = async (page: Page, width = 1280) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/#testimonial");
  await page.evaluate(() => document.fonts.ready);
};
const box = async (loc: Locator) => (await loc.boundingBox())!;
const css = (loc: Locator, prop: string) => loc.evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), prop);

test("a figure with the quote in a blockquote and the author in the caption, beside the initials", async ({ page }) => {
  await go(page);
  const f = page.getByTestId("featured");
  expect(await f.evaluate((el) => el.tagName)).toBe("FIGURE");
  await expect(f.locator("blockquote > p")).toContainText("바꿀 이유가 없었습니다");
  await expect(f.locator("figcaption .testimonial-name")).toHaveText("윤서아");
  await expect(f.locator("figcaption .testimonial-role")).toHaveText("대표, 스튜디오 서아");
  // The avatar sits beside the name, vertically centred on the name and role, and is not read.
  const avatar = f.locator(".avatar");
  await expect(avatar).toHaveAttribute("aria-hidden", "true");
  const [a, meta] = [await box(avatar), await box(f.locator(".testimonial-meta"))];
  expect(Math.abs(a.y + a.height / 2 - (meta.y + meta.height / 2))).toBeLessThan(1);
  expect(meta.x).toBeGreaterThan(a.x + a.width);
  // Large: the quote in the lead size (20px at this width); plain: no frame.
  expect(await css(f.locator("blockquote"), "font-size")).toBe("20px");
  expect(await css(f, "border-top-width")).toBe("0px");
});

test("the grid packs cards into 3 balanced columns when wide, 2 in the middle, 1 on a phone", async ({ page }) => {
  const columns = async () => new Set(await page.getByTestId("grid").locator(".testimonial").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)))).size;
  await go(page);
  expect(await columns()).toBe(3);
  await go(page, 1000);
  expect(await columns()).toBe(2);
  await go(page, 420);
  expect(await columns()).toBe(1);
  // A card is never split across columns.
  for (const c of await page.getByTestId("grid").locator(".testimonial").all()) expect(await css(c, "break-inside")).toBe("avoid");
});

test("a card is framed and its author row sits at the bottom", async ({ page }) => {
  await go(page);
  const card = page.getByTestId("grid").locator(".testimonial").first();
  expect(await css(card, "border-top-style")).toBe("solid");
  const [c, author] = [await box(card), await box(card.locator(".testimonial-author"))];
  expect(c.y + c.height - (author.y + author.height)).toBeCloseTo(24 + 1, 0);
});

test("no axe violations @chromium", async ({ page }) => {
  await go(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});
