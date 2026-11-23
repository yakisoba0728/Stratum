import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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

/** Records the month body's translate-x and opacity every frame while `act` runs (real input). */
async function sampleSlide(scope: Locator, act: () => Promise<void>, frames = 36) {
  const rec = scope.locator("tbody").evaluate((el, n) => new Promise<{ x: number; o: number; anims: number }[]>((done) => {
    const out: { x: number; o: number; anims: number }[] = [];
    const tick = () => {
      const cs = getComputedStyle(el);
      out.push({ x: parseFloat(cs.translate.split(" ")[0]!) || 0, o: parseFloat(cs.opacity), anims: el.getAnimations().length });
      if (out.length < n) requestAnimationFrame(tick);
      else done(out);
    };
    requestAnimationFrame(tick);
  }), frames);
  await act();
  return rec;
}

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

  const forward = await sampleSlide(single, () => next.click());
  const moving = forward.filter((s) => s.x !== 0);
  expect(moving.length, JSON.stringify(forward)).toBeGreaterThan(3);
  expect(moving[0]!.x).toBeGreaterThan(0); // from the right
  expect(moving.some((s) => s.x > 2 && s.x < 30 && s.o > 0 && s.o < 1)).toBe(true); // a real middle frame
  for (let i = 1; i < moving.length; i++) expect(moving[i]!.x, JSON.stringify(forward)).toBeLessThanOrEqual(moving[i - 1]!.x + 0.5); // eases in, one way
  await expect.poll(() => single.locator("tbody").evaluate((el) => getComputedStyle(el).translate)).toBe("none"); // lands still
  await expect(title(single)).toHaveText("2026년 12월");

  const back = await sampleSlide(single, () => prev.click());
  expect(back.find((s) => s.x !== 0)!.x).toBeLessThan(0); // from the left

  // Rapid paging: one animation at a time, and the last month lands still.
  const rapid = await sampleSlide(single, async () => {
    for (let i = 0; i < 5; i++) await next.click({ delay: 0 });
  }, 50);
  expect(Math.max(...rapid.map((s) => s.anims))).toBeLessThanOrEqual(1);
  await expect(title(single)).toHaveText("2027년 4월");
  await expect.poll(() => single.locator("tbody").evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(await single.locator("tbody").evaluate((el) => getComputedStyle(el).translate)).toBe("none");
});

test("Calendar: reduced motion switches months without travel", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const single = card(page, "single");
  const frames = await sampleSlide(single, () => single.getByRole("button", { name: "다음 달" }).click(), 20);
  expect(frames.every((s) => s.x === 0)).toBe(true);
  await expect(title(single)).toHaveText("2026년 12월");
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

test("DatePicker: opens on the day, picks with the keyboard, closes and returns focus", async ({ page }) => {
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

test("DatePicker: a browsed month stays put while the panel leaves, and the next open starts on the value", async ({ page }) => {
  const small = page.getByTestId("form").getByRole("button", { name: "달력 열기" }).nth(2); // value 2026-12-01
  const p = page.locator(".datepicker-panel").nth(2);
  await small.click();
  await expect.poll(() => isOpen(p)).toBe(true);
  await page.keyboard.press("PageDown");
  await page.keyboard.press("PageDown");
  await expect(title(p)).toHaveText("2027년 2월");
  const rec = p.evaluate((el) => new Promise<string[]>((done) => {
    const out: string[] = [];
    const tick = () => {
      if (getComputedStyle(el).display === "none" || out.length > 40) return done(out);
      out.push(el.querySelector(".calendar-title")!.textContent!);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  await page.keyboard.press("Escape");
  const titles = await rec;
  expect(new Set(titles), JSON.stringify(titles)).toEqual(new Set(["2027년 2월"]));
  await expect.poll(() => isOpen(p)).toBe(false);
  await page.waitForTimeout(400);
  await small.click();
  await expect.poll(() => isOpen(p)).toBe(true);
  await expect(title(p)).toHaveText("2026년 12월");
  await expect.poll(() => focusedDay(page)).toBe("2026-12-01"); // focus lands once the panel is shown, a frame later
});

test("DatePicker: the panel fades in (sampled mid-way), never back", async ({ page }) => {
  const button = page.getByTestId("form").getByRole("button", { name: "달력 열기" }).first();
  const rec = panel(page).evaluate((el) => new Promise<number[]>((done) => {
    const out: number[] = [];
    const tick = () => {
      out.push(parseFloat(getComputedStyle(el).opacity));
      if (out.length < 30) requestAnimationFrame(tick);
      else done(out);
    };
    requestAnimationFrame(tick);
  }));
  await button.click();
  const opacity = await rec;
  expect(opacity.some((o) => o > 0.05 && o < 0.95), JSON.stringify(opacity)).toBe(true);
  expect(opacity.at(-1)).toBe(1);
  for (let i = 1; i < opacity.length; i++) expect(opacity[i]!).toBeGreaterThanOrEqual(opacity[i - 1]! - 0.01);
});

test("DatePicker: typed text is checked, the Field shows the error, a valid form submits", async ({ page }) => {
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

test("DateRangePicker: two picks with the mouse fill both inputs and close", async ({ page }) => {
  const form = page.getByTestId("form");
  await form.getByRole("button", { name: "달력 열기" }).nth(1).click();
  const p = page.locator(".datepicker-panel").nth(1);
  await expect.poll(() => isOpen(p)).toBe(true);
  await page.waitForTimeout(400);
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

test("DatePicker: on a phone the calendar is a bottom sheet with large days", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.getByTestId("form").getByRole("button", { name: "달력 열기" }).first().click();
  await expect.poll(() => isOpen(panel(page))).toBe(true);
  await page.waitForTimeout(500);
  const box = (await panel(page).boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(780);
  expect(Math.round(box.width)).toBe(390);
  const day = (await panel(page).locator(".calendar-day").first().boundingBox())!;
  expect(day.width).toBeGreaterThanOrEqual(44);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("axe: no violations, with a picker open and a range chosen", async ({ page }) => {
  await card(page, "range").locator('[data-day="2026-12-08"]').click();
  await page.getByTestId("form").getByRole("button", { name: "달력 열기" }).first().click();
  await expect.poll(() => isOpen(panel(page))).toBe(true);
  await page.waitForTimeout(500);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
