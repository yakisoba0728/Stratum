import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// LogViewer (playground/pages/logviewer.tsx): a streaming build log (useLogBuffer, ANSI) that follows the end until
// scrolled up; a 100,000-line server log with timestamps, search (⌘F / Ctrl+F only with focus inside), and line
// selection by pointer and keyboard; a short log in a card.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#logviewer`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const sel = (id: string) => `[data-testid="${id}"]`;
const scroller = (page: Page, id: string) => page.locator(`${sel(id)} .log-viewer-scroller`);
const atBottom = (page: Page, id: string) => scroller(page, id).evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop <= 2);
const mod = (browserName: string) => (browserName === "webkit" ? "Meta" : "Control");

test("100,000 lines: a few dozen in the page; the numbers column stays put when long lines scroll sideways @cross", async ({ page }) => {
  const lines = page.locator(`${sel("server")} .log-line`);
  expect(await lines.count()).toBeLessThan(60);
  const log = scroller(page, "server");
  await expect(log).toHaveAttribute("role", "log");
  await expect(log).toHaveAttribute("aria-live", "off");
  const number = page.locator(`${sel("server")} .log-line-number`).first();
  const x = (await number.boundingBox())!.x;
  await log.evaluate((el) => (el.scrollLeft = 300));
  expect(Math.abs((await number.boundingBox())!.x - x)).toBeLessThanOrEqual(1);
  // Wrapping: no sideways scroll, and taller lines (measured) for the long ones.
  await page.locator(sel("server")).getByRole("button", { name: "줄 바꿈" }).click();
  await expect.poll(() => log.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test("levels show as a mark, not only colour", async ({ page }) => {
  const error = page.locator(`${sel("server")} .log-line[data-level="error"]`).first();
  await expect(error.locator(".log-line-level svg")).toBeVisible();
  await expect(error.locator(".log-line-level .log-viewer-sr")).toHaveText(/오류/);
});

test("search: ⌘F / Ctrl+F inside reaches the field; Enter and Shift+Enter step through, the counter follows @cross", async ({ page, browserName }) => {
  // Outside the viewer the page's own find is left alone: the field doesn't take focus.
  await page.locator("h1").click();
  await page.keyboard.press(`${mod(browserName)}+f`);
  const field = page.locator(sel("server")).getByRole("searchbox");
  await expect(field).not.toBeFocused();
  await page.locator(sel("server")).getByRole("button", { name: "1번 줄", exact: true }).focus();
  await page.keyboard.press(`${mod(browserName)}+f`);
  await expect(field).toBeFocused();
  await page.keyboard.type("timeout");
  // 14,286 of the demo's 100,000 lines say "timeout": more than the 10,000 matches kept, and the counter says so.
  const count = page.locator(`${sel("server")} .log-viewer-count`);
  await expect(count).toHaveText("1 / 10000+");
  const current = page.locator(`${sel("server")} mark[data-current]`);
  await expect(current).toBeInViewport();
  const first = await current.evaluate((m) => m.closest<HTMLElement>(".log-line")!.dataset.line);
  await page.keyboard.press("Enter");
  await expect(count).toHaveText(/^2 \//);
  await expect.poll(() => current.evaluate((m) => m.closest<HTMLElement>(".log-line")!.dataset.line)).not.toBe(first);
  await page.keyboard.press("Shift+Enter");
  await expect(count).toHaveText(/^1 \//);
  // Shift+Enter from the first goes round to the last kept: the 10,000th, far down (index 69,997), rendered and in view.
  await page.keyboard.press("Shift+Enter");
  await expect(count).toHaveText("10000 / 10000+");
  await expect(current).toBeInViewport();
  expect(await current.evaluate((m) => m.closest<HTMLElement>(".log-line")!.dataset.line)).toBe("69997");
  // A regular expression, and a broken one. A new search starts at the first match from the top of the view (as a
  // browser's find does), and the view is down at line 69,997 now: back to the top first, so that is the first match.
  await page.locator(`${sel("server")} .log-viewer-scroller`).evaluate((el) => el.scrollTo({ top: 0 }));
  await expect.poll(() => page.locator(`${sel("server")} .log-viewer-scroller`).evaluate((el) => el.scrollTop)).toBe(0);
  await page.locator(sel("server")).getByRole("button", { name: "정규식" }).click();
  await field.fill("slow query \\d{4}ms");
  await expect(count).toHaveText(/^1 \//);
  await expect(current).toBeInViewport();
  await field.fill("((");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(count).toHaveText("정규식 오류");
});

test("selecting lines: a click, Shift+click; the keyboard moves through the numbers and extends with Shift @cross", async ({ page, browserName }) => {
  const viewer = page.locator(sel("server"));
  await viewer.getByRole("button", { name: "2번 줄", exact: true }).click();
  await expect(page.getByTestId("selected")).toHaveText("2–2번 줄 선택");
  await viewer.getByRole("button", { name: "5번 줄", exact: true }).click({ modifiers: ["Shift"] });
  await expect(page.getByTestId("selected")).toHaveText("2–5번 줄 선택");
  await expect(viewer.getByRole("button", { name: "선택한 4줄 복사" })).toBeVisible();
  // Keyboard: focus is on line 5; Shift+↓ twice extends; PageDown goes a screen on; Escape clears.
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  await expect(page.getByTestId("selected")).toHaveText("2–7번 줄 선택");
  await expect(viewer.getByRole("button", { name: "7번 줄", exact: true })).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect.poll(() => scroller(page, "server").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("selected")).toHaveText("선택한 줄 없음");
  // One Tab stop: from the numbers, Tab leaves the viewer.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="server"] .log-viewer-scroller'))).toBe(false);
});

test("the selection is copied as text @chromium", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const viewer = page.locator(sel("server"));
  await viewer.getByRole("button", { name: "1번 줄", exact: true }).click();
  await viewer.getByRole("button", { name: "3번 줄", exact: true }).click({ modifiers: ["Shift"] });
  await viewer.getByRole("button", { name: "선택한 3줄 복사" }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.split("\n")).toHaveLength(3);
  expect(text).not.toContain("\x1b");
});

test("streaming: follows the end; scrolled up it stays, counts new lines, and jumps back @cross", async ({ page }) => {
  const viewer = page.locator(sel("build"));
  expect(await atBottom(page, "build")).toBe(true);
  await page.getByTestId("stream-add").click();
  await expect.poll(() => atBottom(page, "build")).toBe(true);
  // A burst of 5,000 appends lands in one frame, and the view is still at the end.
  await page.getByTestId("stream-burst").click();
  await expect(page.getByTestId("build-count")).toHaveText(/5043줄/);
  await expect.poll(() => atBottom(page, "build")).toBe(true);
  await scroller(page, "build").hover();
  await page.mouse.wheel(0, -600);
  await expect(viewer.getByRole("button", { name: "맨 아래로" })).toBeVisible();
  // The wheel's scroll is animated (WebKit keeps going after the button shows), and a size correction for lines
  // measured on the way is held until it stops (the scroll position moves then, the lines don't): what stays put is
  // the line at the top of the view, where it is. Read that once the scroll has come to rest.
  const resting = () => scroller(page, "build").evaluate((el) => new Promise<boolean>((r) => {
    const a = el.scrollTop;
    setTimeout(() => r(el.scrollTop === a), 300);
  }));
  const topLine = () => scroller(page, "build").evaluate((el) => {
    const box = el.getBoundingClientRect();
    const line = [...el.querySelectorAll<HTMLElement>(".log-line")].find((l) => l.getBoundingClientRect().bottom > box.top + 1)!;
    return { text: line.textContent, y: line.getBoundingClientRect().top - box.top };
  });
  await expect.poll(resting).toBe(true);
  const top = await topLine();
  await page.getByTestId("stream-add").click();
  await expect(viewer.getByRole("button", { name: "맨 아래로 · 새 줄 3개" })).toBeVisible();
  const now = await topLine();
  expect(now.text).toBe(top.text);
  expect(Math.abs(now.y - top.y)).toBeLessThanOrEqual(1);
  await viewer.getByRole("button", { name: /맨 아래로/ }).click();
  await expect.poll(() => atBottom(page, "build")).toBe(true);
  await expect(viewer.getByRole("button", { name: /맨 아래로/ })).toHaveCount(0);
});

test("ANSI colours draw, and the toggle strips them", async ({ page }) => {
  const viewer = page.locator(sel("build"));
  const green = viewer.locator('.log-line-text span[style*="--log-ansi-2"]').first();
  await expect(green).toBeVisible();
  const color = await green.evaluate((el) => getComputedStyle(el).color);
  expect(color).not.toBe(await viewer.locator(".log-line-text").first().evaluate((el) => getComputedStyle(el).color));
  await viewer.getByRole("button", { name: "ANSI 색" }).click();
  await expect(viewer.locator(".log-line-text span[style]")).toHaveCount(0);
});

test("new lines are announced as a count, not line by line", async ({ page }) => {
  await page.getByTestId("stream-add").click();
  await page.getByTestId("stream-add").click();
  const status = page.locator(`${sel("build")} .log-viewer-status`);
  // 40 lines at the start, then two of three (none of them errors): one message after the interval.
  await expect(status).toHaveText("새 줄 6개", { timeout: 8000 });
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
