import { test, expect, type Locator, type Page, settled } from "./fixtures";
import AxeBuilder from "./axe";

// Scheduler (playground/pages/scheduler.tsx). The team calendar has a fixed now (Monday 2026-12-14 10:20), so its days
// and lines hold still: month lanes and "+N", picking days and times by drag and keyboard, moving and stretching events
// with the mouse and Alt+arrows, overlap and the current-time line in the week, the phone layout, axe.

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  // Tall enough that a month and the time grid's working hours are on screen for the mouse.
  await page.setViewportSize({ width: 1280, height: 1200 });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#scheduler");
  await page.evaluate(() => document.fonts.ready);
});
test.afterEach(() => expect(errors).toEqual([]));

const team = (page: Page) => page.getByTestId("scheduler");
const log = (page: Page) => page.getByTestId("log");
const day = (page: Page, d: string) => team(page).locator(`.scheduler-month [data-cell][data-day="${d}"]`);
const slot = (page: Page, d: string, k: number) => team(page).locator(`.scheduler-time [data-cell][data-day="${d}"][data-slot="${k}"]`);
const event = (page: Page, id: string) => team(page).locator(`.scheduler-event[data-event-id="${id}"]`).first();
const view = (page: Page, name: string) => team(page).locator(".scheduler-actions button", { hasText: new RegExp(`^${name}$`) });
const centre = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, box: b };
};
/** Presses at `from`, moves to `to` in steps (past the drag threshold), releases. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + (to.x - from.x) / 3, from.y + (to.y - from.y) / 3, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
}

test("month: six weeks from Sunday, multi-day bars across their days, '+N' opens the day's events", async ({ page }) => {
  await expect(team(page).locator(".scheduler-title")).toHaveText("2026년 12월");
  await expect(team(page).locator(".scheduler-month [data-cell]")).toHaveCount(42);
  await expect(team(page).locator(".scheduler-month [data-cell]").first()).toHaveAttribute("data-day", "2026-11-29");
  await expect(day(page, "2026-12-14")).toHaveAttribute("aria-current", "date");
  // The trip bar starts on the 16th and reaches to the end of the 18th.
  const trip = await centre(event(page, "trip"));
  const d18 = await centre(day(page, "2026-12-18"));
  expect(trip.box.x + trip.box.width).toBeGreaterThan(d18.box.x + d18.box.width - 8);
  // The year-end break starts on a Saturday and runs into the next week: a piece in each week's row, the first open at
  // its end, the second at its start and reaching into January.
  const holiday = team(page).locator('.scheduler-event[data-event-id="holiday"]');
  await expect(holiday).toHaveCount(2);
  await expect(day(page, "2026-12-26").locator('[data-event-id="holiday"]')).toHaveAttribute("data-tail", "false");
  await expect(day(page, "2026-12-27").locator('[data-event-id="holiday"]')).toHaveAttribute("data-head", "false");
  const piece = (await holiday.nth(1).boundingBox())!;
  const jan2 = (await day(page, "2027-01-02").boundingBox())!;
  expect(piece.x + piece.width).toBeGreaterThan(jan2.x + jan2.width - 8);

  const more = day(page, "2026-12-14").locator(".scheduler-more");
  await expect(more).toHaveText("+2개");
  await more.click();
  const panel = page.locator(".scheduler-more-panel");
  await expect.poll(() => panel.evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await expect(panel.locator(".scheduler-event")).toHaveCount(5);
  await expect(panel.locator(".scheduler-event").first()).toBeFocused();
  await panel.getByRole("button", { name: /코드 리뷰/ }).click();
  await expect(log(page)).toHaveText("열기: 코드 리뷰");
  await expect.poll(() => panel.evaluate((el) => el.matches(":popover-open"))).toBe(false);
});

test("month: dragging over empty days picks them; dragging an event moves it by days", async ({ page }) => {
  await drag(page, await centre(day(page, "2026-12-21")), await centre(day(page, "2026-12-23")));
  await expect(log(page)).toHaveText("만듦: 2026-12-21~2026-12-23");
  await expect(event(page, "new-1")).toHaveText(/새 일정 1/);
  await expect(event(page, "new-1")).toHaveAttribute("style", /--span: 3/);

  const one = await centre(event(page, "one"));
  const d16 = await centre(day(page, "2026-12-16"));
  await drag(page, one, { x: d16.x, y: one.y });
  await expect(log(page)).toHaveText("바꿈: 지민과 1:1 2026-12-15T14:00→2026-12-16T14:00 ~ 2026-12-16T14:30");
  await expect(day(page, "2026-12-16").locator('[data-event-id="one"]')).toHaveCount(1);
  // A bar is stretched by its end.
  const trip = (await event(page, "trip").boundingBox())!;
  const d19 = await centre(day(page, "2026-12-19"));
  await drag(page, { x: trip.x + trip.width - 2, y: trip.y + trip.height / 2 }, { x: d19.x, y: trip.y + trip.height / 2 });
  await expect(log(page)).toHaveText("바꿈: 부산 출장 2026-12-16→2026-12-16 ~ 2026-12-19");
});

test("month keyboard: arrows, Enter picks the day, Tab reaches its events, Alt+→ moves one and the focus follows @cross", async ({ page }) => {
  await day(page, "2026-12-14").focus();
  await page.keyboard.press("ArrowRight");
  await expect(day(page, "2026-12-15")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(log(page)).toHaveText("만듦: 2026-12-15");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAttribute("data-event-id", "settle");
  await page.keyboard.press("Alt+ArrowRight");
  await expect(log(page)).toHaveText("바꿈: 결제 정산 마감 2026-12-15→2026-12-16 ~ 2026-12-16");
  await expect(page.locator(":focus")).toHaveAttribute("data-event-id", "settle");
  await expect(day(page, "2026-12-16").locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(day(page, "2026-12-15")).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect(team(page).locator(".scheduler-title")).toHaveText("2027년 1월");
  await expect(day(page, "2027-01-15")).toBeFocused();
});

test("week: overlapping events side by side, the current-time line on today, a dragged range of times", async ({ page }) => {
  await view(page, "주").click();
  // ICU versions differ on the spaces around the range's dash ("13일~19일", "13일 ~ 19일").
  await expect(team(page).locator(".scheduler-title")).toHaveText(/^2026년 12월 13일 ?~ ?19일$/);
  const standup = (await event(page, "standup").boundingBox())!;
  const review = (await event(page, "design").boundingBox())!;
  expect(review.x).toBeGreaterThanOrEqual(standup.x + standup.width - 1);
  expect(Math.round(review.y - standup.y)).toBe(12); // 15 minutes of a 48px hour
  // 10:20 is 20 minutes into the 10:00 row.
  const line = team(page).locator(".scheduler-now");
  await expect(line).toHaveCount(1);
  const row = (await slot(page, "2026-12-14", 20).boundingBox())!;
  expect(Math.round((await line.boundingBox())!.y - row.y)).toBeGreaterThanOrEqual(15);
  expect(Math.round((await line.boundingBox())!.y - row.y)).toBeLessThanOrEqual(17);

  await drag(page, await centre(slot(page, "2026-12-16", 28)), await centre(slot(page, "2026-12-16", 30)));
  await expect(log(page)).toHaveText("만듦: 2026-12-16T14:00~15:30");
  await expect(slot(page, "2026-12-16", 28).locator(".scheduler-event")).toHaveText(/새 일정 1/);
});

test("week: an event dragged an hour later and stretched by its bottom edge snap to 15 minutes", async ({ page }) => {
  await view(page, "주").click();
  const code = await centre(event(page, "code"));
  await drag(page, code, { x: code.x, y: code.y + 48 + 5 });
  await expect(log(page)).toHaveText("바꿈: 코드 리뷰 2026-12-14T16:30→2026-12-14T17:30 ~ 2026-12-14T18:00");

  const onboard = (await event(page, "onboard").boundingBox())!;
  const edge = { x: onboard.x + onboard.width / 2, y: onboard.y + onboard.height - 2 };
  await drag(page, edge, { x: edge.x, y: edge.y + 24 + 3 });
  await expect(log(page)).toHaveText("바꿈: 신규 입사자 온보딩 2026-12-17T10:00→2026-12-17T10:00 ~ 2026-12-17T12:30");

  // Locked (editable: false): it stays, and a click opens it.
  const backup = await centre(event(page, "backup"));
  await drag(page, backup, { x: backup.x, y: backup.y + 60 });
  await expect(log(page)).not.toHaveText(/파일 백업 점검 2026/);
  await event(page, "backup").click();
  await expect(log(page)).toHaveText("열기: 파일 백업 점검");
});

test("week keyboard: ↓ by slot, Shift+↓ and Enter pick a time, Alt+↓ moves an event 15 minutes @cross", async ({ page }) => {
  await view(page, "주").click();
  const start = team(page).locator(".scheduler-time [data-cell][tabindex='0']");
  await expect(start).toHaveAttribute("data-slot", "16");
  await expect(start).toHaveAttribute("data-day", "2026-12-14");
  await start.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Enter");
  await expect(log(page)).toHaveText("만듦: 2026-12-14T08:30~09:30");
  // The day's events in time order: the one just made (8:30), then the standup.
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAttribute("data-event-id", "new-1");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAttribute("data-event-id", "standup");
  await page.keyboard.press("Alt+ArrowDown");
  await expect(log(page)).toHaveText("바꿈: 스탠드업 2026-12-14T09:00→2026-12-14T09:15 ~ 2026-12-14T09:45");
  await expect(page.locator(":focus")).toHaveAttribute("data-event-id", "standup");
});

test("list and English: the week's days that have events, names and times in English", async ({ page }) => {
  const en = page.getByTestId("en");
  await expect(en.locator(".scheduler-title")).toHaveText(/^Dec 13\s–\s19, 2026$/);
  await expect(en.locator(".scheduler-list-day").first()).toHaveText("Monday, December 14");
  await expect(en.locator(".scheduler-list-day[aria-current=date]")).toHaveText("Monday, December 14");
  await expect(en.locator(".scheduler-event-list").first()).toContainText("9:00");
  await en.locator(".scheduler-actions button", { hasText: /^Month$/ }).click();
  await expect(en.locator(".scheduler-title")).toHaveText("December 2026");
  await expect(en.locator('.scheduler-more').first()).toHaveText("+3 more");
});

test("on a phone a week scrolls sideways under sticky hour labels @cross", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await view(page, "주").click();
  const scroller = team(page).locator(".scheduler-scroll");
  await expect(team(page)).toHaveAttribute("data-view", "week");
  expect(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  const label = team(page).locator('.scheduler-slot[data-row="20"] .scheduler-slot-label');
  const before = (await label.boundingBox())!.x;
  await scroller.evaluate((el) => (el.scrollLeft = 200));
  expect(Math.round((await label.boundingBox())!.x)).toBe(Math.round(before));
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("axe: no violations in the month with '+N' open, the week, and the list @chromium", async ({ page }) => {
  await page.locator('[data-testid="scheduler"] [data-day="2026-12-14"] .scheduler-more').click();
  await expect.poll(() => page.locator(".scheduler-more-panel").evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await page.locator('[data-testid="scheduler"] .scheduler-actions button', { hasText: /^주$/ }).click();
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
