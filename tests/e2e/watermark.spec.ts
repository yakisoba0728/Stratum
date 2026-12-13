import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// Watermark (playground/pages/watermark.tsx): a faint repeated layer over the content that clicks go through, screen
// readers skip, follows the theme, prints, and with `protect` comes back when removed or edited.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#watermark`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const layer = (page: Page, id: string) => page.locator(`[data-testid="${id}"] > .watermark-layer`);

test("the layer covers the content, is hidden from assistive technology and lets clicks through", async ({ page }) => {
  const l = layer(page, "doc");
  await expect(l).toHaveAttribute("aria-hidden", "true");
  // It fills the frame inside its border (the padding box: an absolutely positioned inset: 0 layer), so the border and
  // its rounding stay clear.
  const [box, inner] = await l.evaluate((el) => {
    const p = el.parentElement!, r = p.getBoundingClientRect(), b = el.getBoundingClientRect();
    return [
      { x: b.left, y: b.top, width: b.width, height: b.height },
      { x: r.left + p.clientLeft, y: r.top + p.clientTop, width: p.clientWidth, height: p.clientHeight },
    ];
  });
  expect(inner!.x - (await page.getByTestId("doc").boundingBox())!.x).toBeGreaterThan(0); // the frame has a border
  for (const k of ["x", "y", "width", "height"] as const) expect(box![k]).toBeCloseTo(inner![k], 0);
  expect(await l.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  // The button under it takes a real click (the layer is on top).
  const button = page.getByTestId("under");
  const b = (await button.boundingBox())!;
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-testid]")?.getAttribute("data-testid"), { x: b.x + b.width / 2, y: b.y + b.height / 2 })).toBe("under");
  await button.click();
  await expect(page.getByTestId("clicks")).toHaveText("1번 눌림");
  const snapshot = await page.getByTestId("doc").ariaSnapshot();
  expect(snapshot).not.toContain("대외비");
});

test("the text is a mask over the text colour: it follows the theme", async ({ page }) => {
  const l = layer(page, "doc");
  const [mask, fill, text] = await l.evaluate((el) => [getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage, getComputedStyle(el).backgroundColor, getComputedStyle(el.parentElement!).color]);
  expect(mask).toContain("data:image/svg+xml");
  expect(fill).toBe(text);
  await page.getByTestId("pg-theme").selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const [dark, darkText] = await l.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el.parentElement!).color]);
  expect(dark).toBe(darkText);
  expect(dark).not.toBe(fill);
});

test("prints: the layer keeps its colour on paper", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  const l = layer(page, "doc");
  await expect(l).toBeVisible();
  expect(await l.evaluate((el) => getComputedStyle(el).printColorAdjust)).toBe("exact");
});

test("an image is turned in a canvas and repeated", async ({ page }) => {
  const l = layer(page, "logo");
  await expect(l).toHaveAttribute("data-kind", "image");
  const bg = await l.evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(bg).toContain("data:image/png");
  await expect(layer(page, "flat")).toHaveAttribute("data-kind", "text");
});

test("protect: removing the layer or hiding it in the page puts it back", async ({ page }) => {
  await page.evaluate(() => document.querySelector('[data-testid="doc"] > .watermark-layer')!.remove());
  await expect(layer(page, "doc")).toHaveCount(1);
  await page.evaluate(() => ((document.querySelector('[data-testid="doc"] > .watermark-layer') as HTMLElement).style.display = "none"));
  await expect(layer(page, "doc")).toBeVisible();
  // Without protect it stays gone.
  await page.evaluate(() => document.querySelector('[data-testid="flat"] > .watermark-layer')!.remove());
  await expect(layer(page, "flat")).toHaveCount(0);
});

test("forced colours: still visible, in GrayText", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const fill = await layer(page, "doc").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(fill).not.toBe("rgba(0, 0, 0, 0)");
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
