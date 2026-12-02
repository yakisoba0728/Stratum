import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

test.describe.configure({ timeout: 60_000 });

// The page lists times relative to when it loaded. The clock is fake (it still runs) so the jumps below are exact.
const T = new Date("2026-11-29T12:00:00+09:00");
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: T });
  await page.goto("/#relativetime");
});

const texts = (page: Page, list: string) => page.getByTestId(list).locator("time").allTextContents();

test("says how long ago, with a machine date and the full date as the title", async ({ page }) => {
  await expect(page.getByTestId("notifications").locator("time")).toHaveText(["방금", "3분 전", "5시간 전", "어제", "지난주", "지난달"]);
  const first = page.getByTestId("notifications").locator("time").nth(1);
  const [dateTime, title] = await first.evaluate((el) => [el.getAttribute("datetime")!, el.getAttribute("title")!]);
  expect(Math.abs(Date.parse(dateTime) - (T.getTime() - 3 * 60_000))).toBeLessThan(60_000); // loaded a moment after T
  expect(title).toMatch(/^2026년 11월 29일 일요일 (오전|오후) \d{1,2}:\d{2}$/);
  // Thirty seconds ahead at load; the clock runs and seconds ahead are counted down every second, so a slow engine
  // may already read a few less.
  await expect(page.getByTestId("schedule").locator("time")).toHaveText([/^(1\d|2\d|30)초 후$/, "2시간 후", "1일 후", "2주 후"]);
});

test("keeps itself current: one minute on, the text has moved", async ({ page }) => {
  await page.clock.pauseAt(new Date(T.getTime() + 20_000));
  await page.getByRole("button", { name: "댓글 달기" }).click();
  await expect(page.getByTestId("comments").locator("time")).toHaveText(["2분 전", "방금"]);
  await page.clock.fastForward(60_000);
  await expect(page.getByTestId("comments").locator("time")).toHaveText(["3분 전", "1분 전"]);
  await expect(page.getByTestId("notifications").locator("time").first()).not.toHaveText("방금");
  await page.clock.fastForward(2 * 60 * 60_000);
  await expect(page.getByTestId("comments").locator("time")).toHaveText(["2시간 전", "2시간 전"]);
});

test("past the threshold a file shows its date instead", async ({ page }) => {
  const [recent, days, older, oldest] = await texts(page, "files");
  expect([recent, days]).toEqual(["40분 전", "3일 전"]);
  expect(older).toMatch(/^2026\. 11\. \d{1,2}\.$/);
  expect(oldest).toMatch(/^2025\. \d{1,2}\. \d{1,2}\.$/);
});

test("the locale prop switches the language", async ({ page }) => {
  await page.getByTestId("locale").selectOption("en-US");
  await expect(page.getByTestId("locales").locator("time")).toHaveText(["now", "3 minutes ago", "5 hours ago", "yesterday", "last week", "last year"]);
  await page.getByTestId("locale").selectOption("ja-JP");
  await expect(page.getByTestId("locales").locator("time").nth(1)).toHaveText("3 分前");
});

test("never wraps; the hover underline hints at the title", async ({ page }) => {
  const t = page.getByTestId("notifications").locator("time").first();
  expect(await t.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe("nowrap");
  await t.hover();
  await expect.poll(() => t.evaluate((el) => getComputedStyle(el).textDecorationColor)).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
});

test("no axe violations @chromium", async ({ page }) => {
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations).toEqual([]);
});
