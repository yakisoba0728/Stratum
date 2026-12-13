import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// StatusDot and StatusStrip (playground/pages/statusdot.tsx): tone colours and words, shapes so colour isn't the only
// cue, a live pulse that stops under reduced motion, Badge's dot size; the strip's summary follows the worst status,
// uptime cells take arrows from one Tab stop and show a tooltip, and the services fold under the summary when narrow.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#statusdot`);
  await page.evaluate(() => document.fonts.ready);
};
// The history's days are UTC midnights; read them in a fixed zone so the dates in the names don't shift.
test.use({ timezoneId: "Asia/Seoul" });
test.beforeEach(async ({ page }) => go(page));

const markColor = (page: Page, id: string) =>
  page.getByTestId(id).locator(".statusdot-mark").evaluate((el) => getComputedStyle(el, "::before").backgroundColor);

test("tones are distinct colours; unknown is a hollow ring; every dot has its word", async ({ page }) => {
  const colors = await Promise.all(["dot-operational", "dot-degraded", "dot-outage", "dot-maintenance"].map((id) => markColor(page, id)));
  expect(new Set(colors).size).toBe(4);
  expect(await markColor(page, "dot-unknown")).toBe("rgba(0, 0, 0, 0)");
  expect(await page.getByTestId("dot-unknown").locator(".statusdot-mark").evaluate((el) => getComputedStyle(el, "::before").borderTopStyle)).toBe("solid");
  // A dot without visible text reads its status word.
  await expect(page.locator('[data-testid="shapes"] .statusdot').first()).toHaveText("정상");
  await expect(page.getByTestId("dot-live")).toHaveText("실시간 결제 장애");
});

test("shapes: each status its own form (triangle, square, diamond, rings)", async ({ page }) => {
  const forms = await page.locator('[data-testid="shapes"] .statusdot-mark').evaluateAll((els) => els.map((el) => {
    const s = getComputedStyle(el, "::before");
    return `${s.clipPath}|${s.borderRadius}|${s.borderTopStyle}|${s.backgroundColor === "rgba(0, 0, 0, 0)"}`;
  }));
  expect(new Set(forms).size).toBe(forms.length); // circle, triangle, square, diamond, dashed ring, ring
  await expect(page.locator('[data-testid="icons"] .statusdot-mark svg')).toHaveCount(5);
});

test("size sm is Badge's dot", async ({ page }) => {
  const dot = await page.getByTestId("dot-sm").locator(".statusdot-mark").boundingBox();
  const badge = await page.getByTestId("badge-dot").evaluate((el) => { const s = getComputedStyle(el, "::before"); return { w: parseFloat(s.width), h: parseFloat(s.height) }; });
  expect(dot!.width).toBeCloseTo(badge.w, 0);
  expect(dot!.height).toBeCloseTo(badge.h, 0);
});

test("pulse runs; reduced motion stops it", async ({ page }) => {
  const running = () => page.getByTestId("dot-live").evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length);
  expect(await running()).toBeGreaterThan(0);
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await expect.poll(running).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => delete document.documentElement.dataset.motion);
  await go(page);
  // No pulse at all (not a run of 0.01 ms that shows its first keyframe until it plays), right from the first read.
  expect(await page.getByTestId("dot-live").evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  const opacity = await page.getByTestId("dot-live").locator(".statusdot-mark").evaluate((el) => getComputedStyle(el, "::after").opacity);
  expect(opacity).toBe("0");
});

test("forced colours: dots become shapes in the text colour", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const clip = await page.getByTestId("dot-degraded").locator(".statusdot-mark").evaluate((el) => getComputedStyle(el, "::before").clipPath);
  expect(clip).toContain("polygon");
});

test("strip: the summary follows the worst status and how many share it", async ({ page }) => {
  const summary = page.locator('[data-testid="strip"] .statusstrip-summary');
  await expect(summary).toHaveText("모든 시스템 정상");
  await expect(summary).toHaveJSProperty("tagName", "H3");
  await page.getByTestId("break-webhook").click();
  await expect(summary).toHaveText("1개 서비스 성능 저하");
  await page.getByTestId("break-login").click();
  await expect(summary).toHaveText("1개 서비스 장애");
  await expect(page.getByTestId("strip")).toHaveAttribute("data-status", "outage");
  await expect(page.locator('[data-testid="strip"] .statusstrip-service').nth(1).locator(".statusstrip-state")).toHaveText("성능 저하");
});

test("uptime cells: one Tab stop, arrows move, the tooltip names the day over its cell", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const group = page.locator('[data-testid="strip"] .statusstrip-cells').first();
  await expect(group).toHaveAttribute("role", "group");
  await expect(group).toHaveAttribute("aria-label", "결제 API, 지난 90일 업타임");
  const cells = group.locator(".statusstrip-cell");
  await expect(cells).toHaveCount(90);
  await expect(cells.nth(89)).toHaveAttribute("tabindex", "0");
  await expect(cells.nth(89)).toHaveAttribute("aria-label", "12월 14일: 업타임 100%");
  await expect(cells.nth(71)).toHaveAttribute("data-status", "partial-outage");
  await expect(cells.nth(71)).toHaveAttribute("aria-label", "11월 26일: 업타임 97.50%, 사건 1건");
  await cells.nth(89).focus();
  await page.keyboard.press("Home");
  await expect(cells.nth(0)).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await expect(cells.nth(3)).toBeFocused();
  const tip = page.locator('[data-testid="strip"] .statusstrip-tip').first();
  await expect(tip).toHaveText("9월 19일: 업타임 100%");
  await expect(tip).toBeVisible();
  const [t, c] = await Promise.all([tip.boundingBox(), cells.nth(3).boundingBox()]);
  expect(t!.y + t!.height).toBeLessThanOrEqual(c!.y);
  expect(t!.x).toBeGreaterThanOrEqual((await group.boundingBox())!.x - 1); // kept inside the row at the edge
  // Tab leaves the row.
  await page.keyboard.press("Tab");
  await expect(tip).toBeHidden();
  // The pointer shows it too.
  await cells.nth(71).hover();
  await expect(tip).toHaveText(/사건 1건/);
  await expect(page.locator('[data-testid="strip"] .statusstrip-uptime').first()).toHaveText("업타임 99.96%");
});

test("narrow (its own width): the services fold under the summary behind a toggle", async ({ page }) => {
  const toggle = page.locator('[data-testid="strip"] .statusstrip-toggle');
  await expect(toggle).toBeHidden();
  await page.getByTestId("strip-width").getByText("360px").click();
  await expect(toggle).toBeVisible();
  await expect(page.locator('[data-testid="strip"] .statusstrip-services')).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('[data-testid="strip"] .statusstrip-services')).toBeVisible();
});

test("hourly strip and right to left: cells run from the right, → moves toward the past", async ({ page }) => {
  await expect(page.locator('[data-testid="hourly"] .statusstrip-axis')).toContainText("지금");
  await go(page, "?dir=rtl");
  const cells = page.locator('[data-testid="strip"] .statusstrip-cells').first().locator(".statusstrip-cell");
  const [first, last] = await Promise.all([cells.nth(0).boundingBox(), cells.nth(89).boundingBox()]);
  expect(first!.x).toBeGreaterThan(last!.x);
  await cells.nth(89).focus();
  await page.keyboard.press("ArrowRight");
  await expect(cells.nth(88)).toBeFocused();
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="strip-width"] button').first().click();
  await page.locator('[data-testid="strip"] .statusstrip-toggle').click();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
