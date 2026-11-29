import { test, expect, type Page, stretch, seek, scrub, release, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Stepper (playground/pages/stepper.tsx): the line between steps fills (and empties) with motion, the tick draws
// itself, reached steps are buttons, horizontal steppers collapse to a summary on phones, RTL mirrors the fill.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#stepper`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const H = '[data-testid="stepper-h"]';
const item = (n: number) => `${H} .stepper-item:nth-child(${n})`;
/** Fill of each line after the steps of the horizontal stepper (the ::after's horizontal scale, 0–1). */
const fills = (page: Page) =>
  page.locator(H).evaluate((el) => [...el.querySelectorAll(".stepper-connector")].map((c) => Math.round(parseFloat(getComputedStyle(c, "::after").scale) * 1000) / 1000));
/** Durations of the running line transitions (ms). */
const lineDurations = (page: Page) =>
  page.locator(H).evaluate((el) =>
    el.getAnimations({ subtree: true })
      .filter((a) => (a as CSSTransition).transitionProperty === "scale")
      .map((a) => Number(a.effect!.getComputedTiming().duration)),
  );

test("lines fill with motion as steps complete, one after another; going back empties them faster", async ({ page }) => {
  expect(await fills(page)).toEqual([1, 0, 0]);
  await stretch(page);
  await page.getByTestId("finish").click(); // value 1 → 4: lines 2 and 3 fill
  const fill = await lineDurations(page);
  expect(fill).toHaveLength(2);
  const frames = await scrub(page, H, 16, () => fills(page));
  await release(page);
  // Each line only grows; the second starts after the first (leading edge first), and both reach full.
  for (let i = 1; i < frames.length; i++) for (const j of [1, 2]) expect(frames[i]![j]!).toBeGreaterThanOrEqual(frames[i - 1]![j]! - 0.001);
  expect(frames.some(([, a, b]) => a! > 0.2 && a! < 0.95 && b === 0)).toBe(true);
  expect(frames.some(([, , b]) => b! > 0.05 && b! < 0.95)).toBe(true);
  expect(frames[0]![0]).toBe(1); // the first line was already full and never moved
  await settled(page);
  expect(await fills(page)).toEqual([1, 1, 1]);

  // Back to the start: the lines empty, the last first, on a shorter transition, and never overshoot.
  await stretch(page);
  await page.getByTestId("restart").click();
  const empty = await lineDurations(page);
  expect(empty).toHaveLength(3);
  expect(Math.max(...empty)).toBeLessThan(Math.min(...fill));
  const back = await scrub(page, H, 16, () => fills(page));
  await release(page);
  for (let i = 1; i < back.length; i++) for (const j of [0, 1, 2]) expect(back[i]![j]!).toBeLessThanOrEqual(back[i - 1]![j]! + 0.001);
  expect(back.some(([a, , c]) => c! < 1 && a === 1)).toBe(true);
  for (const f of back.flat()) expect(f).toBeGreaterThanOrEqual(0);
  await settled(page);
  expect(await fills(page)).toEqual([0, 0, 0]);
});

test("a step that completes draws its tick; the indicator and status follow", async ({ page }) => {
  await expect(page.locator(item(2))).toHaveAttribute("data-status", "current");
  await stretch(page);
  await page.getByTestId("next").click();
  await expect(page.locator(item(2))).toHaveAttribute("data-status", "complete");
  const path = `${item(2)} .stepper-check path`;
  const offset = () => page.locator(path).evaluate((p) => parseFloat(getComputedStyle(p).strokeDashoffset));
  expect(await seek(page, 0.4, path)).toBeGreaterThan(0);
  const mid = await offset();
  expect(mid).toBeGreaterThan(0.05);
  expect(mid).toBeLessThan(0.95);
  await release(page);
  await settled(page);
  expect(await offset()).toBe(0);
  await expect(page.locator(item(3))).toHaveAttribute("aria-current", "step");
  await expect(page.locator(item(2))).toContainText("팀 초대, 완료");
});

test("linear: reached steps are buttons; going back keeps the way forward open; keyboard works", async ({ page }) => {
  // Value 1: only step 1 (complete) is a button.
  await expect(page.locator(`${H} button.stepper-step`)).toHaveCount(1);
  await page.locator(`${item(1)} button`).click();
  await expect(page.getByTestId("step-value")).toHaveText("현재 값: 0");
  await expect(page.locator(item(1))).toHaveAttribute("aria-current", "step");
  // Step 2 was reached: a button. Steps 3 and 4 never were.
  await expect(page.locator(`${H} button.stepper-step`)).toHaveCount(1);
  await expect(page.locator(`${item(2)} button`)).toHaveCount(1);
  await page.locator(`${item(2)} button`).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("step-value")).toHaveText("현재 값: 1");
  // The display-only stepper has no buttons at all.
  await expect(page.locator('[data-testid="stepper-static"] button')).toHaveCount(0);
});

test("vertical, non-linear: any step is a button; an error reads as a word and colours the step", async ({ page }) => {
  const V = '[data-testid="stepper-v"]';
  await expect(page.locator(`${V} button.stepper-step`)).toHaveCount(3); // all but the current
  await page.getByTestId("fail").click();
  const third = page.locator(`${V} .stepper-item:nth-child(3)`);
  await expect(third).toHaveAttribute("data-status", "error");
  await expect(third).toHaveAttribute("aria-current", "step");
  // The current step has no word of its own by default (aria-current already says it), only the status.
  await expect(third).toContainText("배송 중, 오류");
  // The line runs down from under one indicator to the next one.
  const [dot, line, next] = await page.locator(V).evaluate((el) =>
    [el.querySelector(".stepper-item:nth-child(1) .stepper-indicator")!, el.querySelector(".stepper-item:nth-child(1) .stepper-connector")!, el.querySelector(".stepper-item:nth-child(2) .stepper-indicator")!]
      .map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, top: r.top, bottom: r.bottom }; }),
  );
  expect(Math.abs(line!.x - dot!.x)).toBeLessThan(1);
  expect(line!.top).toBeGreaterThan(dot!.bottom);
  expect(line!.bottom).toBeLessThan(next!.top);
  // Pressing an earlier step moves there.
  await page.locator(`${V} .stepper-item:nth-child(1) button`).click();
  await expect(page.locator(`${V} .stepper-item:nth-child(1)`)).toHaveAttribute("aria-current", "step");
});

test("narrow (its own width, a container query): the horizontal stepper collapses to 'step n/total · title' over a bar; vertical stays", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.locator(`${H} > .stepper-list`)).toBeHidden();
  const summary = page.locator(`${H} > .stepper-summary`);
  await expect(summary).toBeVisible();
  await expect(summary.locator(".stepper-summary-text")).toHaveText("단계 2/4 · 팀 초대");
  const bar = await summary.locator(".progress").evaluate((el) => { const t = el.getBoundingClientRect(), b = el.firstElementChild!.getBoundingClientRect(); return (b.right - t.left) / t.width; });
  expect(bar).toBeCloseTo(0.5, 1);
  await page.getByTestId("next").click();
  await expect(summary.locator(".stepper-summary-text")).toHaveText("단계 3/4 · 결제 정보");
  await expect(page.locator('[data-testid="stepper-v"] > .stepper-list')).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(summary).toBeHidden();
});

test("right to left: steps run from the right and the lines fill from the right", async ({ page }) => {
  await go(page, "?dir=rtl");
  const [a, b] = await page.locator(H).evaluate((el) => [...el.querySelectorAll(".stepper-indicator")].slice(0, 2).map((d) => d.getBoundingClientRect().left));
  expect(a!).toBeGreaterThan(b!);
  // The fill grows from the line's right end (its start edge in RTL).
  const edges = await page.locator(`${item(2)} .stepper-connector`).evaluate((el) => ({ origin: getComputedStyle(el, "::after").transformOrigin, width: el.getBoundingClientRect().width }));
  expect(parseFloat(edges.origin)).toBeCloseTo(edges.width, 0);
  await page.getByTestId("next").click();
  await settled(page);
  expect(await fills(page)).toEqual([1, 1, 0]);
});

test("reduced motion: the lines and the tick change at once", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await page.getByTestId("finish").click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await page.locator(H).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
  expect(await fills(page)).toEqual([1, 1, 1]);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="fail"]').click();
  await page.locator('[data-testid="finish"]').click();
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
