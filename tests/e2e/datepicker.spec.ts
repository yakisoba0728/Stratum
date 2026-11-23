import { test, expect, type Locator, type Page, settled } from "./fixtures";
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

test("Calendar: the new month slides in from the side it came from, never stacking @chromium", async ({ page }) => {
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

test("Calendar: reduced motion switches months without travel @chromium", async ({ page }) => {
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

test("DatePicker: a browsed month stays put while the panel leaves, and the next open starts on the value @cross", async ({ page }) => {
  const small = page.getByTestId("form").getByRole("button", { name: "달력 열기" }).nth(2); // value 2026-12-01
  const p = page.locator(".datepicker-panel").nth(2);
  await small.click();
  await expect.poll(() => isOpen(p)).toBe(true);
  await page.keyboard.press("PageDown");
  await page.keyboard.press("PageDown");
  await expect(title(p)).toHaveText("2027년 2월");
  // Motion tokens ×4 for the exit: in software-painted WebKit a 120 ms fade can fit between two frames.
  await page.evaluate(() => {
    const st = document.documentElement.style;
    st.setProperty("--dur-fast", "480ms");
    st.setProperty("--dur", "720ms");
    st.setProperty("--dur-slow", "1280ms");
  });
  // The recorder is running (one sample taken) before Escape is pressed: started in the same evaluate as the key, it
  // could begin after a busy engine had already hidden the panel and record nothing.
  await p.evaluate((el) => {
    const out: { title: string; open: boolean }[] = [];
    (window as { leaving?: Promise<typeof out> }).leaving = new Promise((done) => {
      const tick = () => {
        if (getComputedStyle(el).display === "none" || out.length > 60) return done(out);
        out.push({ title: el.querySelector(".calendar-title")!.textContent!, open: el.matches(":popover-open") });
        requestAnimationFrame(tick);
      };
      tick();
    });
  });
  await page.keyboard.press("Escape");
  const frames = await page.evaluate(() => (window as { leaving?: Promise<{ title: string; open: boolean }[]> }).leaving!);
  expect(frames.some((f) => !f.open), JSON.stringify(frames)).toBe(true); // frames from the exit itself
  expect(new Set(frames.map((f) => f.title)), JSON.stringify(frames)).toEqual(new Set(["2027년 2월"]));
  await expect.poll(() => isOpen(p)).toBe(false);
  await small.click(); // at once: the next open starts on the value however soon it comes
  await expect.poll(() => isOpen(p)).toBe(true);
  await expect(title(p)).toHaveText("2026년 12월");
  await expect.poll(() => focusedDay(page)).toBe("2026-12-01"); // focus lands once the panel is shown, a frame later
});

test("DatePicker: the panel fades in (sampled mid-way), never back @cross", async ({ page }) => {
  // Motion tokens ×4: a loaded engine can drop a 180ms fade into a single frame gap.
  await page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty("--dur-fast", "480ms");
    s.setProperty("--dur", "720ms");
    s.setProperty("--dur-slow", "1280ms");
  });
  const button = page.getByTestId("form").getByRole("button", { name: "달력 열기" }).first();
  const rec = panel(page).evaluate((el) => new Promise<number[]>((done) => {
    const out: number[] = [];
    const tick = () => {
      out.push(parseFloat(getComputedStyle(el).opacity));
      if (out.length < 30 || (out.at(-1)! < 1 && out.length < 200)) requestAnimationFrame(tick);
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
  await page.waitForTimeout(500);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

/** Records every month body's translate-x each frame while `act` runs (real input). */
async function sampleBodies(scope: Locator, act: () => Promise<void>, frames = 30) {
  await scope.evaluate((el, n) => {
    const out: number[][] = [];
    (window as { bodies?: Promise<number[][]> }).bodies = new Promise((done) => {
      const tick = () => {
        out.push([...el.querySelectorAll("tbody")].map((b) => parseFloat(getComputedStyle(b).translate.split(" ")[0]!) || 0));
        if (out.length < n) requestAnimationFrame(tick);
        else done(out);
      };
      tick();
    });
  }, frames);
  await act();
  return page(scope).evaluate(() => (window as { bodies?: Promise<number[][]> }).bodies!);
}
const page = (l: Locator) => l.page();

test("months={2}: the arrows cross between the two months without paging; leaving them slides both in @chromium", async ({ page: p }) => {
  const two = card(p, "two");
  await expect(two.locator(".calendar-title")).toHaveText(["2026년 12월", "2027년 1월"]);
  await expect(two.getByRole("grid")).toHaveCount(2);
  await two.locator('[data-day="2026-12-31"]').focus();
  const still = await sampleBodies(two, async () => {
    await p.keyboard.press("ArrowRight");
    expect(await focusedDay(p)).toBe("2027-01-01");
    await p.keyboard.press("ArrowLeft");
    await p.keyboard.press("ArrowRight");
  }, 20);
  expect(still.flat().every((x) => x === 0), JSON.stringify(still)).toBe(true);
  await expect(two.locator(".calendar-title")).toHaveText(["2026년 12월", "2027년 1월"]);
  expect(await two.locator(".calendar-day[tabindex='0']").count()).toBe(1);
  // Past the second month: the view pages once, both months coming in from the right.
  const paging = await sampleBodies(two, async () => {
    await p.keyboard.press("PageDown");
  }, 36);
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

test("axe: no violations with two months and the presets open @chromium", async ({ page }) => {
  await page.getByTestId("report").scrollIntoViewIfNeeded();
  await page.locator('[data-testid="report"] .datepicker .icon-btn').click();
  await expect.poll(() => isOpen(page.locator(".datepicker-panel").nth(3))).toBe(true);
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

