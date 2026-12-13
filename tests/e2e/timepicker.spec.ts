import { test, expect, type Locator, type Page, settled, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

// TimePicker and DateTimePicker (playground/pages/timepicker.tsx): typing times as people write them, the list popover
// and its keys, the Field's errors, form submit and reset, the phone sheet, axe.

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#timepicker");
  await page.evaluate(() => document.fonts.ready);
});
test.afterEach(() => expect(errors).toEqual([]));

const panels = (page: Page) => page.locator(".timepicker-panel");
const isOpen = (l: Locator) => l.evaluate((el) => el.matches(":popover-open"));
const focusedTime = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.time ?? null);
/** The Field around an input (its error row is the alert). */
const errorOf = (input: Locator) => input.locator("xpath=ancestor::div[contains(concat(' ', @class, ' '), ' field ')][1]").getByRole("alert");

test("TimePicker: typed times commit as they become times and are tidied to the locale on blur", async ({ page }) => {
  const input = page.getByTestId("standup-input");
  const card = page.getByTestId("standup");
  await input.fill("");
  await input.pressSequentially("1415");
  await expect(card).toContainText("값: 14:15");
  await page.mouse.click(1000, 20);
  await expect(input).toHaveValue("오후 2:15");
  await input.fill("");
  await input.pressSequentially("9:05 pm");
  await expect(card).toContainText("값: 21:05");
  await input.fill("");
  await input.pressSequentially("오전 7시 30분");
  await page.keyboard.press("Tab");
  await expect(input).toHaveValue("오전 7:30");
  await expect(card).toContainText("값: 07:30");
});

test("TimePicker: the list opens on the value, moves with keys, picks, closes and returns focus @cross", async ({ page }) => {
  const card = page.getByTestId("standup");
  const button = card.getByRole("button", { name: "시간 목록 열기" });
  const p = panels(page).first();
  await button.click();
  await expect.poll(() => isOpen(p)).toBe(true);
  await expect(page.getByRole("dialog", { name: "시간 선택" }).first()).toBeVisible();
  await expect.poll(() => focusedTime(page)).toBe("09:30");
  // The chosen time is scrolled into the middle of the list, not left at its top edge.
  const middle = await p.evaluate((el) => {
    const list = el.querySelector(".timepicker-list")!, at = el.querySelector("[data-time='09:30']")!;
    const l = list.getBoundingClientRect(), a = at.getBoundingClientRect();
    return Math.abs(a.top + a.height / 2 - (l.top + l.height / 2));
  });
  expect(middle).toBeLessThan(40);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("PageDown"); // an hour: four steps of 15 minutes
  expect(await focusedTime(page)).toBe("10:45");
  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(p)).toBe(false);
  await expect(card).toContainText("값: 10:45");
  await expect(page.getByTestId("standup-input")).toHaveValue("오전 10:45");
  await expect(button).toBeFocused();

  // Alt+↓ from the input; typing digits jumps there; Escape closes.
  await page.getByTestId("standup-input").click();
  await page.keyboard.press("Alt+ArrowDown");
  await expect.poll(() => isOpen(p)).toBe(true);
  await expect.poll(() => focusedTime(page)).toBe("10:45");
  await page.keyboard.type("17");
  expect(await focusedTime(page)).toBe("17:00");
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(p)).toBe(false);
  await expect(card).toContainText("값: 10:45");
});

test("TimePicker: min/max bound the list, disabled times are skipped, a click picks", async ({ page }) => {
  const card = page.getByTestId("limited");
  await card.getByRole("button", { name: "시간 목록 열기" }).click();
  const p = panels(page).nth(1);
  await expect.poll(() => isOpen(p)).toBe(true);
  const times = await p.locator("[role=option]").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.time));
  expect(times[0]).toBe("09:00");
  expect(times.at(-1)).toBe("18:00");
  await expect(p.locator("[data-time='12:30']")).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("End");
  expect(await focusedTime(page)).toBe("18:00");
  await p.locator("[data-time='11:30']").click();
  await expect.poll(() => isOpen(p)).toBe(false);
  await expect(page.getByTestId("limited-input")).toHaveValue("오전 11:30");
});

test("TimePicker: the Field shows errors for text that isn't a time, and for a time out of bounds", async ({ page }) => {
  const input = page.getByTestId("limited-input");
  await input.fill("");
  await input.pressSequentially("25:00");
  await page.mouse.click(1000, 20);
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(errorOf(input)).toHaveText("9:30, 오후 2:15처럼 시간을 입력하세요.");
  await input.fill("");
  await input.pressSequentially("7:00");
  await page.mouse.click(1000, 20);
  await expect(errorOf(input)).toHaveText("선택할 수 없는 시간입니다.");
  await input.fill("");
  await input.pressSequentially("16:20");
  await expect(input).not.toHaveAttribute("aria-invalid");
});

test("TimePicker: en-US writes a 12-hour clock with AM/PM and reads it back", async ({ page }) => {
  const input = page.getByTestId("en-input");
  await expect.poll(async () => (await input.inputValue()).replace(/\s/g, " ")).toBe("9:00 PM");
  await expect(page.getByTestId("en").getByRole("button", { name: "Show times" })).toBeVisible();
  await input.fill("");
  await input.pressSequentially("7:15 am");
  await page.keyboard.press("Tab");
  await expect.poll(async () => (await input.inputValue()).replace(/\s/g, " ")).toBe("7:15 AM");
});

test("TimePicker: the panel fades in (sampled mid-way), never back @cross", async ({ page }) => {
  const p = panels(page).first();
  const read = () => p.evaluate((el) => parseFloat(getComputedStyle(el).opacity));
  await stretch(page);
  await page.getByTestId("standup").getByRole("button", { name: "시간 목록 열기" }).click();
  const opacity = await scrub(page, ".timepicker-panel", 20, read);
  await release(page);
  await settled(page);
  opacity.push(await read());
  expect(opacity.some((o) => o > 0.05 && o < 0.95), JSON.stringify(opacity)).toBe(true);
  expect(opacity.at(-1)).toBe(1);
  for (let i = 1; i < opacity.length; i++) expect(opacity[i]!).toBeGreaterThanOrEqual(opacity[i - 1]! - 0.01);
});

test("DateTimePicker: both halves make one value; the form submits it and a reset puts it back @cross", async ({ page }) => {
  const form = page.getByTestId("form");
  const launchTime = form.getByRole("textbox", { name: "출시 일시 시간" });
  await expect(form.getByRole("textbox", { name: "출시 일시 날짜" })).toHaveValue("2026-12-24");
  await expect(launchTime).toHaveValue("오후 6:30");
  await launchTime.fill("");
  await launchTime.pressSequentially("2000");
  await expect(page.getByTestId("launch-value")).toHaveText("launch: 2026-12-24T20:00");
  // The second picker: the date only, then the time from its list.
  await form.getByRole("textbox", { name: "팀 회식 날짜" }).pressSequentially("2026-12-30");
  await form.getByRole("button", { name: "시간 목록 열기" }).nth(2).click();
  const p = panels(page).nth(6);
  await expect.poll(() => isOpen(p)).toBe(true);
  await p.locator("[data-time='19:15']").click();
  await form.getByRole("button", { name: "저장" }).click();
  await expect(page.getByTestId("sent")).toHaveText("notify=08%3A00&launch=2026-12-24T20%3A00&dinner=2026-12-30T19%3A15");
  await form.getByRole("button", { name: "되돌리기" }).click();
  await expect(page.getByTestId("launch-value")).toHaveText("launch: 2026-12-24T18:30");
  await expect(launchTime).toHaveValue("오후 6:30");
  await expect(form.getByRole("textbox", { name: "팀 회식 날짜" })).toHaveValue("");
});

test("DateTimePicker: a half-filled pair stops the submit and the Field asks for the other half @cross", async ({ page }) => {
  const form = page.getByTestId("form");
  await form.getByRole("textbox", { name: "팀 회식 날짜" }).pressSequentially("2026-12-30");
  await form.getByRole("button", { name: "저장" }).click();
  await expect(page.getByTestId("sent")).toHaveText("");
  const group = page.getByTestId("dinner");
  await expect(group.locator("xpath=ancestor::div[contains(concat(' ', @class, ' '), ' field ')][1]").getByRole("alert")).toHaveText("시간도 입력하세요.");
  await expect(form.getByRole("textbox", { name: "팀 회식 시간" })).toBeFocused();
});

test("TimePicker: on a phone the list is a bottom sheet with finger-sized rows @cross", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  // A CSS locator: a name lookup (getByRole/getByLabel) before axe crashes Firefox (see CONVENTIONS.md).
  await page.locator('[data-testid="standup"] button[aria-label="시간 목록 열기"]').click();
  const p = panels(page).first();
  await expect.poll(() => isOpen(p)).toBe(true);
  await settled(page);
  const box = (await p.boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(780);
  expect(Math.round(box.width)).toBe(390);
  const row = (await p.locator("[role=option]").first().boundingBox())!;
  expect(row.height).toBeGreaterThanOrEqual(44);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("axe: no violations, with a list open and a Field error shown @chromium", async ({ page }) => {
  await page.locator('[data-testid="limited-input"]').fill("25:00");
  await page.mouse.click(1000, 20);
  await page.locator('[data-testid="standup"] button[aria-label="시간 목록 열기"]').click();
  await expect.poll(() => isOpen(panels(page).first())).toBe(true);
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
