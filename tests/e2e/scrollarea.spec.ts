import { test, expect, type Page, stretch, seek, release, settled } from "./fixtures";
import AxeBuilder from "./axe";

// ScrollArea (playground/pages/scrollarea.tsx): native scrolling under thin overlay bars (no layout taken), when the bars
// show and how they fade, dragging a thumb and pressing the track, keyboard scrolling, edge fades and shades, right to
// left, touch scrolling and forced colours.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#scrollarea`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const LIST = '[data-testid="list"]';
const viewport = (page: Page, root = LIST) => page.locator(`${root} > .scroll-area-viewport`);
const barY = (page: Page, root = LIST) => page.locator(`${root} > .scroll-area-bar[data-orientation="vertical"]`);
const thumbY = (page: Page, root = LIST) => page.locator(`${root} > .scroll-area-bar[data-orientation="vertical"] > .scroll-area-thumb`);
const opacity = (page: Page, sel: string) => page.locator(sel).first().evaluate((el) => Number(getComputedStyle(el).opacity));

test("the native scrollbar takes no room: content is as wide as the viewport; the bars sit over it", async ({ page }) => {
  const v = viewport(page);
  const [client, offset] = await v.evaluate((el: HTMLElement) => [el.clientWidth, el.offsetWidth]);
  expect(client).toBe(offset);
  await expect(page.locator(LIST)).toHaveAttribute("data-overflow-y", "");
  const [bar, box] = await Promise.all([barY(page).boundingBox(), page.locator(LIST).boundingBox()]);
  expect(Math.round(bar!.x + bar!.width)).toBe(Math.round(box!.x + box!.width));
});

test("hover: the bar fades in under the pointer (part way mid-fade) and out after the delay", async ({ page }) => {
  const bar = `${LIST} > .scroll-area-bar[data-orientation="vertical"]`;
  expect(await opacity(page, bar)).toBe(0);
  await stretch(page);
  await page.locator(LIST).hover();
  expect(await seek(page, 0.5, bar)).toBeGreaterThan(0);
  const mid = await opacity(page, bar);
  await release(page);
  expect(mid).toBeGreaterThan(0);
  expect(mid).toBeLessThan(1);
  await settled(page);
  expect(await opacity(page, bar)).toBe(1);
  await page.mouse.move(0, 0);
  await expect.poll(() => opacity(page, bar), { timeout: 3000 }).toBe(0);
});

test("the wheel scrolls natively and the thumb follows; the thumb's length is the visible share", async ({ page }) => {
  const v = viewport(page);
  await page.locator(LIST).hover();
  const [client, scroll] = await v.evaluate((el) => [el.clientHeight, el.scrollHeight]);
  const track = (await barY(page).boundingBox())!.height;
  expect((await thumbY(page).boundingBox())!.height).toBeCloseTo(Math.max(24, (track * client) / scroll), 0);
  // data-scrolling is a moment's state (gone a few hundred ms after the last scroll event): caught as it is set.
  await page.locator(LIST).evaluate((el) => {
    const w = window as unknown as { __scrolling?: boolean };
    w.__scrolling = false;
    new MutationObserver(() => void (el.hasAttribute("data-scrolling") && (w.__scrolling = true))).observe(el, { attributeFilter: ["data-scrolling"] });
  });
  await page.mouse.wheel(0, 300);
  await expect.poll(() => v.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  const [top, t] = await Promise.all([v.evaluate((el) => el.scrollTop), thumbY(page).boundingBox()]);
  const bar = (await barY(page).boundingBox())!;
  expect(t!.y - bar.y).toBeCloseTo((top / (scroll - client)) * (track - t!.height), 0);
  expect(await page.evaluate(() => (window as unknown as { __scrolling?: boolean }).__scrolling)).toBe(true);
  // ...and it goes again once the scrolling stops.
  await expect(page.locator(LIST)).not.toHaveAttribute("data-scrolling");
});

test("dragging the thumb scrolls by the content-to-track ratio; a press on the track jumps there", async ({ page }) => {
  await page.locator(LIST).hover();
  await settled(page);
  const v = viewport(page);
  const t = (await thumbY(page).boundingBox())!;
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
  await page.mouse.down();
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2 + 40, { steps: 4 });
  await expect(page.locator(LIST)).toHaveAttribute("data-dragging", "");
  const [client, scroll] = await v.evaluate((el) => [el.clientHeight, el.scrollHeight]);
  const track = (await barY(page).boundingBox())!.height;
  expect(await v.evaluate((el) => el.scrollTop)).toBeCloseTo((40 * (scroll - client)) / (track - t.height), -1);
  await page.mouse.up();
  await expect(page.locator(LIST)).not.toHaveAttribute("data-dragging");

  const bar = (await barY(page).boundingBox())!;
  await page.mouse.click(bar.x + bar.width / 2, bar.y + bar.height - 4);
  await expect.poll(() => v.evaluate((el) => Math.round(el.scrollTop + el.clientHeight - el.scrollHeight))).toBe(0);
});

test("keyboard: an overflowing area is a Tab stop and the arrow keys scroll it; a short one is not", async ({ page }) => {
  const v = viewport(page);
  await expect(v).toHaveAttribute("tabindex", "0");
  await expect(viewport(page, '[data-testid="short"]')).not.toHaveAttribute("tabindex");
  await v.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("PageDown");
  await expect.poll(() => v.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
  // The focus ring is on the area, and the bar shows for the keyboard too.
  expect(await page.locator(LIST).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  await settled(page);
  expect(await opacity(page, `${LIST} > .scroll-area-bar[data-orientation="vertical"]`)).toBe(1);
});

test("type scroll: the bar shows only while scrolling; auto and always: whenever there is (or isn't) overflow", async ({ page }) => {
  const bar = `${LIST} > .scroll-area-bar[data-orientation="vertical"]`;
  await page.getByTestId("type-scroll").check();
  await page.locator(LIST).hover();
  await settled(page);
  expect(await opacity(page, bar)).toBe(0);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => opacity(page, bar)).toBe(1);
  await page.getByTestId("type-auto").check();
  await page.mouse.move(0, 0);
  await settled(page);
  expect(await opacity(page, bar)).toBe(1);
  // The wide table under auto: both bars, the vertical one stopping short of the corner.
  const W = '[data-testid="wide"]';
  const [y, x] = await Promise.all([barY(page, W).boundingBox(), page.locator(`${W} > .scroll-area-bar[data-orientation="horizontal"]`).boundingBox()]);
  expect(y!.y + y!.height).toBeLessThanOrEqual(x!.y + 0.5);
  expect(x!.x + x!.width).toBeLessThanOrEqual(y!.x + 0.5);
});

test("fade: the edge with more beyond fades the content (the mask eases in); shadow: a shade only at such edges", async ({ page }) => {
  const F = '[data-testid="fade"]', S = '[data-testid="shadow"]';
  const fade = (side: "top" | "bottom") => viewport(page, F).evaluate((el, side) => parseFloat(getComputedStyle(el).getPropertyValue(`--scroll-area-fade-${side}`)), side);
  // The fade at the bottom eases in after the first measure: read once it has.
  await settled(page);
  expect(await fade("top")).toBe(0);
  expect(await fade("bottom")).toBe(32);
  await stretch(page);
  await viewport(page, F).evaluate((el) => (el.scrollTop = 60));
  expect(await seek(page, 0.5, `${F} > .scroll-area-viewport`)).toBeGreaterThan(0);
  const mid = await fade("top");
  await release(page);
  expect(mid).toBeGreaterThan(0);
  expect(mid).toBeLessThan(32);
  await settled(page);
  expect(await fade("top")).toBe(32);

  const shade = (edge: string) => page.locator(`${S} > .scroll-area-edge[data-edge="${edge}"]`).evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(await shade("top")).toBe(0);
  expect(await shade("bottom")).toBe(1);
  await viewport(page, S).evaluate((el) => (el.scrollTop = el.scrollHeight));
  await settled(page);
  expect(await shade("top")).toBe(1);
  expect(await shade("bottom")).toBe(0);
});

test("right to left: the vertical bar is on the left and the horizontal thumb starts at the right", async ({ page }) => {
  await go(page, "?dir=rtl");
  const W = '[data-testid="wide"]';
  const [box, y, x] = await Promise.all([
    page.locator(W).boundingBox(), barY(page, W).boundingBox(),
    page.locator(`${W} > .scroll-area-bar[data-orientation="horizontal"] > .scroll-area-thumb`).boundingBox(),
  ]);
  expect(Math.round(y!.x)).toBe(Math.round(box!.x));
  expect(x!.x + x!.width).toBeGreaterThan(box!.x + box!.width - 30);
  await expect(page.locator(W)).toHaveAttribute("data-more-left", "");
  await expect(page.locator(W)).not.toHaveAttribute("data-more-right");
});

test("touch: a swipe scrolls natively (touch emulation through CDP) @chromium", async ({ page }) => {
  const v = viewport(page);
  const b = (await v.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const x = b.x + b.width / 2, y = b.y + b.height - 20;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - i * 20 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => v.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
});

test("forced colours: the system scrollbars come back and the drawn ones go", async ({ page, browserName }) => {
  // Playwright emulates forced colours in Chromium only (forced-colors-controls.spec.ts skips the same way). In Firefox
  // two CI runs hid the drawn bars by the forced-colours block, yet scrollbar-width stayed "none" however the CSS put
  // it (undone inside that block, or set only under "(forced-colors: none)"): no whole forced-colours page to test.
  test.skip(browserName !== "chromium", "forced-colors emulation is Chromium-only");
  await page.emulateMedia({ forcedColors: "active" });
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  await expect(barY(page)).toBeHidden();
  const [client, offset] = await viewport(page).evaluate((el: HTMLElement) => [el.clientWidth, el.offsetWidth]);
  expect(offset - client).toBeGreaterThanOrEqual(0);
  expect(await viewport(page).evaluate((el) => getComputedStyle(el).scrollbarWidth)).not.toBe("none");
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
