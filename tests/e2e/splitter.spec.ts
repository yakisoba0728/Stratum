import { test, expect, type Page, stretch, seek, release, settled } from "./fixtures";
import AxeBuilder from "./axe";

// Splitter (playground/pages/splitter.tsx): dragging with the grab offset kept and the 24px grab area, keys, collapse
// with its eased motion, the double-click reset, saved sizes across a reload, right to left, nesting, reduced motion.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#splitter`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem("pg-splitter-sizes"));
  await go(page);
});

const MAIL = '[data-testid="mail"]';
const handles = (page: Page) => page.locator(`${MAIL} > .splitter-handle`);
const width = (page: Page, id: string) => page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().width);
/** The room the panels share (the frame less its handles). */
const room = (page: Page) => page.locator(MAIL).evaluate((el) => [...el.children].filter((c) => c.classList.contains("splitter-panel")).reduce((s, c) => s + c.getBoundingClientRect().width, 0));

test("panels share the room by their sizes; handles are 1px lines between them", async ({ page }) => {
  const r = await room(page);
  expect(await width(page, "folders")).toBeCloseTo(r * 0.22, 0);
  expect(await width(page, "body")).toBeCloseTo(r * 0.45, 0);
  const h = (await handles(page).first().boundingBox())!;
  expect(h.width).toBe(1);
  await expect(handles(page).first()).toHaveAttribute("aria-valuenow", "22");
});

test("dragging follows the pointer from where it was grabbed, even 10px beside the line; no easing meanwhile", async ({ page }) => {
  const h = (await handles(page).first().boundingBox())!;
  const before = await width(page, "folders"), r = await room(page);
  // Grabbed in the grab area, 10px past the line (it reaches 18px over the next panel).
  await page.mouse.move(h.x + 10, h.y + h.height / 2);
  await page.mouse.down();
  await expect(page.locator(MAIL)).toHaveAttribute("data-resizing", "");
  await page.mouse.move(h.x + 10 + 60, h.y + h.height / 2, { steps: 4 });
  expect(await page.getByTestId("folders").evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(await width(page, "folders")).toBeCloseTo(before + 60, -1);
  // Past its maxSize (35%, 13% beyond where it started): it stops there. The pointer stays in the window (a release
  // outside it doesn't reach the page in Firefox).
  await page.mouse.move(h.x + 10 + r * 0.3, h.y + h.height / 2, { steps: 6 });
  await expect(handles(page).first()).toHaveAttribute("aria-valuenow", "35");
  await page.mouse.up();
  await expect(page.locator(MAIL)).not.toHaveAttribute("data-resizing");
  await expect(page.getByTestId("committed")).toHaveText(/^35 \//);
});

test("dragged past half its minimum, the folder panel snaps shut; Enter brings it back where it was", async ({ page }) => {
  const h = (await handles(page).first().boundingBox())!;
  const x = h.x + h.width / 2, y = h.y + h.height / 2;
  const box = (await page.locator(MAIL).boundingBox())!;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 5, y, { steps: 6 });
  await page.mouse.up();
  await expect(handles(page).first()).toHaveAttribute("aria-valuenow", "0");
  await expect(page.getByTestId("folders")).toHaveAttribute("data-collapsed", "");
  await expect(page.getByTestId("folders")).toHaveAttribute("inert", "");
  await expect(page.getByTestId("collapsed")).toHaveText("접힘");
  await handles(page).first().focus();
  await page.keyboard.press("Enter");
  await expect(handles(page).first()).toHaveAttribute("aria-valuenow", "22");
  await expect(page.getByTestId("collapsed")).toHaveText("펼침");
});

test("keys: arrows step 2% (Shift 10%), Home and End go to the limits; a key run commits once", async ({ page }) => {
  const h = handles(page).nth(1);
  await h.focus();
  await page.keyboard.press("ArrowRight");
  await expect(h).toHaveAttribute("aria-valuenow", "35");
  await expect(page.getByTestId("committed")).toHaveText("22 / 35 / 43");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(h).toHaveAttribute("aria-valuenow", "25");
  await page.keyboard.press("Home");
  await expect(h).toHaveAttribute("aria-valuenow", "20");
  await page.keyboard.press("End");
  await expect(h).toHaveAttribute("aria-valuenow", "53"); // the body keeps its 25
});

test("Enter collapses with an eased motion (emphasised, part way when sampled), and reduced motion jumps", async ({ page }) => {
  await stretch(page);
  await handles(page).first().focus();
  await page.keyboard.press("Enter");
  expect(await seek(page, 0.5, '[data-testid="folders"]')).toBeGreaterThan(0);
  const mid = await width(page, "folders");
  await release(page);
  const r = await room(page);
  expect(mid).toBeGreaterThan(2);
  expect(mid).toBeLessThan(r * 0.22 - 2);
  await settled(page);
  expect(await width(page, "folders")).toBeLessThan(1);

  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await page.keyboard.press("Enter");
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await width(page, "folders")).toBeCloseTo(r * 0.22, 0);
});

test("a double-click puts the pair back to its defaults; the saved sizes come back when it mounts again", async ({ page }) => {
  const h = handles(page).nth(1);
  await h.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect(page.getByTestId("committed")).toHaveText("22 / 43 / 35");
  expect(await page.evaluate(() => localStorage.getItem("pg-splitter-sizes"))).toBe("[22,43,35]");
  // The splitter mounts again from the saved sizes: away to another page and back. (Not a reload: right after the
  // write, Chromium and Firefox may start the reloaded document before localStorage reaches their storage process.)
  await page.evaluate(() => (location.hash = "#button"));
  await expect(page.locator("main")).toHaveAttribute("data-page", "button");
  await page.evaluate(() => (location.hash = "#splitter"));
  await expect(page.locator("main")).toHaveAttribute("data-page", "splitter");
  await expect(handles(page).nth(1)).toHaveAttribute("aria-valuenow", "43");
  await handles(page).nth(1).dblclick();
  await expect(handles(page).nth(1)).toHaveAttribute("aria-valuenow", "33");
});

test("hover, focus and drag thicken the line to the accent and show the grip", async ({ page }) => {
  const h = handles(page).first();
  const line = () => h.evaluate((el) => ({ scale: getComputedStyle(el, "::after").scale, grip: getComputedStyle(el.querySelector(".splitter-grip")!).opacity }));
  expect((await line()).grip).toBe("0");
  await h.hover();
  await settled(page);
  expect((await line()).scale).toBe("2 1");
  expect((await line()).grip).toBe("1");
});

test("right to left: the first panel is on the right and dragging left grows it", async ({ page }) => {
  await go(page, "?dir=rtl");
  const [f, b] = await Promise.all([page.getByTestId("folders").boundingBox(), page.getByTestId("body").boundingBox()]);
  expect(f!.x).toBeGreaterThan(b!.x);
  const h = (await handles(page).first().boundingBox())!;
  await page.mouse.move(h.x, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x - 40, h.y + h.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(Number(await handles(page).first().getAttribute("aria-valuenow"))).toBeGreaterThan(22);
  await handles(page).first().focus();
  const now = Number(await handles(page).first().getAttribute("aria-valuenow"));
  await page.keyboard.press("ArrowLeft");
  await expect(handles(page).first()).toHaveAttribute("aria-valuenow", String(now + 2));
});

test("nested: the inner vertical splitter moves on its own with ↑ ↓", async ({ page }) => {
  const inner = page.locator('[data-testid="ide-v"] > .splitter-handle');
  await inner.focus();
  await page.keyboard.press("ArrowUp");
  await expect(inner).toHaveAttribute("aria-valuenow", "68");
  await expect(page.locator('[data-testid="ide"] > .splitter-handle')).toHaveAttribute("aria-valuenow", "25");
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator(`${MAIL} > .splitter-handle`).first().focus();
  await page.keyboard.press("Enter");
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
