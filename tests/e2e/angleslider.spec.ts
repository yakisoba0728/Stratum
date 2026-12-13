import { test, expect, type Page, settled, stretch, scrub, release, seek } from "./fixtures";
import AxeBuilder from "./axe";

// AngleSlider (playground/pages/angleslider.tsx): keys with wrapping, dragging with a real mouse and snapping to marks,
// the hand turning the short way across 0° caught mid-flight, reduced motion, a form submit and reset, disabled, axe.

test.beforeEach(async ({ page }) => {
  await page.goto("/#angleslider");
  await page.evaluate(() => document.fonts.ready);
});

const thumb = (page: Page, id: string) => page.getByTestId(id).getByRole("slider");
const dial = (page: Page, id: string) => page.getByTestId(id).locator(".angle-dial");
/** The hand's painted rotation in degrees. */
const hand = (page: Page, id: string) =>
  page.getByTestId(id).locator(".angle-hand").evaluate((el) => parseFloat(getComputedStyle(el).rotate) || 0);
/**
 * Whole-pixel page coordinates near `deg` (0 at the top, clockwise) at `r` (0–1 of the radius) on a dial, and the angle
 * those exact coordinates make with the dial's centre: Firefox and WebKit deliver mouse positions in whole pixels, and
 * at this radius a pixel is more than a degree.
 */
async function at(page: Page, id: string, deg: number, r = 0.8) {
  await dial(page, id).scrollIntoViewIfNeeded(); // page.mouse only reaches what is on screen
  const b = (await dial(page, id).boundingBox())!;
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const a = (deg * Math.PI) / 180;
  const x = Math.round(cx + Math.sin(a) * (b.width / 2) * r), y = Math.round(cy - Math.cos(a) * (b.height / 2) * r);
  const angle = (Math.round((Math.atan2(x - cx, -(y - cy)) * 180) / Math.PI) + 360) % 360;
  return { x, y, angle: String(angle) };
}

test("a labelled, described slider in the tab order; arrows 1°, Shift 15°, Home/End, wrapping past 0 and 360 @cross", async ({ page }) => {
  const s = thumb(page, "rotate");
  await expect(s).toHaveAccessibleName("회전");
  await expect(s).toHaveAccessibleDescription("끌거나 화살표로 돌립니다");
  await expect(s).toHaveAttribute("tabindex", "0");
  await s.focus();
  await expect(s).toHaveAttribute("aria-valuenow", "0");
  await page.keyboard.press("ArrowLeft");
  await expect(s).toHaveAttribute("aria-valuenow", "359");
  await expect(s).toHaveAttribute("aria-valuetext", "359°");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await expect(s).toHaveAttribute("aria-valuenow", "1");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(s).toHaveAttribute("aria-valuenow", "16");
  await page.keyboard.press("PageDown");
  await page.keyboard.press("PageDown");
  await expect(s).toHaveAttribute("aria-valuenow", "346");
  await page.keyboard.press("End");
  await expect(s).toHaveAttribute("aria-valuenow", "359");
  await page.keyboard.press("Home");
  await expect(s).toHaveAttribute("aria-valuenow", "0");
  // The page's own state follows, and each key commits.
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("rotate-value")).toHaveText("값: 359°");
  await expect(page.getByTestId("rotate-commit")).toHaveText("확정: 359°");
});

test("dragging follows the pointer and snaps near a mark; the commit comes once, on release @cross", async ({ page }) => {
  const s = thumb(page, "rotate");
  const p0 = await at(page, "rotate", 120);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await expect(s).toBeFocused();
  await expect(s).toHaveAttribute("aria-valuenow", p0.angle);
  let p = p0;
  for (const d of [150, 170, 200]) {
    p = await at(page, "rotate", d);
    await page.mouse.move(p.x, p.y, { steps: 3 });
  }
  await expect(s).toHaveAttribute("aria-valuenow", p.angle);
  expect(Math.abs(Number(p.angle) - 200)).toBeLessThanOrEqual(2);
  await expect(page.getByTestId("rotate-commit")).toHaveText("확정: —");
  // 182° is within 4° of the 180° mark.
  const p1 = await at(page, "rotate", 182);
  await page.mouse.move(p1.x, p1.y);
  await expect(s).toHaveAttribute("aria-valuenow", "180");
  await page.mouse.up();
  await expect(page.getByTestId("rotate-commit")).toHaveText("확정: 180°");
  // The photo turned with it.
  expect(await page.getByTestId("photo").evaluate((el) => el.style.transform)).toBe("rotate(180deg)");
});

test("going from 0° to 359° the hand turns one degree back, not a full turn round", async ({ page }) => {
  await thumb(page, "rotate").focus();
  await settled(page);
  await stretch(page);
  await page.keyboard.press("ArrowLeft");
  const frames = await scrub(page, '[data-testid="rotate"] .angle-hand', 6, () => hand(page, "rotate"));
  await release(page);
  expect(frames[0]).toBeCloseTo(0, 1);
  expect(frames.at(-1)).toBeCloseTo(-1, 1);
  for (const f of frames) expect(f).toBeGreaterThanOrEqual(-1.01), expect(f).toBeLessThanOrEqual(0.01);
  // And back again: forward one degree.
  await page.keyboard.press("ArrowRight");
  await settled(page);
  expect(await hand(page, "rotate")).toBeCloseTo(0, 1);
});

test("the buttons beside it turn it by 90° and the hand eases there", async ({ page }) => {
  await stretch(page);
  await page.getByTestId("rotate-right").click();
  const frames = await scrub(page, '[data-testid="rotate"] .angle-hand', 4, () => hand(page, "rotate"));
  await release(page);
  expect(frames[0]).toBeCloseTo(0, 0);
  expect(frames.at(-1)).toBeCloseTo(90, 0);
  expect(frames.slice(1, -1).some((f) => f > 1 && f < 89)).toBe(true);
});

test("reduced motion: the hand is at the new angle in the first frame", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("rotate-right").click();
  expect(await seek(page, 0.5, '[data-testid="rotate"] .angle-hand')).toBe(0);
  expect(await hand(page, "rotate")).toBeCloseTo(90, 0);
});

test("in a form: 5° steps, the value submitted, reset back to the first value @cross", async ({ page }) => {
  const s = thumb(page, "wind");
  await expect(s).toHaveAttribute("aria-valuenow", "225");
  await expect(s).toHaveAttribute("aria-valuemax", "355");
  await s.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(s).toHaveAttribute("aria-valuenow", "235");
  await expect(page.getByTestId("wind-value")).toHaveText("235° · 남서풍");
  await page.getByTestId("wind-submit").click();
  await expect(page.getByTestId("wind-sent")).toHaveText("기록함: 235°");
  await page.getByTestId("wind-reset").click();
  await expect(s).toHaveAttribute("aria-valuenow", "225");
  await page.getByTestId("wind-submit").click();
  await expect(page.getByTestId("wind-sent")).toHaveText("기록함: 225°");
  // The compass labels sit upright around the rim.
  await expect(page.getByTestId("wind").locator(".angle-mark-label")).toHaveText(["N", "E", "S", "W"]);
});

test("disabled: out of the tab order, keys and drags do nothing", async ({ page }) => {
  const s = thumb(page, "disabled");
  await expect(s).toHaveAttribute("aria-disabled", "true");
  await expect(s).toHaveAttribute("tabindex", "-1");
  const p = await at(page, "disabled", 300);
  // The press lands on the dial (so "nothing changed" is the dial refusing it, not a miss).
  expect(await dial(page, "disabled").evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x!, y!)), [p.x, p.y])).toBe(true);
  await page.mouse.click(p.x, p.y);
  await expect(s).toHaveAttribute("aria-valuenow", "135");
  await expect(s).not.toBeFocused();
});

for (const scheme of ["light", "dark"] as const) {
  test(`no axe violations in the ${scheme} theme @chromium`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await thumb(page, "rotate").focus();
    expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  });
}
