import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// Carousel (playground/pages/carousel.tsx): scroll snapping under buttons, dots and keys; slides named "n / total";
// several per view by the carousel's own width; a slide show that pauses for the pointer, focus and reduced motion;
// RTL and vertical; native touch scrolling moves the index.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#carousel`);
  await page.evaluate(() => document.fonts.ready);
};

const TRIPS = '[data-testid="trips"]';
const vp = (root: string) => `${root} .carousel-viewport`;
/** The viewport's scroll offset along its axis (absolute, so RTL's negative scrollLeft reads the same). */
const scrolled = (page: Page, root: string) =>
  page.locator(vp(root)).evaluate((el) => Math.abs(el.scrollLeft) + el.scrollTop);
/** How far slide `n` (1-based) starts from the viewport's start edge, in px. */
const slideOffset = (page: Page, root: string, n: number) =>
  page.locator(vp(root)).evaluate((el, n) => {
    const v = el.getBoundingClientRect(), s = el.querySelectorAll(":scope > .carousel-slide")[n - 1]!.getBoundingClientRect();
    if (el.closest(".carousel")!.getAttribute("data-orientation") === "vertical") return s.top - v.top;
    return getComputedStyle(el).direction === "rtl" ? v.right - s.right : s.left - v.left;
  }, n);
const currentDot = (page: Page, root: string) =>
  page.locator(`${root} .carousel-dot`).evaluateAll((dots) => dots.findIndex((d) => d.getAttribute("aria-current") === "true") + 1);

test("named region of named slides; next, prev and dots scroll there smoothly and keep the index in step", async ({ page }) => {
  await go(page);
  const root = page.locator(TRIPS);
  await expect(root).toHaveAttribute("aria-roledescription", "캐러셀");
  await expect(root).toHaveAttribute("aria-label", "추천 여행");
  const first = page.getByTestId("trip-slide").first();
  await expect(first).toHaveAttribute("role", "group");
  await expect(first).toHaveAttribute("aria-roledescription", "슬라이드");
  await expect(first).toHaveAttribute("aria-label", "1 / 5");
  await expect(page.locator(`${TRIPS} .carousel-nav[data-dir="prev"]`)).toHaveAttribute("aria-disabled", "true");
  await expect(page.locator(`${TRIPS} .carousel-dot`)).toHaveCount(5);

  // Next: a smooth scroll (positions between the two snap points on the way), ending with slide 2 at the start.
  const path = page.evaluate((sel) => new Promise<number[]>((resolve) => {
    const el = document.querySelector(sel)!, seen: number[] = [], t0 = performance.now();
    const tick = () => { seen.push(Math.abs(el.scrollLeft)); performance.now() - t0 < 900 ? requestAnimationFrame(tick) : resolve(seen); };
    requestAnimationFrame(tick);
  }), vp(TRIPS));
  await page.locator(`${TRIPS} .carousel-nav[data-dir="next"]`).click();
  const width = await page.locator(vp(TRIPS)).evaluate((el) => (el.querySelector(".carousel-slide") as HTMLElement).getBoundingClientRect().width);
  const seen = await path;
  expect(seen.some((x) => x > 4 && x < width - 4)).toBe(true);
  await expect(page.getByTestId("trip-index")).toHaveText("지금 2번째 상품");
  expect(Math.abs(await slideOffset(page, TRIPS, 2))).toBeLessThan(2);
  expect(await currentDot(page, TRIPS)).toBe(2);
  await expect(page.locator(`${TRIPS} .carousel-nav[data-dir="prev"]`)).not.toHaveAttribute("aria-disabled");

  // A dot jumps straight to its slide; prev steps back.
  await page.locator(`${TRIPS} .carousel-dot`).nth(3).click();
  await expect(page.getByTestId("trip-index")).toHaveText("지금 4번째 상품");
  await expect.poll(() => slideOffset(page, TRIPS, 4).then(Math.abs)).toBeLessThan(2);
  await page.locator(`${TRIPS} .carousel-nav[data-dir="prev"]`).click();
  await expect(page.getByTestId("trip-index")).toHaveText("지금 3번째 상품");
});

test("keys: ←/→ step, Home/End from the viewport; the last slide disables next; a parent's index scrolls there", async ({ page }) => {
  await go(page);
  await page.locator(vp(TRIPS)).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("trip-index")).toHaveText("지금 2번째 상품");
  await page.keyboard.press("End");
  await expect(page.getByTestId("trip-index")).toHaveText("지금 5번째 상품");
  await expect(page.locator(`${TRIPS} .carousel-nav[data-dir="next"]`)).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("ArrowRight"); // no loop: stays
  await expect(page.getByTestId("trip-index")).toHaveText("지금 5번째 상품");
  await page.keyboard.press("Home");
  await expect(page.getByTestId("trip-index")).toHaveText("지금 1번째 상품");
  await expect.poll(() => scrolled(page, TRIPS)).toBeLessThan(2);
  // Focus on the page's own button, then the controlled index moves the carousel.
  await page.getByTestId("trip-last").click();
  await expect.poll(() => slideOffset(page, TRIPS, 5).then(Math.abs)).toBeLessThan(2);
  expect(await currentDot(page, TRIPS)).toBe(5);
});

test("several per view by the carousel's own width; loop wraps from the first back to the last", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await go(page);
  const TEAM = '[data-testid="team"]';
  const perView = () => page.locator(TEAM).evaluate((el) => getComputedStyle(el).getPropertyValue("--carousel-per-view").trim());
  await expect.poll(perView).toBe("3");
  await expect(page.locator(`${TEAM} .carousel-dot`)).toHaveCount(4); // 6 slides, 3 in view: 4 positions
  const [w, v] = await page.locator(vp(TEAM)).evaluate((el) => [el.querySelector(".carousel-slide")!.getBoundingClientRect().width, el.clientWidth]);
  expect(w! * 3).toBeLessThan(v!);
  expect(w! * 3).toBeGreaterThan(v! - 48);
  // Loop: prev is live on the first position and goes to the last.
  await expect(page.locator(`${TEAM} .carousel-nav[data-dir="prev"]`)).not.toHaveAttribute("aria-disabled");
  await page.locator(`${TEAM} .carousel-nav[data-dir="prev"]`).click();
  await expect.poll(() => currentDot(page, TEAM)).toBe(4);
  await expect.poll(() => slideOffset(page, TEAM, 4).then(Math.abs)).toBeLessThan(2);
  // A phone: one at a time, a dot per slide.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(perView).toBe("1");
  await expect(page.locator(`${TEAM} .carousel-dot`)).toHaveCount(6);
});

test("the slide show turns, pauses for the pointer and focus, and the pause button stops it for good", async ({ page }) => {
  await page.clock.install();
  await go(page);
  const N = '[data-testid="notices"]';
  // The pause button comes first in the tab order.
  const play = page.locator(`${N} .carousel-play`);
  await expect(page.locator(`${N} > :first-child`)).toHaveClass(/carousel-play/);
  await expect(play).toHaveAttribute("aria-label", "자동 넘김 멈춤");
  await expect(page.locator(N)).toHaveAttribute("data-autoplay", "running");
  await expect(page.locator(vp(N))).toHaveAttribute("aria-live", "off");
  await page.clock.runFor(4100);
  await expect.poll(() => currentDot(page, N)).toBe(2);
  // The fake clock drives timers, not the browser's smooth scroll: let the scroll arrive before time runs on, or the
  // carousel's settle timers (150 ms quiet, 1 s at most) fire in fake time mid-scroll and read a slide on the way.
  await expect.poll(() => slideOffset(page, N, 2).then(Math.abs)).toBeLessThan(2);

  // The pointer over it pauses it.
  await page.locator(vp(N)).hover();
  await expect(page.locator(N)).toHaveAttribute("data-autoplay", "paused");
  await expect(page.locator(vp(N))).toHaveAttribute("aria-live", "polite");
  await page.clock.runFor(9000);
  expect(await currentDot(page, N)).toBe(2);
  await page.mouse.move(0, 0);
  await expect(page.locator(N)).toHaveAttribute("data-autoplay", "running");

  // Pressing the button stops it; it reads "start" now and stays stopped after focus and pointer leave. Focus leaves
  // for another control: a click on the heading doesn't take it off the button in every engine (WebKit on Linux
  // focuses buttons on click), and focus inside rightly pauses the show.
  const away = page.getByTestId("pg-theme");
  // What the pointer is over is the button itself, not its icon: pressing swaps the icon, and a node removed from under
  // the pointer costs the carousel its pointerleave in WebKit.
  const p = (await play.boundingBox())!;
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.classList.contains("carousel-play"), { x: p.x + p.width / 2, y: p.y + p.height / 2 })).toBe(true);
  await play.click();
  await expect(play).toHaveAttribute("aria-label", "자동 넘김 시작");
  await page.mouse.move(0, 0);
  await away.focus();
  await page.clock.runFor(9000);
  await expect(page.locator(N)).toHaveAttribute("data-autoplay", "paused");
  expect(await currentDot(page, N)).toBe(2);
  await play.click();
  await away.focus();
  await expect(play).not.toBeFocused();
  await page.mouse.move(0, 0);
  await expect(page.locator(N)).toHaveAttribute("data-autoplay", "running");
  await page.clock.runFor(4100);
  await expect.poll(() => currentDot(page, N)).toBe(3);
  await expect.poll(() => slideOffset(page, N, 3).then(Math.abs)).toBeLessThan(2);
});

test("reduced motion: the slide show waits to be started and the buttons jump without a smooth scroll", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await go(page);
  const N = '[data-testid="notices"]';
  await expect(page.locator(N)).toHaveAttribute("data-autoplay", "paused");
  await expect(page.locator(`${N} .carousel-play`)).toHaveAttribute("aria-label", "자동 넘김 시작");
  await page.locator(`${TRIPS} .carousel-nav[data-dir="next"]`).click();
  // At once: the very next frames already show slide 2 at the start.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(Math.abs(await slideOffset(page, TRIPS, 2))).toBeLessThan(2);
});

test("right to left: slides run leftwards, ← moves forward and the chevrons point the other way", async ({ page }) => {
  await go(page, "?dir=rtl");
  const [a, b] = await page.locator(vp(TRIPS)).evaluate((el) => [...el.querySelectorAll(".carousel-slide")].slice(0, 2).map((s) => s.getBoundingClientRect().left));
  expect(a!).toBeGreaterThan(b!);
  await page.locator(vp(TRIPS)).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("trip-index")).toHaveText("지금 2번째 상품");
  await expect.poll(() => slideOffset(page, TRIPS, 2).then(Math.abs)).toBeLessThan(2);
  const [prev, next] = await page.locator(TRIPS).evaluate((el) => [...el.querySelectorAll(".carousel-nav")].map((n) => n.getBoundingClientRect().left));
  expect(prev!).toBeGreaterThan(next!); // prev sits at the right (start) edge
});

test("vertical: slides stack, ↑/↓ step, and it is --carousel-height tall", async ({ page }) => {
  await go(page);
  const A = '[data-testid="agenda"]';
  expect(await page.locator(vp(A)).evaluate((el) => Math.round(el.getBoundingClientRect().height))).toBe(180);
  const [a, b] = await page.locator(vp(A)).evaluate((el) => [...el.querySelectorAll(".carousel-slide")].slice(0, 2).map((s) => s.getBoundingClientRect().top));
  expect(b!).toBeGreaterThan(a!);
  await page.locator(vp(A)).focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => currentDot(page, A)).toBe(2);
  await expect.poll(() => slideOffset(page, A, 2).then(Math.abs)).toBeLessThan(2);
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => currentDot(page, A)).toBe(1);
});

test.describe("touch @cross", () => {
  // A touch device: the finger is CDP touch events (the path page.touchscreen.tap takes), so the browser's own gesture
  // recognition turns them into a native scroll of the viewport; no script moves it.
  test.use({ hasTouch: true });
  test("a touch swipe scrolls natively and snaps; the index follows (Chromium touch) @cross", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "touch input via CDP is Chromium-only");
    await go(page);
    const box = (await page.locator(vp(TRIPS)).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const y = Math.round(box.y + box.height / 2), from = Math.round(box.x + box.width * 0.8), distance = box.width * 0.6;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from, y }] });
    for (let i = 1; i <= 12; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: Math.round(from - (distance * i) / 12), y }] });
      await page.waitForTimeout(16);
    }
    // Mid-swipe, under the finger: the viewport itself has scrolled (natively; the index waits for it to settle).
    await expect.poll(() => scrolled(page, TRIPS)).toBeGreaterThan(box.width * 0.4);
    // Held still before lifting: no fling, so the mandatory snap alone decides (past half way: the second slide).
    await page.waitForTimeout(150);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.getByTestId("trip-index")).toHaveText("지금 2번째 상품");
    await expect.poll(() => slideOffset(page, TRIPS, 2).then(Math.abs)).toBeLessThan(2);
  });
});

test("no axe violations @chromium", async ({ page }) => {
  await go(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator(`${TRIPS} .carousel-nav[data-dir="next"]`).click();
  await expect(page.getByTestId("trip-index")).toHaveText("지금 2번째 상품");
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
