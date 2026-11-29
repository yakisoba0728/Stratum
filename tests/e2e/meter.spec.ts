import { test, expect, type Page, stretch, seek, scrub, release, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Meter (playground/pages/meter.tsx): role meter with a value text, Progress's look, the thresholds' tone, a fill that
// eases to each value, the ring, right to left and reduced motion.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#meter`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const STORAGE = '[data-testid="storage"]';
/** How much of the track the bar covers (0–1), and its colour. */
const bar = (page: Page, root = STORAGE) =>
  page.locator(root).evaluate((el) => {
    const t = el.querySelector(".meter-track")!.getBoundingClientRect(), b = el.querySelector(".meter-bar")!;
    const r = b.getBoundingClientRect();
    return { fill: Math.round(((Math.min(r.right, t.right) - Math.max(r.left, t.left)) / t.width) * 1000) / 1000, colour: getComputedStyle(b).backgroundColor, left: r.left - t.left, right: t.right - r.right };
  });
/** A token's colour as the page resolves it. */
const token = (page: Page, name: string) =>
  page.evaluate((name) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${name})`;
    document.querySelector("main")!.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  }, name);

test("role meter, named by its label, with the value as words; the bar has Progress's track", async ({ page }) => {
  const m = page.locator(`${STORAGE} [role="meter"]`);
  await expect(m).toHaveAttribute("aria-valuenow", "18");
  await expect(m).toHaveAttribute("aria-valuemax", "50");
  await expect(m).toHaveAttribute("aria-valuetext", "18 GB / 50 GB");
  await expect(page.locator(`${STORAGE} .meter-value`)).toHaveText("18 GB / 50 GB");
  await expect(page.locator(`${STORAGE} .meter-value`)).toHaveAttribute("aria-hidden", "true");
  expect(await m.evaluate((el) => el.getBoundingClientRect().height)).toBe(6);
  expect((await bar(page)).fill).toBeCloseTo(0.36, 2);
  await expect(m).toHaveAccessibleName("저장 공간");
});

test("thresholds: success, then warning, then danger as storage fills; the fill eases there and the colour follows", async ({ page }) => {
  const [success, warning, danger, accent] = await Promise.all(["--color-success", "--color-warning", "--color-danger", "--color-accent"].map((t) => token(page, t)));
  expect((await bar(page)).colour).toBe(success);
  expect((await bar(page, '[data-testid="seats"]')).colour).toBe(accent); // no thresholds: the accent colour

  await stretch(page);
  await page.getByTestId("storage-more").click(); // 28 GB: still below low (30)
  await page.getByTestId("storage-more").click(); // 38 GB: between low and high
  await expect(page.locator(STORAGE)).toHaveAttribute("data-tone", "warning");
  const frames = await scrub(page, STORAGE, 12, () => bar(page));
  await release(page);
  for (let i = 1; i < frames.length; i++) expect(frames[i]!.fill).toBeGreaterThanOrEqual(frames[i - 1]!.fill - 0.002);
  expect(frames.some((f) => f.fill > 0.4 && f.fill < 0.74)).toBe(true);
  expect(frames.at(-1)!.fill).toBeCloseTo(0.76, 2);
  for (const f of frames) expect(f.fill).toBeLessThanOrEqual(0.761); // no overshoot
  await settled(page);
  expect((await bar(page)).colour).toBe(warning);

  await page.getByTestId("storage-more").click(); // 48 GB: above high
  await expect(page.locator(STORAGE)).toHaveAttribute("data-tone", "danger");
  await settled(page);
  expect((await bar(page)).colour).toBe(danger);
  await expect(page.locator(`${STORAGE} [role="meter"]`)).toHaveAttribute("aria-valuetext", "48 GB / 50 GB");
});

test("circle: the arc follows the value; the value sits in the middle; more is better for the battery", async ({ page }) => {
  const B = '[data-testid="battery"]';
  const arc = () => page.locator(`${B} .meter-ring-bar`).evaluate((el) => parseFloat(getComputedStyle(el).strokeDashoffset));
  expect(await arc()).toBeCloseTo(36, 0);
  const [ring, value] = await Promise.all([`${B} .meter-ring`, `${B} .meter-ring .meter-value`].map((s) => page.locator(s).evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })));
  expect(Math.abs(ring!.x - value!.x)).toBeLessThan(1);
  expect(Math.abs(ring!.y - value!.y)).toBeLessThan(1.5);
  await expect(page.locator(B)).toHaveAttribute("data-tone", "success");
  await expect(page.locator(`${B} [role="meter"]`)).toHaveAccessibleName("배터리");

  await stretch(page);
  await page.getByTestId("battery-low").click();
  expect(await seek(page, 0.3, `${B} .meter-ring-bar`)).toBeGreaterThan(0);
  const mid = await arc();
  await release(page);
  expect(mid).toBeGreaterThan(36);
  expect(mid).toBeLessThan(88);
  await settled(page);
  expect(await arc()).toBeCloseTo(88, 0);
  await expect(page.locator(B)).toHaveAttribute("data-tone", "danger");
  await page.getByTestId("battery-mid").click();
  await expect(page.locator(B)).toHaveAttribute("data-tone", "warning");
});

test("right to left: the bar fills from the right", async ({ page }) => {
  await go(page, "?dir=rtl");
  const b = await bar(page);
  expect(b.right).toBeLessThan(0.5);
  expect(b.left).toBeGreaterThan(10);
  expect(b.fill).toBeCloseTo(0.36, 2);
});

test("reduced motion: the fill and the arc change at once", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await page.getByTestId("storage-less").click();
  await page.getByTestId("battery-full").click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await page.locator("main").evaluate((el) => el.querySelectorAll(".meter").length)).toBeGreaterThan(0);
  expect(await page.evaluate(() => [...document.querySelectorAll(".meter")].flatMap((m) => m.getAnimations({ subtree: true })).filter((a) => a.playState === "running").length)).toBe(0);
  expect((await bar(page)).fill).toBeCloseTo(0.16, 2);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="storage-more"]').click();
  await page.locator('[data-testid="battery-low"]').click();
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
