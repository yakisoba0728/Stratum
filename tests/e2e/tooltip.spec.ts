import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#tooltip");
  await page.evaluate(() => document.fonts.ready);
});

// WebKit follows the macOS default: Tab skips buttons, Option+Tab reaches them.
let TAB = "Tab";
test.beforeEach(({ browserName }) => void (TAB = browserName === "webkit" ? "Alt+Tab" : "Tab"));
const tip = (page: Page) => page.locator("#st-tooltip");
const shown = (page: Page) => page.evaluate(() => !!document.getElementById("st-tooltip")?.matches(":popover-open"));
const centre = async (page: Page, testId: string) => {
  const b = (await page.getByTestId(testId).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, box: b };
};
/** Starts keyboard travel from the nav's last control. Focusing it scrolls the nav, and the browser fires that `scroll`
 *  at the next frame; the bubble hides on any scroll, so a Tab that lands first would see its bubble put away. */
async function focusNav(page: Page) {
  await page.locator("nav select").focus();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}
async function hover(page: Page, testId: string) {
  const c = await centre(page, testId);
  await page.mouse.move(c.x, c.y);
  return c;
}
/** Samples the bubble's position every frame for `ms` while `act` runs. */
async function track(page: Page, ms: number, act: () => Promise<unknown>) {
  const done = page.evaluate(
    (dur) =>
      new Promise<{ x: number; o: number; text: string }[]>((resolve) => {
        const out: { x: number; o: number; text: string }[] = [];
        const start = performance.now();
        const tick = () => {
          const el = document.getElementById("st-tooltip");
          if (el) out.push({ x: el.getBoundingClientRect().left, o: Number(getComputedStyle(el).opacity), text: el.textContent ?? "" });
          if (performance.now() - start < dur) requestAnimationFrame(tick);
          else resolve(out);
        };
        tick();
      }),
    ms,
  );
  await act();
  return done;
}

test("hover waits ~500ms, then shows above the anchor with its shortcut and the arrow at the anchor's centre", async ({ page }) => {
  await page.mouse.move(5, 400);
  const c = await hover(page, "bold");
  await page.waitForTimeout(250);
  expect(await shown(page)).toBe(false);
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  await expect(tip(page)).toContainText("굵게");
  await expect(tip(page).locator("kbd")).toHaveText("⌘B");
  await page.waitForTimeout(300);
  const t = (await tip(page).boundingBox())!;
  expect(await tip(page).getAttribute("data-side")).toBe("top");
  expect(t.y + t.height).toBeLessThan(c.box.y);
  const arrow = (await tip(page).locator(".tooltip-arrow").boundingBox())!;
  expect(Math.abs(arrow.x + arrow.width / 2 - c.x)).toBeLessThan(2);
  // The native title is gone, so the browser's own tooltip doesn't double it.
  await expect(page.getByTestId("bold")).not.toHaveAttribute("title");
});

test("a short grace keeps it up across a gap, then it hides", async ({ page }) => {
  await hover(page, "bold");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  // Time from the pointer leaving the anchor to the bubble closing, measured in the page.
  const gap = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let left = 0;
        document.querySelector("[data-testid=bold]")!.addEventListener("pointerleave", () => (left = performance.now()), { once: true });
        document.getElementById("st-tooltip")!.addEventListener("toggle", () => resolve(performance.now() - left), { once: true });
      }),
  );
  await page.mouse.move(5, 400);
  expect(await gap).toBeGreaterThanOrEqual(80);
  expect(await shown(page)).toBe(false);
});

test("warm-up: the neighbour shows at once and the bubble glides there @chromium", async ({ page }) => {
  await hover(page, "bold");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  await page.waitForTimeout(300);
  const to = await centre(page, "link");
  const frames = await track(page, 400, () => page.mouse.move(to.x, to.y));
  const first = frames[0].x, last = frames.at(-1)!.x;
  expect(last).toBeGreaterThan(first + 40);
  // Mid-flight frames between the two anchors, never hidden on the way.
  expect(frames.some((f) => f.x > first + 4 && f.x < last - 4)).toBe(true);
  expect(frames.every((f) => f.o > 0.5)).toBe(true);
  expect(frames.at(-1)!.text).toContain("링크 넣기");
});

test("keyboard focus shows it at once; Escape hides it @cross", async ({ page }) => {
  await focusNav(page);
  await page.keyboard.press(TAB);
  await expect(page.getByTestId("bold")).toBeFocused();
  await expect.poll(() => shown(page), { timeout: 300 }).toBe(true);
  await expect(tip(page)).toContainText("굵게");
  await page.keyboard.press("Escape");
  await expect.poll(() => shown(page)).toBe(false);
  await page.keyboard.press(TAB);
  await expect.poll(() => shown(page), { timeout: 300 }).toBe(true);
  await expect(tip(page)).toContainText("기울임");
});

test("pressing the anchor puts the tooltip away", async ({ page }) => {
  await hover(page, "image");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  await page.mouse.down();
  await expect.poll(() => shown(page)).toBe(false);
  await page.mouse.up();
});

test("side placements, and a bottom tooltip with no room flips to the top", async ({ page }) => {
  const home = await hover(page, "home");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  await page.waitForTimeout(300);
  expect(await tip(page).getAttribute("data-side")).toBe("right");
  expect((await tip(page).boundingBox())!.x).toBeGreaterThan(home.box.x + home.box.width);
  await page.mouse.move(5, 400);
  await expect.poll(() => shown(page)).toBe(false);
  await page.waitForTimeout(700); // let the warm-up lapse

  const bell = await hover(page, "bell");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  await page.waitForTimeout(300);
  expect(await tip(page).getAttribute("data-side")).toBe("left");
  const b = (await tip(page).boundingBox())!;
  expect(b.x + b.width).toBeLessThan(bell.box.x);

  const sync = await hover(page, "sync");
  await expect.poll(() => tip(page).textContent()).toContain("모든 변경 사항이 저장됨");
  await expect.poll(() => tip(page).getAttribute("data-side")).toBe("top");
  await page.waitForTimeout(300);
  const s = (await tip(page).boundingBox())!;
  expect(s.y + s.height).toBeLessThan(sync.box.y);
});

test("a label that changes while shown updates in place", async ({ page }) => {
  await focusNav(page);
  for (let i = 0; i < 6; i++) await page.keyboard.press(TAB);
  await expect(page.getByTestId("mute")).toBeFocused();
  await expect(tip(page)).toContainText("알림 소리 끄기");
  await page.keyboard.press("Enter");
  await expect(tip(page)).toContainText("알림 소리 켜기");
});

test("reduced motion: no nudge or scale, and it jumps between anchors instead of gliding @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await hover(page, "bold");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  expect(await tip(page).evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(1|none)$/);
  const to = await centre(page, "link");
  const frames = await track(page, 300, () => page.mouse.move(to.x, to.y));
  const first = frames[0].x, last = frames.at(-1)!.x;
  expect(frames.filter((f) => f.x > first + 4 && f.x < last - 4)).toEqual([]);
  expect(await tip(page).getAttribute("data-glide")).toBeNull();
});

test("no axe violations with a tooltip showing @chromium", async ({ page }) => {
  await focusNav(page);
  await page.keyboard.press(TAB);
  // Keyboard focus shows the bubble in its focus handler (no hover DELAY), so once the Tab has landed it is up. Under
  // load the Tab can land late; that is what the wait is for. The "at once" timing is the keyboard test's job.
  await expect(page.getByTestId("bold")).toBeFocused();
  expect(await shown(page)).toBe(true);
  // Contrast is checked on the settled bubble, not mid-fade: wait out its entry transitions.
  await tip(page).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
  await expect(tip(page)).toHaveCSS("opacity", "1");
  const r = await new AxeBuilder({ page }).analyze();
  expect(await shown(page)).toBe(true); // still up after the scan, so axe saw it
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
