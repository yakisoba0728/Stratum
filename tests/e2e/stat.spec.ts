import { test, expect, type Page, stretch, scrub, release, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Stat and AnimatedNumber (playground/pages/stat.tsx): the stat grid's layout, the change read as a word, digits that
// roll (ones first, decelerating, no overshoot) or count, while assistive technology only ever gets the final value.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#stat`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

/**
 * Each roll digit's wheel position, in digits (0–9): how far the wheel's top sits above its digit's box, in rows. Read
 * from the boxes, not the computed `translate`: that keeps the percentage ("0px -80%"), which isn't a distance.
 */
const wheels = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>(".animated-number-digit")].map((d) => {
      const box = d.getBoundingClientRect(), wheel = d.querySelector(".animated-number-wheel")!.getBoundingClientRect();
      return Math.round(((box.top - wheel.top) / (wheel.height / 10)) * 100) / 100 || 0;
    }),
  );
const finalText = (page: Page, selector: string) => page.locator(`${selector} .animated-number-text`).textContent();

test("stat grid: columns with hairlines between; the chart goes under the text, as wide as the stat", async ({ page }) => {
  const cells = await page.getByTestId("stats").evaluate((el) => [...el.children].map((c) => c.getBoundingClientRect()).map((r) => ({ x: r.left, y: r.top, w: r.width })));
  expect(new Set(cells.map((c) => Math.round(c.y))).size).toBe(1); // one row on a desktop page
  expect(cells[1]!.x - (cells[0]!.x + cells[0]!.w)).toBeCloseTo(1, 0); // a 1px hairline
  const stat = page.getByTestId("stat-revenue");
  const [s, chart, help] = await Promise.all([stat, stat.locator(".stat-chart svg"), stat.locator(".stat-help")].map((l) => l.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect)));
  expect(chart!.width).toBeCloseTo(s!.width - 32, 0);
  expect(chart!.top).toBeGreaterThan(help!.bottom);
  // Phone: one column.
  await page.setViewportSize({ width: 390, height: 900 });
  const narrow = await page.getByTestId("stats").evaluate((el) => new Set([...el.children].map((c) => Math.round(c.getBoundingClientRect().left))).size);
  expect(narrow).toBe(1);
});

test("delta: the arrow and colour come with a word for assistive technology", async ({ page }) => {
  const up = page.locator('[data-testid="stat-revenue"] .stat-delta');
  await expect(up).toHaveText("27% 증가");
  const word = await up.locator(".stat-delta-trend").evaluate((el) => el.getBoundingClientRect().width);
  expect(word).toBeLessThanOrEqual(1); // visually hidden
  await expect(up.locator("svg")).toHaveAttribute("aria-hidden", "true");
  const fall = page.locator('[data-testid="stat-failure"] .stat-delta');
  await expect(fall).toHaveText("0.8%p 감소");
  // A fall that is good takes the success colour, a rise that is bad the danger colour.
  const colour = (l: typeof up) => l.evaluate((el) => getComputedStyle(el).color);
  expect(await colour(fall)).toBe(await colour(up));
  expect(await colour(page.locator('[data-testid="stat-latency"] .stat-delta'))).not.toBe(await colour(up));
});

test("roll: each changed digit rolls to its new place, ones first, decelerating; the text for assistive technology is final at once", async ({ page }) => {
  const R = '[data-testid="roll"]';
  expect(await wheels(page, R)).toEqual([1, 2, 8, 0]);
  await stretch(page);
  await page.getByTestId("roll-many").click(); // 1,280 → 2,153
  expect(await finalText(page, R)).toBe("2,153");
  const frames = await scrub(page, R, 16, () => wheels(page, R));
  await release(page);
  const to = [2, 1, 5, 3];
  for (const [d, from] of [1, 2, 8, 0].entries()) {
    const path = frames.map((f) => f[d]!);
    // Straight from the old digit to the new one, never past it.
    expect(path[0]).toBeCloseTo(from, 1);
    expect(path.at(-1)).toBeCloseTo(to[d]!, 1);
    const up = to[d]! > from;
    for (let i = 1; i < path.length; i++) up ? expect(path[i]!).toBeGreaterThanOrEqual(path[i - 1]! - 0.01) : expect(path[i]!).toBeLessThanOrEqual(path[i - 1]! + 0.01);
    for (const p of path) expect(p).toBeGreaterThanOrEqual(Math.min(from, to[d]!) - 0.01), expect(p).toBeLessThanOrEqual(Math.max(from, to[d]!) + 0.01);
  }
  // Ones first: early on, the ones wheel has gone further (as a share of its way) than the thousands.
  const share = (f: number[], d: number, from: number) => (f[d]! - from) / (to[d]! - from);
  expect(frames.some((f) => share(f, 3, 0) > share(f, 0, 1) + 0.05)).toBe(true);
  // Decelerating: the first half of the ones' run covers more than half its way.
  const ones = frames.map((f) => f[3]!);
  expect(ones[Math.floor(ones.length / 4)]!).toBeGreaterThan(1.5);
  await settled(page);
  // The moving digits are hidden from assistive technology and from copying; the final value is the text.
  const snap = await page.locator(R).ariaSnapshot();
  expect(snap).toContain("2,153");
  expect(snap).not.toContain("0123456789");
  expect(await page.locator(`${R} .animated-number-visual`).evaluate((el) => getComputedStyle(el).userSelect)).toBe("none");
});

test("roll: a digit that appears rolls in from 0; the width holds while digits change", async ({ page }) => {
  const R = '[data-testid="roll"]';
  const width = () => page.locator(`${R} .animated-number-visual`).evaluate((el) => el.getBoundingClientRect().width);
  const w = await width();
  await page.getByTestId("roll-plus").click(); // 1,281: same width (tabular figures)
  await settled(page);
  expect(await width()).toBeCloseTo(w, 1);
  for (let i = 0; i < 9; i++) await page.getByTestId("roll-many").click(); // 1,281 + 9 × 873 = 9,138
  await settled(page);
  expect(await wheels(page, R)).toEqual([9, 1, 3, 8]);
  // Past 9,999 a fifth digit appears: its wheel rolls in from 0, while the others roll as usual.
  await stretch(page);
  await page.getByTestId("roll-many").click(); // 10,011
  const frames = await scrub(page, R, 8, () => wheels(page, R));
  await release(page);
  expect(frames[0]).toEqual([0, 9, 1, 3, 8]);
  expect(frames.some((f) => f[0]! > 0.05 && f[0]! < 0.95)).toBe(true);
  expect(frames.at(-1)).toEqual([1, 0, 0, 1, 1]);
  await expect(page.locator(`${R} .animated-number-text`)).toHaveText("10,011");
});

test("count: the visual counts through the values between on the token curve; reduced motion jumps", async ({ page }) => {
  const C = '[data-testid="count"]';
  const shown = () => page.locator(`${C} .animated-number-visual`).evaluate(async (el) => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return Number(el.textContent!.replace(/[^\d.-]/g, ""));
  });
  expect(await shown()).toBe(72);
  await stretch(page);
  await page.getByTestId("count-up").click();
  expect(await finalText(page, C)).toBe("98");
  const frames = await scrub(page, C, 12, shown);
  await release(page);
  for (let i = 1; i < frames.length; i++) expect(frames[i]!).toBeGreaterThanOrEqual(frames[i - 1]!);
  expect(frames.filter((v) => v > 72 && v < 98).length).toBeGreaterThan(3);
  expect(frames[3]!).toBeGreaterThan(85); // ease-out: most of the way early
  await settled(page);
  expect(await shown()).toBe(98);

  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await page.getByTestId("count-down").click();
  expect(await shown()).toBe(12);
  expect(await page.locator(C).evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
});

test("month switch: every figure lands on the new month; reduced motion rolls nothing", async ({ page }) => {
  await page.getByTestId("prev-month").click();
  await settled(page);
  await expect(page.locator('[data-testid="stat-users"] .animated-number-text')).toHaveText("7,612");
  expect(await wheels(page, '[data-testid="stat-users"]')).toEqual([7, 6, 1, 2]);
  await expect(page.locator('[data-testid="stat-latency"] .animated-number-visual')).toHaveText(await page.locator('[data-testid="stat-latency"] .animated-number-text').textContent() ?? "");
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await page.getByTestId("next-month").click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await page.getByTestId("stats").evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
  expect(await wheels(page, '[data-testid="stat-users"]')).toEqual([8, 2, 0, 4]);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="prev-month"]').click();
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
