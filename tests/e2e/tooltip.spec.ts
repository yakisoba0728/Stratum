import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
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
  await page.getByTestId("pg-dir").focus();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}
async function hover(page: Page, testId: string) {
  const c = await centre(page, testId);
  await page.mouse.move(c.x, c.y);
  return c;
}
/** The bubble now: its left edge, opacity and text. */
const bubble = (page: Page) => tip(page).evaluate((el) => ({ x: el.getBoundingClientRect().left, o: Number(getComputedStyle(el).opacity), text: el.textContent ?? "" }));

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

test("the pointer can move onto the bubble and rest there (WCAG 1.4.13); leaving it closes it", async ({ page }) => {
  await hover(page, "bold");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  await settled(page);
  const t = (await tip(page).boundingBox())!;
  // Across the gap and onto the bubble: it takes the pointer, and stays up well past the grace.
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 4 });
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("#st-tooltip"), [t.x + t.width / 2, t.y + t.height / 2])).toBe(true);
  await page.waitForTimeout(400);
  expect(await shown(page)).toBe(true);
  await page.mouse.move(5, 400);
  await expect.poll(() => shown(page), { timeout: 1000 }).toBe(false);
  // Closing, it no longer catches clicks.
  expect(await tip(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
});

test("warm-up: the neighbour shows at once and the bubble glides there", async ({ page }) => {
  await hover(page, "bold");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  await settled(page);
  const to = await centre(page, "link");
  const first = (await bubble(page)).x;
  await stretch(page);
  await page.mouse.move(to.x, to.y);
  await expect(tip(page)).toContainText("링크 넣기");
  const frames = await scrub(page, "#st-tooltip", 12, () => bubble(page));
  await release(page);
  const last = (await bubble(page)).x;
  expect(last).toBeGreaterThan(first + 40);
  // Mid-flight frames between the two anchors, never hidden on the way.
  expect(frames.some((f) => f.x > first + 4 && f.x < last - 4), JSON.stringify(frames)).toBe(true);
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

test("reduced motion: no nudge or scale, and it jumps between anchors instead of gliding", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await hover(page, "bold");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  expect(await tip(page).evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(1|none)$/);
  const to = await centre(page, "link");
  await stretch(page); // a glide would surely still be running when seek looks
  await page.mouse.move(to.x, to.y);
  await expect(tip(page)).toContainText("링크 넣기");
  await seek(page, 0.5, "#st-tooltip");
  const mid = (await bubble(page)).x;
  await release(page);
  expect(mid).toBe((await bubble(page)).x); // halfway through anything still running, it is already where it ends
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

test("rich content: the bubble renders it, and the anchor is described by its text", async ({ page }) => {
  await hover(page, "rich");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  await expect(tip(page).locator(".tooltip-text b")).toHaveText("3명");
  await expect(page.getByTestId("rich")).toHaveAccessibleDescription("3명이 이 문서를 보고 있습니다");
});

test("inside a modal dialog the bubble lives in the dialog, so the pointer can rest on it (WCAG 1.4.13)", async ({ page }) => {
  await page.getByTestId("tip-dialog-open").click();
  await settled(page);
  // The dialog's focus lands on 닫기 (data-autofocus), not the help button: WebKit counts the dialog's own focus as
  // keyboard focus, and a bubble shown by keyboard focus would keep the Escape below for itself.
  await expect(page.locator('[data-testid="tip-dialog"] button', { hasText: "닫기" })).toBeFocused();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(700); // let any warm-up lapse
  await hover(page, "dlg-anchor");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  expect(await tip(page).evaluate((el) => el.parentElement?.matches("dialog:modal") ?? false)).toBe(true);
  await settled(page);
  const t = (await tip(page).boundingBox())!;
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 4 });
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("#st-tooltip"), [t.x + t.width / 2, t.y + t.height / 2])).toBe(true);
  await page.waitForTimeout(400);
  expect(await shown(page)).toBe(true);
  // A bubble that follows the pointer lets Escape through: it goes, and so does the dialog. Next time the bubble is
  // back in the body.
  await page.keyboard.press("Escape");
  await expect.poll(() => shown(page)).toBe(false);
  await expect(page.getByTestId("tip-dialog")).not.toHaveAttribute("open");
  await page.mouse.move(5, 5);
  await page.waitForTimeout(700);
  await hover(page, "bold");
  await expect.poll(() => shown(page), { timeout: 1500 }).toBe(true);
  expect(await tip(page).evaluate((el) => el.parentElement === document.body)).toBe(true);
});

// Placement: the side × align demo at the end of the page (tp-<side>-<align>, its text "<side>에 <align> 맞춤으로 …").
const SIDES = { top: ["top", "위"], bottom: ["bottom", "아래"], start: ["left", "시작 쪽"], end: ["right", "끝 쪽"] } as const;
const ALIGNS = { start: "시작", center: "가운데", end: "끝" } as const;
/** Puts a demo anchor mid-screen (or at the top) with room on every side, and lets the scroll (which hides the bubble) pass. */
async function scrollDemo(page: Page, testId: string, block: "center" | "start" = "center") {
  await page.evaluate(() => void (document.body.style.paddingBottom = "100vh"));
  await page.getByTestId(testId).evaluate((el, block) => el.scrollIntoView({ block }), block);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}
/** Hovers an anchor, waits for its text in the bubble and for the bubble to stop gliding. */
async function showOn(page: Page, testId: string, text: string) {
  const { box: t } = await hover(page, testId);
  await expect.poll(async () => (await shown(page)) && (await tip(page).textContent())?.includes(text), { timeout: 1500 }).toBe(true);
  await settled(page);
  return { t, b: (await tip(page).boundingBox())!, a: await tip(page).locator(".tooltip-arrow").boundingBox() };
}

test("side × align: the bubble on its side of the anchor, lined up with its start, centre or end, the arrow in the gap", async ({ page }) => {
  await scrollDemo(page, "tp-start-center");
  for (const [side, [physical, sideLabel]] of Object.entries(SIDES)) {
    for (const [align, alignLabel] of Object.entries(ALIGNS)) {
      const id = `${side}-${align}`;
      const { t, b, a } = await showOn(page, `tp-${id}`, `${sideLabel}에 ${alignLabel} 맞춤`);
      expect([await tip(page).getAttribute("data-side"), await tip(page).getAttribute("data-align")], id).toEqual([physical, align]);
      const arrow = a!;
      if (physical === "top") expect([b.y + b.height <= arrow.y + 0.5, arrow.y + arrow.height <= t.y + 0.5], id).toEqual([true, true]);
      if (physical === "bottom") expect([arrow.y >= t.y + t.height - 0.5, arrow.y + arrow.height <= b.y + 0.5], id).toEqual([true, true]);
      if (physical === "left") expect([b.x + b.width <= arrow.x + 0.5, arrow.x + arrow.width <= t.x + 0.5], id).toEqual([true, true]);
      if (physical === "right") expect([arrow.x >= t.x + t.width - 0.5, arrow.x + arrow.width <= b.x + 0.5], id).toEqual([true, true]);
      const across = physical === "top" || physical === "bottom";
      const [bs, bl, ts, tl] = across ? [b.x, b.width, t.x, t.width] : [b.y, b.height, t.y, t.height];
      const want = align === "start" ? ts : align === "end" ? ts + tl - bl : ts + tl / 2 - bl / 2;
      expect(Math.abs(bs - want), id).toBeLessThan(2);
      // The arrow at the anchor's centre (beside a short anchor, start/end may hold it at the bubble's corner).
      if (across || align === "center") {
        const [ac, tc] = across ? [arrow.x + arrow.width / 2, t.x + t.width / 2] : [arrow.y + arrow.height / 2, t.y + t.height / 2];
        expect(Math.abs(ac - tc), id).toBeLessThan(2);
      }
      // Firefox writes the origin's z back too (" 0px").
      const origin = await tip(page).evaluate((el) => el.style.transformOrigin);
      expect(origin, id).toMatch(across ? new RegExp(`^[\\d.]+px ${physical === "top" ? "bottom" : "top"}( 0px)?$`) : new RegExp(`^${physical === "left" ? "right" : "left"} [\\d.]+px( 0px)?$`));
      // Away and back (still warm, so the next one shows at once): a bubble beside its anchor can cover the next one.
      await page.mouse.move(5, 5);
      await expect.poll(() => shown(page)).toBe(false);
    }
  }
});

test("the gap stays 8px with or without the arrow; offsets move it away and along", async ({ page }) => {
  await scrollDemo(page, "tp-bottom-center");
  let s = await showOn(page, "tp-bottom-center", "아래에 가운데 맞춤");
  expect(s.b.y - (s.t.y + s.t.height)).toBeCloseTo(8, 0);
  await page.mouse.move(5, 5);
  await expect.poll(() => shown(page)).toBe(false);
  await page.getByTestId("tp-arrow").uncheck();
  s = await showOn(page, "tp-bottom-center", "아래에 가운데 맞춤");
  expect(s.a).toBeNull();
  expect(s.b.y - (s.t.y + s.t.height)).toBeCloseTo(8, 0);
  await page.mouse.move(5, 5);
  await expect.poll(() => shown(page)).toBe(false);
  await page.getByTestId("tp-arrow").check();
  s = await showOn(page, "tp-offset", "12px 떨어지고");
  // sideOffset 12 to the arrow's tip, plus the arrow; alignOffset 8 in from the start edge.
  expect(s.b.y - (s.t.y + s.t.height)).toBeCloseTo(18, 0);
  expect(s.b.x - s.t.x).toBeCloseTo(8, 0);
});

test("placement in right-to-left text, and a top bubble with no room flips below", async ({ page }) => {
  await scrollDemo(page, "tp-rtl");
  const r = await showOn(page, "tp-rtl", "끝 쪽은 왼쪽");
  expect(await tip(page).getAttribute("data-side")).toBe("left");
  expect(r.b.x + r.b.width).toBeLessThan(r.t.x);
  expect(Math.abs(r.a!.y + r.a!.height / 2 - (r.t.y + r.t.height / 2))).toBeLessThan(2);

  await page.mouse.move(5, 5);
  await scrollDemo(page, "tp-top-center", "start");
  const f = await showOn(page, "tp-top-center", "위에 가운데 맞춤");
  expect(f.t.y).toBeLessThan(30);
  expect(await tip(page).getAttribute("data-side")).toBe("bottom");
  expect(f.b.y).toBeGreaterThan(f.t.y + f.t.height);
});
