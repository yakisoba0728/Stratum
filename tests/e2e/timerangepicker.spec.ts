import { test, expect, type Locator, type Page, settled } from "./fixtures";
import AxeBuilder from "./axe";

// TimeRangePicker (playground/pages/timerangepicker.tsx): presets and the quick list's keys, the From/To fields and
// their errors, the range calendar, ◀ ▶ and zoom out, the zone switch, form submit and reset, the phone sheet, axe.

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#timerangepicker");
  await page.evaluate(() => document.fonts.ready);
});
test.afterEach(() => expect(errors).toEqual([]));

const isOpen = (l: Locator) => l.evaluate((el) => el.matches(":popover-open"));
/** The dashboard's picker, its trigger and its panel (the first on the page). */
const main = (page: Page) => page.getByTestId("main");
const trigger = (page: Page) => main(page).locator(".timerange-trigger");
const panel = (page: Page) => page.locator(".timerange-panel").first();
const value = (page: Page) => page.getByTestId("value");
async function openMain(page: Page) {
  await trigger(page).click();
  await expect.poll(() => isOpen(panel(page))).toBe(true);
}

test("presets: a pick applies, names the trigger and gives focus back", async ({ page }) => {
  await expect(trigger(page)).toContainText("지난 6시간");
  await openMain(page);
  // The current range's item is marked and takes focus.
  await expect(panel(page).locator(".timerange-option[aria-current=true]")).toHaveText("지난 6시간");
  await expect(panel(page).locator(".timerange-option[aria-current=true]")).toBeFocused();
  await panel(page).getByRole("button", { name: "지난 24시간" }).click();
  await expect.poll(() => isOpen(panel(page))).toBe(false);
  await expect(value(page)).toContainText("now-24h → now");
  await expect(trigger(page)).toContainText("지난 24시간");
  await expect(trigger(page)).toBeFocused();
});

test("the quick list is one Tab stop: ↑ ↓ Home End move, Enter applies, Tab goes on to the fields @cross", async ({ page }) => {
  await openMain(page);
  const focused = () => page.evaluate(() => document.activeElement?.textContent ?? "");
  await expect.poll(focused).toBe("지난 6시간");
  await page.keyboard.press("ArrowDown");
  await expect.poll(focused).toBe("지난 24시간");
  await page.keyboard.press("End");
  await expect.poll(focused).toBe("이번 주");
  await page.keyboard.press("Home");
  await expect.poll(focused).toBe("지난 5분");
  await page.keyboard.press("ArrowUp");
  await expect.poll(focused).toBe("지난 5분");
  await page.keyboard.press("Tab");
  await expect(panel(page).getByRole("textbox", { name: "시작" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect.poll(focused).toBe("지난 5분");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(value(page)).toContainText("now-15m → now");
  await expect(trigger(page)).toBeFocused();
});

test("From/To: expressions and shorthands apply with Enter and become a recent range", async ({ page }) => {
  await openMain(page);
  const from = panel(page).getByRole("textbox", { name: "시작" });
  const to = panel(page).getByRole("textbox", { name: "끝" });
  await expect(from).toHaveValue("now-6h");
  await expect(to).toHaveValue("now");
  await from.fill("2h");
  await to.fill("now-30m");
  await to.press("Enter");
  await expect.poll(() => isOpen(panel(page))).toBe(false);
  await expect(value(page)).toContainText("now-2h → now-30m");
  await openMain(page);
  await expect(panel(page).getByText("최근 사용")).toBeVisible();
  const recent = panel(page).locator(".timerange-list").first().locator(".timerange-option");
  await expect(recent).toHaveCount(1);
  await expect(recent).toHaveAttribute("aria-current", "true");
  // The app keeps them: they come back after a reload.
  await page.reload();
  await openMain(page);
  await expect(panel(page).locator(".timerange-list").first().locator(".timerange-option")).toHaveCount(1);
});

test("From/To: unreadable, backwards and out-of-bounds ranges are refused with a message by the field", async ({ page }) => {
  await openMain(page);
  const from = panel(page).getByRole("textbox", { name: "시작" });
  const to = panel(page).getByRole("textbox", { name: "끝" });
  const apply = panel(page).getByRole("button", { name: "적용" });

  await from.fill("어제 아침");
  await apply.click();
  await expect(from).toBeFocused();
  await expect(from).toHaveAttribute("aria-invalid", "true");
  await expect(panel(page).locator(".timerange-error").first()).toHaveText("now-1h, 15m, 2026-12-14 09:00처럼 입력하세요.");

  await from.fill("now");
  await to.fill("now-1h");
  await to.press("Enter");
  await expect(to).toBeFocused();
  await expect(panel(page).locator(".timerange-error").nth(1)).toHaveText("끝이 시작보다 빠릅니다.");
  await expect.poll(() => isOpen(panel(page))).toBe(true);

  // The dashboard takes the last 90 days.
  await from.fill("now-120d");
  await to.fill("now");
  await apply.click();
  await expect(from).toBeFocused();
  await expect(panel(page).locator(".timerange-error").first()).toHaveText("고를 수 있는 기간을 벗어났습니다.");
  await expect(value(page)).toContainText("now-6h → now");
});

test("the range calendar fills whole days into the fields", async ({ page }) => {
  await openMain(page);
  const grid = panel(page).locator(".calendar-grid").first();
  const first = grid.locator('.calendar-day[data-day$="-03"]');
  const last = grid.locator('.calendar-day[data-day$="-05"]');
  const start = (await first.getAttribute("data-day"))!;
  const end = (await last.getAttribute("data-day"))!;
  await first.click();
  await expect(panel(page).getByRole("textbox", { name: "시작" })).toHaveValue(`${start} 00:00`);
  await expect(panel(page).getByRole("textbox", { name: "끝" })).toHaveValue(`${start} 23:59:59`);
  await last.click();
  await expect(panel(page).getByRole("textbox", { name: "끝" })).toHaveValue(`${end} 23:59:59`);
  await panel(page).getByRole("button", { name: "적용" }).click();
  await expect(value(page)).toContainText(`${start}T00:00:00 → ${end}T23:59:59`);
});

test("◀ ▶ move by the range's length, zoom out doubles it, and the change is announced", async ({ page }) => {
  const bar = main(page).locator(".timerange-bar");
  await bar.getByRole("button", { name: "범위 넓히기" }).click();
  await expect(value(page)).toContainText("now-12h → now");
  await expect(trigger(page)).toContainText("지난 12시간");
  await expect(main(page).locator(".timerange-live")).toHaveText("지난 12시간");

  await bar.getByRole("button", { name: "이전 구간" }).click();
  // Moved: now two moments, 12 hours apart, ending 12 hours ago.
  const ends = async () => {
    const [, abs] = (await value(page).innerText()).split("\n");
    return abs!.split(" → ").map((s) => Date.parse(s));
  };
  const [from, to] = await ends();
  expect(to! - from!).toBe(12 * 3600e3);
  expect(Math.abs(Date.now() - 12 * 3600e3 - to!)).toBeLessThan(60e3);
  await expect(value(page)).not.toContainText("now");

  await bar.getByRole("button", { name: "다음 구간" }).click();
  const [from2, to2] = await ends();
  expect(from2).toBe(to);
  expect(to2! - from2!).toBe(12 * 3600e3);
});

test("a chart's absolute ISO range is shown as dates, and ◀ stops at min", async ({ page }) => {
  // The alerts card's range is today so far, and ◀ steps by its length: how many steps reach the 30-day bound depends
  // on the hour (about 130 in the morning). A clock at 22:00 (local, as the browser's) makes it about 33.
  await page.clock.install({ time: new Date(2026, 11, 14, 22, 0) });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await page.getByTestId("chart-zoom").click();
  await expect(trigger(page)).not.toContainText("지난");
  await expect(main(page).locator(".timerange-bar")).not.toHaveAttribute("data-invalid", /.*/);
  // The alerts card takes only the last 30 days: ◀ from today's start stops there.
  const alerts = page.getByTestId("alerts");
  const prev = alerts.getByRole("button", { name: "이전 구간" });
  for (let i = 0; i < 40 && (await prev.isEnabled()); i++) await prev.click();
  await expect(prev).toBeDisabled();
  // Stopped inside the bound, not on it: no error.
  await expect(alerts.locator(".timerange-bar")).not.toHaveAttribute("data-invalid", /.*/);
  await expect(alerts.getByRole("button", { name: "다음 구간" })).toBeEnabled();
});

test("the zone switch moves to UTC: a badge on the bar, '(UTC)' in the trigger's name @cross", async ({ page }) => {
  await openMain(page);
  await panel(page).getByRole("button", { name: "UTC" }).click();
  await expect(panel(page).getByRole("button", { name: "UTC" })).toHaveAttribute("aria-pressed", "true");
  await expect(main(page).locator(".timerange-zone")).toBeVisible();
  await expect(trigger(page)).toHaveAccessibleName(/지난 6시간 \(UTC\)/);
  await expect(value(page)).toContainText("now-6h → now");
});

test("English: the bar and presets in English, a custom preset label", async ({ page }) => {
  const en = page.getByTestId("en");
  await expect(en.locator(".timerange-trigger")).toContainText("Last 7 days");
  await en.locator(".timerange-trigger").click();
  const p = page.locator(".timerange-panel").nth(2);
  await expect.poll(() => isOpen(p)).toBe(true);
  await expect(p.getByText("Quick ranges")).toBeVisible();
  await p.getByRole("button", { name: "Sprint so far" }).click();
  await expect(en.locator(".timerange-trigger")).toContainText("Sprint so far");
});

test("form: both ends submit under one name, reset puts back the first range @cross", async ({ page }) => {
  const form = page.getByTestId("form");
  const t = form.locator(".timerange-trigger");
  await expect(t).toHaveAccessibleName("내보낼 기간 지난 24시간");
  await form.getByRole("button", { name: "내보내기" }).click();
  await expect(page.getByTestId("sent")).toHaveText("range=now-24h&range=now");

  await t.click();
  const p = page.locator(".timerange-panel").nth(3);
  await expect.poll(() => isOpen(p)).toBe(true);
  await p.getByRole("button", { name: "지난 7일" }).click();
  await expect(t).toContainText("지난 7일");
  await form.getByRole("button", { name: "내보내기" }).click();
  await expect(page.getByTestId("sent")).toHaveText("range=now-7d&range=now");

  await form.getByRole("button", { name: "되돌리기" }).click();
  await expect(t).toContainText("지난 24시간");
  await form.getByRole("button", { name: "내보내기" }).click();
  await expect(page.getByTestId("sent")).toHaveText("range=now-24h&range=now");
});

test("on a phone the panel is a bottom sheet in one column @cross", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  // A CSS locator: a name lookup (getByRole/getByLabel) before axe crashes Firefox (see CONVENTIONS.md).
  await page.locator('[data-testid="main"] .timerange-trigger').click();
  const p = page.locator(".timerange-panel").first();
  await expect.poll(() => isOpen(p)).toBe(true);
  await settled(page);
  const box = (await p.boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(780);
  expect(Math.round(box.width)).toBe(390);
  const quick = (await p.locator(".timerange-quick").boundingBox())!;
  const custom = (await p.locator(".timerange-custom").boundingBox())!;
  expect(custom.y).toBeGreaterThanOrEqual(quick.y + quick.height - 1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("axe: no violations, with the panel open and a field error shown @chromium", async ({ page }) => {
  await page.locator('[data-testid="main"] .timerange-trigger').click();
  const p = page.locator(".timerange-panel").first();
  await expect.poll(() => isOpen(p)).toBe(true);
  await p.locator(".timerange-input input").first().fill("not a time");
  await p.locator(".timerange-custom > button").click();
  await expect(p.locator(".timerange-error").first()).not.toBeEmpty();
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
