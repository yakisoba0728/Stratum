import { test, expect, type Locator, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

// Not page.clock: faking time makes WebKit report stale WAAPI values. Days that depend on today are computed in the page.
let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#datepicker");
  await page.evaluate(() => document.fonts.ready);
});

test.afterEach(() => expect(errors).toEqual([]));

const card = (page: Page, id: string) => page.getByTestId(id);
const title = (scope: Locator) => scope.locator(".calendar-title");
const focusedDay = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.day ?? null);
const panel = (page: Page) => page.locator(".datepicker-panel").first();
const isOpen = (l: Locator) => l.evaluate((el) => el.matches(":popover-open"));
/** Today plus `n` days in the page's local time, as YYYY-MM-DD. */
const fromToday = (page: Page, n = 0) => page.evaluate((n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}, n);

/** Each month body's translate-x, opacity and own animations (not its cells'), as painted now. */
const bodies = (scope: Locator) => scope.locator("tbody").evaluateAll((els) => els.map((el) => {
  const cs = getComputedStyle(el);
  return { x: parseFloat(cs.translate.split(" ")[0]!) || 0, o: parseFloat(cs.opacity), anims: el.getAnimations().length };
}));
const slide = async (scope: Locator) => (await bodies(scope))[0]!;

test("Calendar: arrows, Home/End and PageUp/PageDown move one tab stop, across months", async ({ page }) => {
  const single = card(page, "single");
  await single.locator('[data-day="2026-11-23"]').click();
  expect(await focusedDay(page)).toBe("2026-11-23");
  await page.keyboard.press("ArrowRight");
  expect(await focusedDay(page)).toBe("2026-11-24");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(await focusedDay(page)).toBe("2026-12-08");
  await expect(title(single)).toHaveText("2026년 12월");
  await page.keyboard.press("Home");
  expect(await focusedDay(page)).toBe("2026-12-06");
  await page.keyboard.press("End");
  expect(await focusedDay(page)).toBe("2026-12-12");
  await page.keyboard.press("PageUp");
  await page.keyboard.press("PageUp");
  expect(await focusedDay(page)).toBe("2026-10-12");
  await page.keyboard.press("Shift+PageDown");
  await expect(title(single)).toHaveText("2027년 10월");
  await page.keyboard.press("Enter");
  await expect(single).toContainText("선택: 2027-10-12");
  // One tab stop, and it is the focused day.
  expect(await single.locator(".calendar-day[tabindex='0']").count()).toBe(1);
  // en-GB: Monday first, English names.
  await expect(card(page, "en").getByRole("columnheader").first()).toHaveText("Mon");
  await expect(title(card(page, "en"))).toHaveText("November 2026");
});

test("Calendar: the new month slides in from the side it came from, never stacking", async ({ page }) => {
  const single = card(page, "single");
  const next = single.getByRole("button", { name: "다음 달" });
  const prev = single.getByRole("button", { name: "이전 달" });
  const body = '[data-testid="single"] tbody';

  await stretch(page);
  await next.click();
  const forward = await scrub(page, body, 12, () => slide(single));
  await release(page);
  const moving = forward.filter((s) => s.x !== 0);
  expect(moving.length, JSON.stringify(forward)).toBeGreaterThan(3);
  expect(moving[0]!.x).toBeGreaterThan(0); // from the right
  expect(moving.some((s) => s.x > 2 && s.x < 30 && s.o > 0 && s.o < 1), JSON.stringify(forward)).toBe(true); // a real middle frame
  for (let i = 1; i < moving.length; i++) expect(moving[i]!.x, JSON.stringify(forward)).toBeLessThanOrEqual(moving[i - 1]!.x + 0.5); // eases in, one way
  await expect.poll(() => single.locator("tbody").evaluate((el) => getComputedStyle(el).translate)).toBe("none"); // lands still
  await expect(title(single)).toHaveText("2026년 12월");

  await stretch(page);
  await prev.click();
  await seek(page, 0.1, body); // one early moment is enough for the side (WebKit's CI frames are slow)
  const back = await slide(single);
  await release(page);
  expect(back.x, JSON.stringify(back)).toBeLessThan(0); // from the left

  // Rapid paging: one animation at a time, and the last month lands still.
  await stretch(page); // every slide is still running when the next click lands
  for (let i = 0; i < 5; i++) {
    await next.click({ delay: 0 });
    expect((await slide(single)).anims).toBeLessThanOrEqual(1);
  }
  // The last click's slide starts a frame or two later: still one.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect((await slide(single)).anims).toBeLessThanOrEqual(1);
  await seek(page, 1, body); // release() only finishes what a seek froze
  await release(page);
  await expect(title(single)).toHaveText("2027년 4월");
  await expect.poll(() => single.locator("tbody").evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(await single.locator("tbody").evaluate((el) => getComputedStyle(el).translate)).toBe("none");
});

test("Calendar: reduced motion switches months without travel", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const single = card(page, "single");
  await stretch(page); // a slide, if any, would surely still be running
  await single.getByRole("button", { name: "다음 달" }).click();
  await expect(title(single)).toHaveText("2026년 12월");
  expect(await slide(single)).toMatchObject({ x: 0, anims: 0 });
  await release(page);
});

test("Calendar: a range takes two picks and previews under the pointer", async ({ page }) => {
  const range = card(page, "range");
  await range.locator('[data-day="2026-12-08"]').click();
  await expect(range).toContainText("2026-12-08 → 끝 날짜를 고르세요");
  await range.locator('[data-day="2026-12-12"]').hover();
  await expect(range.locator("td[data-preview]")).toHaveCount(5);
  await range.locator('[data-day="2026-12-12"]').click();
  await expect(range).toContainText("2026-12-08 → 2026-12-12");
  await expect(range.locator('td[aria-selected="true"]')).toHaveCount(5);
  await expect(range.locator('td[data-range="middle"]')).toHaveCount(3);
});

test("Calendar: days outside min/max and disabled days can't be chosen but can be reached", async ({ page }) => {
  const limited = card(page, "limited");
  await expect(limited.getByRole("button", { name: "이전 달" })).toHaveAttribute("aria-disabled", "true");
  const sat = limited.locator('[data-day="2026-11-28"]');
  await expect(sat).toHaveAttribute("aria-disabled", "true");
  await sat.click({ force: true }); // aria-disabled: Playwright would wait for it to be enabled
  await expect(limited.locator('td[aria-selected="true"]')).toHaveCount(0);
  await limited.locator('[data-day="2026-11-27"]').click();
  await page.keyboard.press("ArrowRight");
  expect(await focusedDay(page)).toBe("2026-11-28");
  await page.keyboard.press("PageDown");
  expect(await focusedDay(page)).toBe("2026-12-20"); // clamped to max
  await expect(limited.getByRole("button", { name: "다음 달" })).toHaveAttribute("aria-disabled", "true");
});

test("DatePicker: opens on the day, picks with the keyboard, closes and returns focus @cross", async ({ page }) => {
  const form = page.getByTestId("form");
  const button = form.getByRole("button", { name: "달력 열기" }).first();
  await button.click();
  await expect.poll(() => isOpen(panel(page))).toBe(true);
  await expect(page.getByRole("dialog", { name: "날짜 선택" }).first()).toBeVisible();
  const today = await fromToday(page);
  await expect.poll(() => focusedDay(page)).toBe(today); // no value: today (the min here); focus lands a frame after the panel shows
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(panel(page))).toBe(false);
  const picked = await fromToday(page, 8);
  await expect(form.getByRole("textbox", { name: "결제 마감일" })).toHaveValue(picked);
  await expect(button).toBeFocused();

  // Alt+↓ from the input opens it too; Escape closes.
  await form.getByRole("textbox", { name: "결제 마감일" }).click();
  await page.keyboard.press("Alt+ArrowDown");
  await expect.poll(() => isOpen(panel(page))).toBe(true);
  await expect.poll(() => focusedDay(page)).toBe(picked);
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(panel(page))).toBe(false);
});

test("DatePicker: a browsed month stays put while the panel leaves, and the next open starts on the value @cross", async ({ page, browserName }) => {
  const small = page.getByTestId("form").getByRole("button", { name: "달력 열기" }).nth(2); // value 2026-12-01
  const p = page.locator(".datepicker-panel").nth(2);
  await small.click();
  await expect.poll(() => isOpen(p)).toBe(true);
  await page.keyboard.press("PageDown");
  await page.keyboard.press("PageDown");
  await expect(title(p)).toHaveText("2027년 2월");
  // ×60: in WebKit, which at times drops the exit transition, only the closing hold (a timer on the same tokens) keeps
  // the panel shown, and ×20 of it ran out before the last sample on a busy CI host.
  await stretch(page, 60);
  await page.keyboard.press("Escape");
  // Moments through the exit itself (closed but still shown), all on the browsed month. Not required to be moving in
  // WebKit: it at times drops the panel's exit transition (the closing hold still keeps it shown).
  const frames = [];
  for (const at of [0.25, 0.5, 0.75, 0.95]) {
    const moving = await seek(page, at, ".datepicker-panel");
    frames.push({ moving, ...(await p.evaluate((el) => ({ title: el.querySelector(".calendar-title")!.textContent!, open: el.matches(":popover-open"), shown: getComputedStyle(el).display !== "none" }))) });
  }
  await release(page);
  for (const f of frames) expect(f, JSON.stringify(frames)).toMatchObject({ title: "2027년 2월", open: false, shown: true });
  if (browserName !== "webkit") expect(frames.every((f) => f.moving > 0), JSON.stringify(frames)).toBe(true);
  await expect.poll(() => isOpen(p)).toBe(false);
  await small.click(); // at once: the next open starts on the value however soon it comes
  await expect.poll(() => isOpen(p)).toBe(true);
  await expect(title(p)).toHaveText("2026년 12월");
  await expect.poll(() => focusedDay(page)).toBe("2026-12-01"); // focus lands once the panel is shown, a frame later
});

test("DatePicker: the focused chosen day shows a ring inside its disc", async ({ page }) => {
  // Reached and opened with keys only: Firefox keeps a focus that began with a click invisible through later moves.
  await page.getByTestId("form").getByRole("button", { name: "달력 열기" }).nth(1).focus();
  await page.keyboard.press("Tab"); // the small picker's input, value 2026-12-01
  await page.keyboard.press("Alt+ArrowDown");
  await expect.poll(() => focusedDay(page)).toBe("2026-12-01");
  const shadow = () => page.evaluate(() => getComputedStyle(document.activeElement!).boxShadow);
  await expect.poll(shadow).toContain("inset");
  await page.keyboard.press("ArrowRight");
  await expect.poll(shadow).toBe("none"); // an unchosen day keeps the plain ring
});

test("DatePicker: the panel fades in (sampled mid-way), never back @cross", async ({ page }) => {
  const button = page.getByTestId("form").getByRole("button", { name: "달력 열기" }).first();
  const read = () => panel(page).evaluate((el) => parseFloat(getComputedStyle(el).opacity));
  await stretch(page);
  await button.click();
  const opacity = await scrub(page, ".datepicker-panel", 20, read);
  await release(page);
  await settled(page);
  opacity.push(await read());
  expect(opacity.some((o) => o > 0.05 && o < 0.95), JSON.stringify(opacity)).toBe(true);
  expect(opacity.at(-1)).toBe(1);
  for (let i = 1; i < opacity.length; i++) expect(opacity[i]!).toBeGreaterThanOrEqual(opacity[i - 1]! - 0.01);
});

test("DatePicker: typed text is checked, the Field shows the error, a valid form submits @cross", async ({ page }) => {
  const form = page.getByTestId("form");
  const due = form.getByRole("textbox", { name: "결제 마감일" });
  // The Field around an input (its error row is the alert).
  const errorOf = (input: Locator) => input.locator("xpath=ancestor::div[contains(concat(' ', @class, ' '), ' field ')][1]").getByRole("alert");
  await due.click();
  await page.keyboard.type("2026-02-30");
  await page.mouse.click(1000, 40); // leave the field
  await expect(due).toHaveAttribute("aria-invalid", "true");
  await expect(errorOf(due)).toHaveText("YYYY-MM-DD 형식의 날짜를 입력하세요.");
  await due.fill("");
  await due.pressSequentially(await fromToday(page, -1)); // before the min
  await page.mouse.click(1000, 40);
  await expect(errorOf(due)).toHaveText("선택할 수 없는 날짜입니다.");
  await due.fill("");
  const later = await fromToday(page, 30); // after the min, whatever today is
  await due.pressSequentially(later);
  await expect(due).not.toHaveAttribute("aria-invalid");

  const start = form.getByRole("textbox", { name: "숙소 예약 기간 체크인" });
  const end = form.getByRole("textbox", { name: "숙소 예약 기간 체크아웃" });
  await start.click();
  await page.keyboard.type("2030-12-24");
  await end.click();
  await page.keyboard.type("2030-12-20");
  await page.mouse.click(1000, 40);
  await expect(end).toHaveAttribute("aria-invalid", "true");
  await expect(start).not.toHaveAttribute("aria-invalid");
  await expect(errorOf(end)).toHaveText("끝 날짜가 시작 날짜보다 빠릅니다.");
  await end.fill("");
  await end.pressSequentially("2030-12-27");
  await form.getByRole("button", { name: "저장" }).click();
  await expect(page.getByTestId("sent")).toHaveText(`due=${later}&checkin=2030-12-24&checkout=2030-12-27`); // the stay has no min
});

test("DateRangePicker: two picks with the mouse fill both inputs and close @cross", async ({ page }) => {
  const form = page.getByTestId("form");
  await form.getByRole("button", { name: "달력 열기" }).nth(1).click();
  const p = page.locator(".datepicker-panel").nth(1);
  await expect.poll(() => isOpen(p)).toBe(true);
  await settled(page);
  const month = (await fromToday(page)).slice(0, 7); // empty value: this month
  await p.locator(`[data-day="${month}-10"]`).click();
  expect(await isOpen(p)).toBe(true);
  await p.locator(`[data-day="${month}-13"]`).hover();
  await expect(p.locator("td[data-preview]")).toHaveCount(4);
  await p.locator(`[data-day="${month}-13"]`).click();
  await expect.poll(() => isOpen(p)).toBe(false);
  await expect(form.getByRole("textbox", { name: "숙소 예약 기간 체크인" })).toHaveValue(`${month}-10`);
  await expect(form.getByRole("textbox", { name: "숙소 예약 기간 체크아웃" })).toHaveValue(`${month}-13`);
});

test("DatePicker: on a phone the calendar is a bottom sheet with large days @cross", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  // A CSS locator: a name lookup (getByRole/getByLabel) before axe crashes Firefox (see CONVENTIONS.md).
  await page.locator('[data-testid="form"] button[aria-label="달력 열기"]').first().click();
  await expect.poll(() => isOpen(panel(page))).toBe(true);
  await settled(page);
  const box = (await panel(page).boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(780);
  expect(Math.round(box.width)).toBe(390);
  const day = (await panel(page).locator(".calendar-day").first().boundingBox())!;
  expect(day.width).toBeGreaterThanOrEqual(44);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("axe: no violations, with a picker open and a range chosen @chromium", async ({ page }) => {
  await card(page, "range").locator('[data-day="2026-12-08"]').click();
  await page.getByTestId("form").getByRole("button", { name: "달력 열기" }).first().click();
  await expect.poll(() => isOpen(panel(page))).toBe(true);
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("months={2}: the arrows cross between the two months without paging; leaving them slides both in", async ({ page: p }) => {
  const two = card(p, "two");
  await expect(two.locator(".calendar-title")).toHaveText(["2026년 12월", "2027년 1월"]);
  await expect(two.getByRole("grid")).toHaveCount(2);
  await two.locator('[data-day="2026-12-31"]').focus();
  await stretch(p); // a slide, if any, would surely still be running when read
  for (const [i, key] of ["ArrowRight", "ArrowLeft", "ArrowRight"].entries()) {
    await p.keyboard.press(key);
    if (i === 0) expect(await focusedDay(p)).toBe("2027-01-01");
    const still = await bodies(two);
    expect(still.every((b) => b.x === 0 && b.anims === 0), JSON.stringify(still)).toBe(true);
  }
  await expect(two.locator(".calendar-title")).toHaveText(["2026년 12월", "2027년 1월"]);
  expect(await two.locator(".calendar-day[tabindex='0']").count()).toBe(1);
  // Past the second month: the view pages once, both months coming in from the right.
  await p.keyboard.press("PageDown");
  const paging = await scrub(p, '[data-testid="two"] tbody', 12, async () => (await bodies(two)).map((b) => b.x));
  await release(p);
  expect(await focusedDay(p)).toBe("2027-02-01");
  await expect(two.locator(".calendar-title")).toHaveText(["2027년 1월", "2027년 2월"]);
  const moving = paging.filter(([a, b]) => a !== 0 || b !== 0);
  expect(moving.length, JSON.stringify(paging)).toBeGreaterThan(2);
  expect(moving.every(([a, b]) => a! > 0 && b! > 0 && Math.abs(a! - b!) < 0.5), JSON.stringify(paging)).toBe(true);
  await expect.poll(() => two.locator("tbody").evaluateAll((els) => els.map((e) => getComputedStyle(e).translate))).toEqual(["none", "none"]);
  // The buttons page the whole view.
  await two.getByRole("button", { name: "이전 달" }).click();
  await expect(two.locator(".calendar-title")).toHaveText(["2026년 12월", "2027년 1월"]);
  // A range across the two months: pick, preview, pick.
  await two.locator('[data-day="2026-12-30"]').click();
  await two.locator('[data-day="2027-01-02"]').hover();
  await expect(two.locator("td[data-preview]")).toHaveCount(4);
  await two.locator('[data-day="2027-01-02"]').click();
  await expect(two).toContainText("2026-12-30 → 2027-01-02");
});

test("DateRangePicker presets: reached with the keyboard, pick a whole range, close and return focus @cross", async ({ page, browserName }) => {
  const report = page.getByTestId("report");
  const button = report.getByRole("button", { name: "달력 열기" });
  const p = page.locator(".datepicker-panel").nth(3);
  await report.scrollIntoViewIfNeeded();
  await button.click();
  await expect.poll(() => isOpen(p)).toBe(true);
  await expect(p.locator(".calendar-grid")).toHaveCount(2);
  const today = await fromToday(page);
  await expect.poll(() => focusedDay(page)).toBe(today); // max is today: it shows in the second month, nothing after it
  await expect(p.locator(".calendar-title").last()).toHaveText(new RegExp(`${Number(today.slice(5, 7))}월$`));
  await expect(p.locator(".datepicker-preset").last()).toBeDisabled(); // before min
  for (let i = 0; i < 12; i++) {
    if ((await page.evaluate(() => document.activeElement?.textContent)) === "최근 7일") break;
    await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab"); // WebKit tabs to buttons with Option
  }
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("최근 7일");
  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(p)).toBe(false);
  const week = await fromToday(page, -6);
  await expect(page.getByTestId("report-value")).toHaveText(`${week} ~ ${today}`);
  await expect(report.getByRole("textbox", { name: "보고서 기간 시작" })).toHaveValue(week);
  await expect(button).toBeFocused();
  // Reopened at once: on the chosen range.
  await button.click();
  await expect.poll(() => focusedDay(page)).toBe(today);
});

test("months={2} on a phone: one month, presets in a row above it; no axe violations @chromium", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const report = page.getByTestId("report");
  await report.scrollIntoViewIfNeeded();
  await report.getByRole("button", { name: "달력 열기" }).click();
  const p = page.locator(".datepicker-panel").nth(3);
  await expect.poll(() => isOpen(p)).toBe(true);
  await settled(page);
  await expect(p.locator(".calendar-grid")).toHaveCount(1);
  await expect(card(page, "two").locator(".calendar-grid")).toHaveCount(1);
  const list = (await p.locator(".datepicker-presets").boundingBox())!, grid = (await p.locator(".calendar-grid").boundingBox())!;
  expect(list.y + list.height).toBeLessThanOrEqual(grid.y);
  expect((await p.boundingBox())!.width).toBe(390);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("controlled open: the page's buttons open the calendars beside their buttons, focus on a day; each change reports once; a refusing page keeps them shut", async ({ page }) => {
  const box = page.getByTestId("open");
  const log = page.getByTestId("open-log");
  const input = page.getByTestId("open-date");
  const calButton = box.getByRole("button", { name: "달력 열기", exact: true });
  const date = page.locator(".datepicker-panel").nth(4), range = page.locator(".datepicker-panel").nth(5);
  await box.scrollIntoViewIfNeeded();
  await page.getByTestId("open-date-show").click();
  await expect.poll(() => isOpen(date)).toBe(true);
  await expect.poll(() => focusedDay(page)).toBe("2026-11-23");
  await expect(calButton.first()).toHaveAttribute("aria-expanded", "true");
  await settled(page);
  // Placed as on a click: beside the calendar button (below unless there is no room), its end edge on the button's.
  const b = (await calButton.first().boundingBox())!, p = (await date.boundingBox())!;
  expect(p.y >= b.y + b.height - 1 || p.y + p.height <= b.y + 1).toBe(true);
  expect(Math.abs(p.x + p.width - (b.x + b.width))).toBeLessThan(1);
  // An open made through `open` isn't reported back.
  await expect(log).toHaveText("date=true · range=false · onOpenChange 0번");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(date)).toBe(false);
  await expect(input).toHaveValue("2026-11-24");
  await expect(log).toHaveText("date=false · range=false · onOpenChange 1번 (마지막 date:false)");
  await calButton.first().click();
  await expect.poll(() => isOpen(date)).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(date)).toBe(false);
  await expect(log).toHaveText("date=false · range=false · onOpenChange 3번 (마지막 date:false)");
  await input.focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect.poll(() => isOpen(date)).toBe(true);
  await expect(log).toHaveText("date=true · range=false · onOpenChange 4번 (마지막 date:true)");
  await page.keyboard.press("Escape");
  await expect(log).toContainText("5번");
  // The range stays open after its start, without a report; the end closes it.
  await page.getByTestId("open-range-show").click();
  await expect.poll(() => isOpen(range)).toBe(true);
  await expect.poll(() => focusedDay(page)).not.toBeNull();
  await page.keyboard.press("Enter");
  await settled(page);
  expect(await isOpen(range)).toBe(true);
  await expect(log).toHaveText("date=false · range=true · onOpenChange 5번 (마지막 date:false)");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(range)).toBe(false);
  await expect(log).toHaveText("date=false · range=false · onOpenChange 6번 (마지막 range:false)");
  // Refused: the button and Alt+ArrowDown only ask; the calendar stays shut.
  await page.getByTestId("open-lock").check();
  await calButton.first().click();
  await expect(log).toHaveText("date=false · range=false · onOpenChange 7번 (마지막 date:true)");
  await settled(page);
  expect(await isOpen(date)).toBe(false);
  await expect(calButton.first()).toHaveAttribute("aria-expanded", "false");
  await input.focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(log).toHaveText("date=false · range=false · onOpenChange 8번 (마지막 date:true)");
  await settled(page);
  expect(await isOpen(date)).toBe(false);
  // The page's own open still works while it refuses the user's, and Escape can't close it then.
  await page.getByTestId("open-date-show").click();
  await expect.poll(() => isOpen(date)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(log).toHaveText("date=true · range=false · onOpenChange 9번 (마지막 date:false)");
  await settled(page);
  expect(await isOpen(date)).toBe(true);
});

test("axe: no violations with two months and the presets open @chromium", async ({ page }) => {
  await page.getByTestId("report").scrollIntoViewIfNeeded();
  await page.locator('[data-testid="report"] .datepicker .icon-btn').click();
  await expect.poll(() => isOpen(page.locator(".datepicker-panel").nth(3))).toBe(true);
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

