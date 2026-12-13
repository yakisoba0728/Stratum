import { test, expect, type Page, stretch, scrub, release, settled } from "./fixtures";
import AxeBuilder from "./axe";

// Timeline (playground/pages/timeline.tsx): an <ol> whose line fills up to the active item (several segments one after
// another, emptying faster going back), dot tones, a pending item with a dashed dot and line, alternate sides that fold
// to one side when narrow, RTL.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#timeline`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const D = '[data-testid="delivery"]';
const item = (root: string, n: number) => `${root} > .timeline-item:nth-child(${n})`;
/** Fill of each line (the ::after's vertical scale, 0–1). */
const fills = (page: Page, root = D) =>
  page.locator(root).evaluate((el) => [...el.querySelectorAll(".timeline-line")].map((l) => {
    const s = getComputedStyle(l, "::after").scale.split(" ").map(parseFloat);
    return Math.round((s[1] ?? s[0]!) * 1000) / 1000;
  }));
const durations = (page: Page) =>
  page.locator(D).evaluate((el) => el.getAnimations({ subtree: true })
    .filter((a) => (a as CSSTransition).transitionProperty === "scale")
    .map((a) => Number(a.effect!.getComputedTiming().duration)));

test("an ordered list: done, current (aria-current=step) and upcoming; the line is filled up to the current item", async ({ page }) => {
  await expect(page.locator(D)).toHaveJSProperty("tagName", "OL");
  await expect(page.locator(item(D, 1))).toHaveAttribute("data-status", "done");
  await expect(page.locator(item(D, 3))).toHaveAttribute("data-status", "current");
  await expect(page.locator(item(D, 3))).toHaveAttribute("aria-current", "step");
  await expect(page.locator(item(D, 4))).toHaveAttribute("data-status", "upcoming");
  expect(await fills(page)).toEqual([1, 1, 0]);
  // The last item has no line; the dots are decoration.
  await expect(page.locator(`${item(D, 4)} .timeline-line`)).toHaveCount(0);
  await expect(page.locator(`${item(D, 1)} .timeline-dot`)).toHaveAttribute("aria-hidden", "true");
  // RelativeTime pairs as the time.
  await expect(page.locator(`${item(D, 1)} .timeline-time time`)).toHaveAttribute("datetime", /T/);
  // The line runs from under one dot to the next one, centred on the dots.
  const [dot, line, next] = await page.locator(D).evaluate((el) =>
    [el.querySelector(".timeline-item:nth-child(1) .timeline-dot")!, el.querySelector(".timeline-item:nth-child(1) .timeline-line")!, el.querySelector(".timeline-item:nth-child(2) .timeline-dot")!]
      .map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, top: r.top, bottom: r.bottom }; }));
  expect(Math.abs(line!.x - dot!.x)).toBeLessThan(1);
  expect(line!.top).toBeGreaterThanOrEqual(dot!.bottom - 1);
  expect(line!.bottom).toBeLessThanOrEqual(next!.top + 1);
});

test("moving on fills the next segments one after another; going back empties them, last first and faster", async ({ page }) => {
  await page.getByTestId("step-start").click();
  await settled(page);
  expect(await fills(page)).toEqual([0, 0, 0]);

  await stretch(page);
  await page.getByTestId("step-done").click();
  const fill = await durations(page);
  expect(fill).toHaveLength(3);
  const frames = await scrub(page, D, 16, () => fills(page));
  await release(page);
  for (let i = 1; i < frames.length; i++) for (const j of [0, 1, 2]) expect(frames[i]![j]!).toBeGreaterThanOrEqual(frames[i - 1]![j]! - 0.001);
  // In order: the first is well on its way before the second starts, and so on.
  expect(frames.some(([a, b]) => a! > 0.2 && b === 0)).toBe(true);
  expect(frames.some(([, b, c]) => b! > 0.2 && c === 0)).toBe(true);
  await settled(page);
  expect(await fills(page)).toEqual([1, 1, 1]);
  await expect(page.locator(`${D} [aria-current]`)).toHaveCount(0); // all done

  await stretch(page);
  await page.getByTestId("step-start").click();
  const empty = await durations(page);
  expect(Math.max(...empty)).toBeLessThan(Math.min(...fill));
  const back = await scrub(page, D, 16, () => fills(page));
  await release(page);
  for (let i = 1; i < back.length; i++) for (const j of [0, 1, 2]) expect(back[i]![j]!).toBeLessThanOrEqual(back[i - 1]![j]! + 0.001);
  expect(back.some(([a, , c]) => c! < 1 && a === 1)).toBe(true); // the last segment empties first
  await settled(page);
  expect(await fills(page)).toEqual([0, 0, 0]);
  await expect(page.locator(item(D, 1))).toHaveAttribute("aria-current", "step");
});

test("tones colour the dots; a pending item is dashed and reads its status", async ({ page }) => {
  const A = '[data-testid="activity"]';
  const color = (n: number) => page.locator(`${item(A, n)} .timeline-dot`).evaluate((el) => getComputedStyle(el).backgroundColor);
  const [warning, danger] = [await color(1), await color(2)];
  expect(warning).not.toBe(danger);
  const P = '[data-testid="plan"]';
  await expect(page.locator(item(P, 4))).toHaveAttribute("data-status", "pending");
  await expect(page.locator(`${item(P, 4)} .timeline-title`)).toHaveText("출시, 대기 중");
  expect(await page.locator(`${item(P, 4)} .timeline-dot`).evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("dashed");
  expect(await page.locator(`${item(P, 3)} .timeline-line`).evaluate((el) => getComputedStyle(el).borderInlineStartStyle)).toBe("dashed");
});

test("alternate: the line in the middle, items on both sides; narrower than 560px it falls back to one side", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const P = '[data-testid="plan"]';
  const geometry = () => page.locator(P).evaluate((el) => {
    const box = el.getBoundingClientRect();
    const mid = box.left + box.width / 2;
    const titles = [...el.querySelectorAll(".timeline-title")].map((t) => { const r = t.getBoundingClientRect(); return r.left + r.width / 2 - mid; });
    const dot = el.querySelector(".timeline-dot")!.getBoundingClientRect();
    return { dot: dot.left + dot.width / 2 - box.left, width: box.width, titles };
  });
  const wide = await geometry();
  expect(Math.abs(wide.dot - wide.width / 2)).toBeLessThan(2);
  expect(wide.titles[0]!).toBeGreaterThan(0); // first after the line (end side)
  expect(wide.titles[1]!).toBeLessThan(0); // second before it
  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(async () => (await geometry()).dot).toBeLessThan(24);
  const narrow = await geometry();
  expect(narrow.titles.every((x) => x > -narrow.width / 2 + 24)).toBe(true);
});

test("right to left: the rail is on the right", async ({ page }) => {
  await go(page, "?dir=rtl");
  const [dot, title] = await page.locator(item(D, 1)).evaluate((el) => [el.querySelector(".timeline-dot")!, el.querySelector(".timeline-title")!].map((e) => e.getBoundingClientRect().left));
  expect(dot!).toBeGreaterThan(title!);
});

test("reduced motion: the line changes at once", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await page.getByTestId("step-done").click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await page.locator(D).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
  expect(await fills(page)).toEqual([1, 1, 1]);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="step-done"]').click();
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
