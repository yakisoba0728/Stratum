import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// Marquee (playground/pages/marquee.tsx): an endless band. Copies are hidden and inert; it runs at the given px/s and
// starts over on a copy's edge (no seam); it pauses for the pointer, focus and the button (WCAG 2.2.2); right to left
// runs the other way; under reduced motion it stands still, without copies, and scrolls.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#marquee`);
  await page.evaluate(() => document.fonts.ready);
};

const L = '[data-testid="logos"]';
const track = (root: string) => `${root} .marquee-track`;
/** The track's offset along the band (px) and the animation's state. */
const offset = (page: Page, root: string) => page.locator(track(root)).evaluate((el) => {
  const [x = "0", y = "0"] = getComputedStyle(el).translate.split(" ");
  return { x: parseFloat(x) || 0, y: parseFloat(y) || 0 };
});
const playState = (page: Page, root: string) => page.locator(track(root)).evaluate((el) => el.getAnimations()[0]?.playState ?? "none");

test("copies fill the band and are hidden and inert; the content is read once", async ({ page }) => {
  await go(page);
  const clones = page.locator(`${L} .marquee-clone`);
  expect(await clones.count()).toBeGreaterThanOrEqual(1);
  for (const c of await clones.all()) {
    await expect(c).toHaveAttribute("aria-hidden", "true");
    await expect(c).toHaveAttribute("inert", "");
  }
  // The band is full: the track reaches past the viewport's end.
  const [t, v] = await Promise.all([page.locator(track(L)).boundingBox(), page.locator(`${L} .marquee-viewport`).boundingBox()]);
  expect(t!.width).toBeGreaterThan(v!.width);
  // Tab goes through each link once (copies are inert).
  const links = page.locator('[data-testid="news"] a');
  expect(await links.count()).toBeGreaterThan(4);
  const focusable = await page.locator('[data-testid="news"]').evaluate((el) => [...el.querySelectorAll("a")].filter((a) => !a.closest("[inert]")).length);
  expect(focusable).toBe(4);
});

test("it runs at the given speed and a lap is one copy (with its gap): the seam lines up", async ({ page }) => {
  await go(page);
  const lap = await page.locator(track(L)).evaluate((el) => {
    const a = el.getAnimations()[0]!;
    const copy = el.querySelector(".marquee-content")!.getBoundingClientRect().width;
    const gap = parseFloat(getComputedStyle(el).columnGap);
    a.pause();
    a.currentTime = Number(a.effect!.getComputedTiming().duration) * 0.999;
    return { duration: Number(a.effect!.getComputedTiming().duration), copy, gap, x: parseFloat(getComputedStyle(el).translate) };
  });
  expect(lap.duration / 1000).toBeCloseTo((lap.copy + lap.gap) / 40, 1); // 40 px/s
  expect(Math.abs(lap.x)).toBeCloseTo(lap.copy + lap.gap, -1);
  expect(lap.x).toBeLessThan(0); // leftwards
});

test("pauses for the pointer, for focus inside, and with the button", async ({ page }) => {
  await go(page);
  expect(await playState(page, L)).toBe("running");
  await page.locator(`${L} .marquee-viewport`).hover();
  await expect.poll(() => playState(page, L)).toBe("paused");
  await page.mouse.move(0, 0);
  await expect.poll(() => playState(page, L)).toBe("running");
  await page.locator('[data-testid="news"] a').first().focus();
  await expect.poll(() => playState(page, '[data-testid="news"]')).toBe("paused");
  await page.locator("h1").click();
  const toggle = page.locator(`${L} .marquee-toggle`);
  await expect(toggle).toHaveAttribute("aria-label", "움직임 멈춤");
  await toggle.click();
  await page.mouse.move(0, 0);
  await page.locator("h1").click();
  await expect(toggle).toHaveAttribute("aria-label", "움직임 재생");
  await expect.poll(() => playState(page, L)).toBe("paused");
  const a = await offset(page, L);
  await page.waitForTimeout(300); // nothing moves while stopped
  expect(await offset(page, L)).toEqual(a);
  // Started again from the button, it runs once the pointer and focus have gone (the button's icon, swapped under the
  // pointer by the press, takes no pointer: WebKit would otherwise keep the band :hover).
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-label", "움직임 멈춤");
  await page.getByTestId("pg-theme").focus();
  await page.mouse.move(0, 0);
  await expect.poll(() => playState(page, L)).toBe("running");
});

test("reverse runs the other way; right to left mirrors a horizontal band", async ({ page }) => {
  await go(page);
  const dir = (root: string) => page.locator(track(root)).evaluate((el) => {
    const a = el.getAnimations()[0]!;
    a.pause();
    const d = Number(a.effect!.getComputedTiming().duration);
    a.currentTime = d * 0.25;
    const x1 = parseFloat(getComputedStyle(el).translate) || 0;
    a.currentTime = d * 0.5;
    const x2 = parseFloat(getComputedStyle(el).translate) || 0;
    return Math.sign(x2 - x1);
  });
  expect(await dir(L)).toBe(-1);
  expect(await dir('[data-testid="news"]')).toBe(1);
  await go(page, "?dir=rtl");
  expect(await dir(L)).toBe(1);
});

test("vertical: runs upward inside --marquee-height", async ({ page }) => {
  await go(page);
  const V = '[data-testid="vertical"]';
  expect(Math.round((await page.locator(`${V} .marquee-viewport`).boundingBox())!.height)).toBe(120);
  const y = await page.locator(track(V)).evaluate((el) => {
    const a = el.getAnimations()[0]!;
    a.pause();
    a.currentTime = Number(a.effect!.getComputedTiming().duration) * 0.5;
    return getComputedStyle(el).translate;
  });
  expect(y.startsWith("0px ")).toBe(true);
  expect(parseFloat(y.split(" ")[1]!)).toBeLessThan(0);
});

test("reduced motion: still, no copies, no button, and the band scrolls (and takes focus)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await go(page);
  expect(await playState(page, L)).toBe("none");
  await expect(page.locator(`${L} .marquee-clone`).first()).toBeHidden();
  await expect(page.locator(`${L} .marquee-toggle`)).toBeHidden();
  const vp = page.locator(`${L} .marquee-viewport`);
  await expect(vp).toHaveAttribute("tabindex", "0");
  await page.setViewportSize({ width: 390, height: 800 });
  const can = await vp.evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX === "auto");
  expect(can).toBe(true);
  await vp.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => vp.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});

test("no axe violations @chromium", async ({ page }) => {
  await go(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
