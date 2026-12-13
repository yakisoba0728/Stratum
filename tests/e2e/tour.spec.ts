import { test, expect, type Page, settled, stretch, seek, release } from "./fixtures";
import AxeBuilder from "./axe";

// Tour (playground/pages/tour.tsx): the dimmed page with a cut-out over each target and a bubble beside it, the cut-out
// gliding between steps (a fade only with reduced motion), a target below the fold scrolled into view, following a
// target that grows, the centred last step, modal focus and Escape, the non-modal page staying usable, RTL arrows,
// the phone card, and the axe check.

test.beforeEach(async ({ page }) => {
  await page.goto("/#tour");
  await page.evaluate(() => document.fonts.ready);
});

const tour = (page: Page) => page.getByTestId("tour");
const hole = (page: Page) => page.locator(".tour-hole");
const bubble = (page: Page) => page.locator(".tour-bubble");
const box = (page: Page, testid: string) => page.getByTestId(testid).boundingBox().then((b) => b!);

test("opens on the search box: the cut-out frames it with padding and the bubble sits below; 다음 has focus", async ({ page }) => {
  await page.getByTestId("tour-start").click();
  await expect(tour(page)).toBeVisible();
  await expect(page.getByRole("dialog", { name: "주문 검색" })).toBeVisible();
  await settled(page);
  const [t, h, b] = await Promise.all([box(page, "tour-search"), hole(page).boundingBox(), bubble(page).boundingBox()]);
  expect(Math.round(h!.x)).toBe(Math.round(t.x - 8));
  expect(Math.round(h!.width)).toBe(Math.round(t.width + 16));
  expect(b!.y).toBeGreaterThan(t.y + t.height);
  await expect(page.getByRole("button", { name: "다음" })).toBeFocused();
  await expect(bubble(page)).toContainText("1 / 4");
  // Modal: Tab stays in the bubble.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest(".tour"))).toBe(true);
});

test("다음 glides the cut-out to the next target, decelerating; ←/→ step too", async ({ page }) => {
  await page.getByTestId("tour-start").click();
  await settled(page);
  const from = (await hole(page).boundingBox())!;
  await stretch(page);
  await page.getByRole("button", { name: "다음" }).click();
  const to = await box(page, "tour-filters");
  expect(await seek(page, 0.3, ".tour-hole")).toBeGreaterThan(0);
  const mid = (await hole(page).boundingBox())!;
  const p = (mid.x - from.x) / (to.x - 8 - from.x);
  expect(p).toBeGreaterThan(0.35);
  expect(p).toBeLessThan(1);
  await release(page);
  await settled(page);
  await expect(page.getByTestId("tour-step")).toHaveText("2");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("tour-step")).toHaveText("1");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("tour-step")).toHaveText("2");
});

test("a target below the fold is scrolled into view, and the cut-out follows it there", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 600 });
  await page.getByTestId("tour-start").click();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByRole("button", { name: "다음" }).click();
  await expect(page.getByRole("dialog", { name: "내보내기" })).toBeVisible();
  await expect.poll(async () => {
    const b = await box(page, "tour-export");
    return b.y >= 0 && b.y + b.height <= 600;
  }).toBe(true);
  await settled(page);
  const [t, h] = await Promise.all([box(page, "tour-export"), hole(page).boundingBox()]);
  expect(Math.abs(h!.y - (t.y - 8))).toBeLessThan(1);
  // The bubble sits above it (side "top").
  expect((await bubble(page).boundingBox())!.y + (await bubble(page).boundingBox())!.height).toBeLessThanOrEqual(t.y);
});

test("the last step has no target: a centred dialog; 완료 finishes and focus returns to the start button", async ({ page }) => {
  await page.getByTestId("tour-start").click();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "다음" }).click();
  await expect(bubble(page)).toHaveAttribute("data-center", "");
  await settled(page);
  const b = (await bubble(page).boundingBox())!;
  const vw = page.viewportSize()!.width;
  expect(Math.abs(b.x + b.width / 2 - vw / 2)).toBeLessThan(2);
  await expect(page.getByRole("button", { name: "건너뛰기" })).toHaveCount(0);
  await page.getByRole("button", { name: "완료" }).click();
  await expect(tour(page)).toBeHidden();
  await expect(page.getByTestId("tour-log")).toHaveText("완료");
  await expect(page.getByTestId("tour-start")).toBeFocused();
});

test("Escape closes the modal tour", async ({ page }) => {
  await page.getByTestId("tour-start").click();
  await page.keyboard.press("Escape");
  await expect(tour(page)).toBeHidden();
  await expect(page.getByTestId("tour-log")).toHaveText("닫음");
});

test("non-modal: the page stays usable under the dimming, and the cut-out follows a target that grows", async ({ page }) => {
  await page.getByTestId("tour-modal").uncheck();
  await page.getByTestId("tour-start").click();
  await page.getByTestId("tour-search").fill("1042");
  await expect(page.getByTestId("tour-search")).toHaveValue("1042");
  await expect(tour(page)).toBeVisible();
  await page.getByRole("button", { name: "다음" }).click();
  await settled(page);
  const before = (await hole(page).boundingBox())!;
  await page.getByTestId("tour-grow").click();
  await page.evaluate(() => window.scrollBy(0, 40));
  await settled(page);
  const after = (await hole(page).boundingBox())!;
  const t = await box(page, "tour-filters");
  expect(Math.abs(after.y - (t.y - 8))).toBeLessThan(1);
  expect(after.y).not.toBe(before.y);
});

test("reduced motion: no glide between steps", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("tour-start").click();
  await settled(page);
  await page.getByRole("button", { name: "다음" }).click();
  expect(await hole(page).evaluate((el) => el.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
  const [t, h] = await Promise.all([box(page, "tour-filters"), hole(page).boundingBox()]);
  expect(Math.abs(h!.x - (t.x - 8))).toBeLessThan(1);
});

test("right to left: → goes back, ← goes on", async ({ page }) => {
  await page.goto("/?dir=rtl#tour");
  await page.getByTestId("tour-start").click();
  // Keys only once the tour has focus: sooner, ← went to the page (flaky on Chromium).
  await expect(page.getByRole("button", { name: "다음" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("tour-step")).toHaveText("2");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("tour-step")).toHaveText("1");
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 780 } });
  test("the bubble is a card along the bottom edge", async ({ page }) => {
    await page.getByTestId("tour-start").click();
    await settled(page);
    const b = (await bubble(page).boundingBox())!;
    expect(Math.round(b.x)).toBe(8);
    expect(Math.round(b.width)).toBe(390 - 16);
    expect(Math.round(b.y + b.height)).toBe(780 - 8);
  });
});

test("no axe violations @chromium", async ({ page }) => {
  await page.getByTestId("tour-start").click();
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").include(".tour").analyze()).violations.map((v) => v.id)).toEqual([]);
});
