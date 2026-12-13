import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// Stat with a status (playground/pages/statstatus.tsx): a band in the tone along the start edge, a StatusDot before the
// label and the word read after it; the chart is 32px tall under the value or beside it, in the tone.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#statstatus`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const band = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((el) => {
    const s = getComputedStyle(el, "::before"), r = el.getBoundingClientRect();
    return { color: s.backgroundColor, width: parseFloat(s.width), height: parseFloat(s.height), tile: r.height };
  });

test("a band in the tone along the start edge, the full height of a grid tile; the dot before the label", async ({ page }) => {
  const ok = await band(page, "tile-ok"), slow = await band(page, "tile-slow"), down = await band(page, "tile-down");
  expect(new Set([ok.color, slow.color, down.color]).size).toBe(3);
  expect(ok.width).toBe(3);
  expect(ok.height).toBeCloseTo(ok.tile, 0);
  const label = page.getByTestId("tile-slow").locator("dt");
  await expect(label).toHaveText("평균 응답 시간, 성능 저하");
  const [dot, text] = await label.evaluate((el) => [el.querySelector(".statusdot")!.getBoundingClientRect(), el.getBoundingClientRect()].map((r) => ({ x: r.left, y: r.top + r.height / 2 })));
  expect(Math.abs(dot!.y - text!.y)).toBeLessThan(2);
  expect(dot!.x - text!.x).toBeLessThan(2);
  // dot={false}: the band only.
  await expect(page.getByTestId("tile-band").locator(".statusdot")).toHaveCount(0);
  // Labels line up across the row with or without a dot, so values do too.
  const values = await page.getByTestId("tiles").locator(".stat-value").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(values).size).toBe(1);
});

test("the chart: 32px under the value at full width, or beside the value; drawn in the tone", async ({ page }) => {
  const bottom = page.getByTestId("tile-ok").locator(".stat-chart");
  const svg = await bottom.locator("svg").boundingBox();
  const tile = await page.getByTestId("tile-ok").boundingBox();
  expect(svg!.height).toBeCloseTo(32, 0);
  expect(svg!.width).toBeCloseTo(tile!.width - 32, 0);
  const [chartColor, bandColor] = await Promise.all([bottom.evaluate((el) => getComputedStyle(el).color), band(page, "tile-ok").then((b) => b.color)]);
  expect(chartColor).toBe(bandColor);
  const end = page.getByTestId("chart-end");
  const [c, v] = await Promise.all([end.boundingBox(), page.getByTestId("tile-slow").locator(".stat-value").boundingBox()]);
  expect(c!.x).toBeGreaterThan(v!.x + 40);
  expect(Math.abs(c!.y + c!.height / 2 - (v!.y + v!.height / 2))).toBeLessThan(4);
  expect(c!.width).toBeCloseTo(96, 0);
});

test("a Stat on its own makes room for its band; right to left puts the band on the right", async ({ page }) => {
  const single = page.getByTestId("single");
  const pad = await single.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineStart));
  expect(pad).toBe(12);
  const edges = () => page.getByTestId("tile-ok").evaluate((el) => { const s = getComputedStyle(el, "::before"); return { left: parseFloat(s.left), right: parseFloat(s.right) }; });
  expect((await edges()).left).toBeCloseTo(0, 0);
  await go(page, "?dir=rtl");
  expect((await edges()).right).toBeCloseTo(0, 0);
});

test("forced colours: the band in the text colour", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  // CanvasText as this engine resolves it: only Chromium's emulation also forces the element's own colour to it.
  const [band, canvasText] = await page.getByTestId("tile-ok").evaluate((el) => {
    const probe = document.createElement("i");
    probe.style.color = "CanvasText";
    document.body.append(probe);
    const v = getComputedStyle(probe).color;
    probe.remove();
    return [getComputedStyle(el, "::before").backgroundColor, v];
  });
  expect(band).toBe(canvasText);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
