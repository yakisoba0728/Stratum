import { test, expect, type Page, settled, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

// Gantt (playground/pages/gantt.tsx): the week of Monday 14 December 2026 (UTC), now at 15:00. Real keys and pointer:
// moving between bars, the tooltip, previous/next/zoom, dragging the background, Ctrl+wheel, sticky headers, RTL, axe.

test.describe.configure({ mode: "default" });

test.beforeEach(async ({ page }) => {
  await page.goto("/#gantt");
  await page.evaluate(() => document.fonts.ready);
});

const schedule = (page: Page) => page.getByTestId("schedule");
const body = (page: Page) => page.getByRole("group", { name: "주간 점검 일정" });
const bar = (page: Page, name: RegExp, id = "schedule") => page.getByTestId(id).getByRole("button", { name });
const tip = (page: Page, id = "schedule") => page.getByTestId(id).locator(".gantt-tooltip");
const rangeText = (page: Page) => page.getByTestId("range-text");
/** A week title: ICU puts spaces round the tilde in some builds ("13일~19일" / "13일 ~ 19일"), so either, exactly. */
const week = (from: string, to: string) => new RegExp(`^${from} ?~ ?${to}$`);
/** The start shown in the range text ("12월 13일 23:56", or "12월 14일" at midnight), as epoch ms in UTC (2026). */
const shownStart = (text: string) => {
  const m = /^(\d+)월 (\d+)일(?: (\d+):(\d+))?/.exec(text)!;
  return Date.UTC(2026, Number(m[1]) - 1, Number(m[2]), Number(m[3] ?? 0), Number(m[4] ?? 0));
};

test("the week from Sunday, with day headers, the now line and the hatched windows @cross", async ({ page }) => {
  await expect(schedule(page).locator(".gantt-title")).toHaveText(week("2026년 12월 13일", "19일"));
  await expect(schedule(page).locator(".gantt-cell-label")).toHaveCount(7);
  await expect(schedule(page).locator(".gantt-cell-label").first()).toHaveText("12월 13일 (일)");
  await expect(schedule(page).locator(".gantt-now-label")).toHaveText("지금");
  // The now line sits at Monday 15:00: 39 of 168 hours in.
  const [line, scale] = await Promise.all([schedule(page).locator(".gantt-now").boundingBox(), schedule(page).locator(".gantt-scale").boundingBox()]);
  expect((line!.x + 1 - scale!.x) / scale!.width).toBeCloseTo(39 / 168, 2);
  // Maintenance is hatched (a gradient, not a flat colour) and carries a wrench and its word.
  const maint = bar(page, /^정기 점검/);
  await expect(maint).toHaveAttribute("data-kind", "maintenance");
  expect(await maint.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("repeating-linear-gradient");
  await expect(maint.locator(".gantt-icon")).toBeVisible();
  await expect(maint).toHaveAccessibleName(/점검/);
  await expect(schedule(page).locator(".gantt-window-label")).toContainText("네트워크 점검");
  await expect(body(page)).toHaveAccessibleDescription(/점검: 네트워크 점검, 12월 16일 01:00–03:00/);
});

test("tab lands on one bar; arrows move along a row and across rows; the tooltip follows @cross", async ({ page }) => {
  await schedule(page).getByRole("button", { name: "확대" }).focus();
  await page.keyboard.press("Tab");
  const focused = page.locator(":focus");
  await expect(focused).toHaveClass(/gantt-item/);
  // Only one bar is in the tab order.
  expect(await schedule(page).locator('.gantt-item[tabindex="0"]').count()).toBe(1);
  await expect(tip(page)).toBeVisible();
  await page.keyboard.press("Control+Home");
  await expect(bar(page, /^정기 점검/)).toBeFocused();
  await expect(tip(page)).toContainText("정기 점검");
  await expect(tip(page)).toContainText("VACUUM");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(":focus")).toHaveAccessibleName(/^백업/);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(":focus")).toHaveAccessibleName(/^백업, 12월 14일/);
  await page.keyboard.press("ArrowDown");
  await expect(bar(page, /^v2.4 배포/)).toBeFocused();
  await expect(tip(page)).toContainText("진행 60%");
  await page.keyboard.press("End");
  await expect(bar(page, /^부하 시험/)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("picked")).toHaveText("부하 시험 (loadtest)");
  await page.keyboard.press("Escape");
  await expect(tip(page)).toBeHidden();
});

test("previous / today / next and PageUp/PageDown move a week; + and − zoom, focus stays in the chart @cross", async ({ page }) => {
  const start = await rangeText(page).textContent();
  await schedule(page).getByRole("button", { name: "다음 기간" }).click();
  await expect(schedule(page).locator(".gantt-title")).toHaveText(week("2026년 12월 20일", "26일"));
  await expect(rangeText(page)).not.toHaveText(start!);
  await expect(schedule(page).locator(".gantt-sr[aria-live]")).toHaveText(week("표시 기간: 2026년 12월 20일", "26일"));
  await schedule(page).getByRole("button", { name: "오늘" }).click();
  await expect(schedule(page).locator(".gantt-title")).toHaveText(week("2026년 12월 13일", "19일"));
  await bar(page, /^v2.4 배포/).focus();
  await page.keyboard.press("PageUp");
  await expect(schedule(page).locator(".gantt-title")).toHaveText(week("2026년 12월 6일", "12일"));
  // The focused bar left the span: focus stays inside the schedule.
  expect(await schedule(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("PageDown");
  await expect(schedule(page).locator(".gantt-title")).toHaveText(week("2026년 12월 13일", "19일"));
  await bar(page, /^v2.4 배포/).focus();
  await page.keyboard.press("+");
  await expect(rangeText(page)).toContainText("12월 14일"); // 3.5 days around the bar's middle
  await page.keyboard.press("-");
  await page.keyboard.press("-");
  expect(await schedule(page).locator(".gantt-cell").count()).toBeGreaterThan(7);
});

test("bars glide to their new place when the span moves", async ({ page }) => {
  await stretch(page);
  const b = '[data-testid="schedule"] .gantt-item[data-id="deploy"]';
  const x = () => page.locator(b).evaluate((el) => el.getBoundingClientRect().left);
  const before = await x();
  await schedule(page).getByRole("button", { name: "확대" }).click();
  const xs = await scrub(page, b, 8, x);
  await release(page);
  await settled(page);
  const after = await x();
  // Monotone from the old place to the new one, through places in between.
  expect(xs.some((v) => Math.abs(v - before) > 2 && Math.abs(v - after) > 2)).toBe(true);
  const dir = Math.sign(after - before);
  for (let i = 1; i < xs.length; i++) expect((xs[i]! - xs[i - 1]!) * dir).toBeGreaterThanOrEqual(-0.5);
});

test("with reduced motion, moving the span snaps @cross", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await schedule(page).getByRole("button", { name: "다음 기간" }).click();
  expect(await page.locator('[data-testid="schedule"] .gantt-item').evaluateAll((els) => els.flatMap((el) => el.getAnimations()).length)).toBe(0);
});

test("dragging the background pans; Ctrl+wheel zooms around the pointer @cross", async ({ page }) => {
  const scale = (await schedule(page).locator(".gantt-scale").boundingBox())!;
  const row = (await schedule(page).getByRole("group", { name: "웹 프론트" }).boundingBox())!;
  const y = row.y + row.height - 3; // below the bars, on the background
  const title = schedule(page).locator(".gantt-title");
  // About one day to the left, in whole pixels: Firefox and WebKit round mouse positions, so the expected shift is
  // worked out from the pixels actually sent (a day is ~100px, a pixel ~14 minutes).
  const x0 = Math.round(scale.x + scale.width * 0.6), x1 = Math.round(x0 - scale.width / 7);
  await page.mouse.move(x0, y);
  await page.mouse.down();
  await page.mouse.move(x1, y, { steps: 6 });
  await page.mouse.up();
  await expect(title).not.toHaveText(week("2026년 12월 13일", "19일"));
  // The chart turns pixels into time by the scale's clientWidth (whole pixels), so the expectation does too.
  const w = await schedule(page).locator(".gantt-scale").evaluate((el) => el.clientWidth);
  const expected = Date.UTC(2026, 11, 13) + ((x0 - x1) / w) * 7 * 864e5;
  // The range text shows minutes: the start is the pixels' time to the minute.
  await expect.poll(async () => Math.abs(shownStart((await rangeText(page).textContent())!) - expected)).toBeLessThanOrEqual(60_000);
  // Zoom in around Wednesday noon: it stays under the pointer.
  await schedule(page).getByRole("button", { name: "오늘" }).click();
  const at = scale.x + scale.width * (3.5 / 7);
  await page.mouse.move(at, y);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -300);
  await page.keyboard.up("Control");
  await expect(rangeText(page)).not.toContainText("12월 13일 00:00");
  const cells = await schedule(page).locator(".gantt-cell").count();
  expect(cells).toBeLessThanOrEqual(5);
});

test("hovering a bar shows its tooltip; clicking calls onItemClick @cross", async ({ page }) => {
  await bar(page, /^색인 다시 만들기/).hover();
  await expect(tip(page)).toBeVisible();
  await expect(tip(page)).toContainText("검색");
  await expect(tip(page)).toContainText("진행 10%");
  await bar(page, /^연말 기획전 공개/).click();
  await expect(page.getByTestId("picked")).toHaveText("연말 기획전 공개 (launch)");
  await expect(bar(page, /^연말 기획전 공개/)).toHaveAccessibleName(/이정표/);
});

test("a day view: hour ticks, the now line, a whole day in the title @cross", async ({ page }) => {
  const today = page.getByTestId("today");
  await expect(today.locator(".gantt-title")).toHaveText("2026년 12월 14일");
  const ticks = await today.locator(".gantt-tick").allTextContents();
  expect(ticks).toEqual(expect.arrayContaining(["06:00", "12:00", "18:00"]));
  await today.getByRole("button", { name: "다음 기간" }).click();
  await expect(today.locator(".gantt-title")).toHaveText("2026년 12월 15일");
  await expect(today.locator(".gantt-now")).toHaveCount(0);
});

test("thirty rows scroll under a fixed header, with the row names fixed sideways @cross", async ({ page }) => {
  const fleet = page.getByTestId("fleet");
  const scroll = fleet.locator(".gantt-scroll");
  const head = fleet.locator(".gantt-header");
  const before = (await head.boundingBox())!;
  await scroll.evaluate((el) => el.scrollTo({ top: 400 }));
  expect((await head.boundingBox())!.y).toBeCloseTo(before.y, 0);
  // The week starts on Monday here (weekStartsOn={1}).
  await expect(fleet.locator(".gantt-cell-label").first()).toHaveText("12월 14일 (월)");
  // Phone width: the timeline scrolls sideways, the names stay.
  await page.setViewportSize({ width: 390, height: 900 });
  await settled(page);
  const name = fleet.locator(".gantt-row-head").first();
  const x0 = (await name.boundingBox())!.x;
  await scroll.evaluate((el) => el.scrollTo({ left: 300 }));
  expect((await name.boundingBox())!.x).toBeCloseTo(x0, 0);
  // Keyboard into a bar far down scrolls it into view.
  await fleet.getByRole("button").filter({ hasText: "커널 패치" }).first().focus();
  await page.keyboard.press("Control+End");
  const [f, s] = await Promise.all([page.locator(":focus").boundingBox(), scroll.boundingBox()]);
  expect(f!.y + f!.height).toBeLessThanOrEqual(s!.y + s!.height + 1);
});

test("right to left: time runs from the right; ArrowLeft moves forward @cross", async ({ page }) => {
  const rtl = page.getByTestId("rtl");
  const [first, last] = await Promise.all([rtl.locator(".gantt-cell").first().boundingBox(), rtl.locator(".gantt-cell").last().boundingBox()]);
  expect(first!.x).toBeGreaterThan(last!.x);
  const deploy = rtl.getByRole("button", { name: /^v2.4 배포/ });
  await deploy.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(rtl.getByRole("button", { name: /^부하 시험/ })).toBeFocused();
});

test("forced colours: bars keep a border and maintenance keeps its hatch @cross", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const maint = bar(page, /^정기 점검/);
  expect(await maint.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("repeating-linear-gradient");
  expect(await bar(page, /^v2.4 배포/).evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("solid");
});

test("no axe violations, with a bar focused and its tooltip up @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await bar(page, /^v2.4 배포/).focus();
  await expect(tip(page)).toBeVisible();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
