import { test, expect, type Page, stretch, seek, release, settled } from "./fixtures";
import AxeBuilder from "./axe";

// ActivityFeed (playground/pages/activityfeed.tsx): new events enter at the top and push the rest down (FLIP, a fade
// under reduced motion); with the pointer or focus inside, or scrolled down, they wait above the view behind a
// "새 이벤트 N개" button; PageDown/PageUp between articles; loading more at the end; arrival counts announced.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#activityfeed`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const team = (page: Page) => page.getByTestId("team");
const scroller = (page: Page, id = "team") => page.locator(`[data-testid="${id}"] .activity-feed-scroller`);
const firstArticle = (page: Page) => team(page).locator("article").first();
/** Moves the pointer off the feed (onto the page heading). */
const away = (page: Page) => page.locator("h1").hover();

test("a feed of articles with their place, day headings that are only visual @cross", async ({ page }) => {
  const feed = team(page).getByRole("feed");
  await expect(feed).toHaveAccessibleName("팀 활동");
  const a = feed.locator("article").first();
  await expect(a).toHaveAttribute("aria-posinset", "1");
  await expect(a).toHaveAttribute("aria-setsize", "30");
  await expect(team(page).locator(".activity-day").first()).toHaveAttribute("aria-hidden", "true");
});

test("at the top with nobody in it, a new event enters at the top; the others slide down (mid-way part way)", async ({ page }) => {
  await away(page);
  const first = team(page).locator("article").nth(0);
  const key = await first.getAttribute("data-key");
  const y0 = (await first.boundingBox())!.y;
  await stretch(page);
  await page.getByTestId("add-event").click();
  const old = team(page).locator(`article[data-key="${key}"]`);
  // The article that was first is moving down to its new place: part way there mid-slide.
  await seek(page, 0.5);
  const mid = (await old.boundingBox())!.y;
  await release(page);
  await settled(page);
  const end = (await old.boundingBox())!.y;
  expect(end).toBeGreaterThan(y0 + 20);
  expect(mid).toBeGreaterThan(y0);
  expect(mid).toBeLessThan(end);
  expect(await scroller(page).evaluate((el) => el.scrollTop)).toBe(0);
  await expect(team(page).getByRole("button", { name: /새 이벤트/ })).toHaveCount(0);
});

test("reduced motion: the new event only fades; nothing slides", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await go(page);
  await away(page);
  await stretch(page);
  await page.getByTestId("add-event").click();
  const first = firstArticle(page);
  await seek(page, 0.5);
  const opacity = await first.evaluate((el) => Number(getComputedStyle(el).opacity));
  const translate = await team(page).locator("article").nth(1).evaluate((el) => getComputedStyle(el).translate);
  await release(page);
  expect(opacity).toBeGreaterThan(0);
  expect(opacity).toBeLessThan(1);
  expect(["none", "0px", "0px 0px"]).toContain(translate);
});

test("with the pointer in it, new events wait above behind a counting button; it brings them in @cross", async ({ page }) => {
  await scroller(page).hover();
  const before = await firstArticle(page).getAttribute("data-key");
  const top = await firstArticle(page).boundingBox();
  // Events arrive (as from a server) while the pointer stays on the feed.
  await page.getByTestId("add-burst").evaluate((b: HTMLElement) => b.click());
  await expect(team(page).getByRole("button", { name: "새 이벤트 3개" })).toBeVisible();
  const same = team(page).locator(`article[data-key="${before}"]`);
  expect(Math.abs((await same.boundingBox())!.y - top!.y)).toBeLessThanOrEqual(1);
  await team(page).getByRole("button", { name: "새 이벤트 3개" }).click();
  await expect.poll(() => scroller(page).evaluate((el) => el.scrollTop)).toBe(0);
  await expect(team(page).getByRole("button", { name: /새 이벤트/ })).toHaveCount(0);
});

test("scrolled down, events are counted; with focus inside they don't move the view either @cross", async ({ page }) => {
  await scroller(page).hover();
  await page.mouse.wheel(0, 400);
  await expect.poll(() => scroller(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(300);
  await away(page);
  const st = await scroller(page).evaluate((el) => el.scrollTop);
  await page.getByTestId("add-event").click();
  await expect(team(page).getByRole("button", { name: "새 이벤트 1개" })).toBeVisible();
  // The view didn't move: it was anchored to what was in it (by the new item's height).
  const after = await scroller(page).evaluate((el) => el.scrollTop);
  expect(after).toBeGreaterThan(st);
  // Keyboard: the button sends focus to the newest article.
  await team(page).getByRole("button", { name: "새 이벤트 1개" }).focus();
  await page.keyboard.press("Enter");
  await expect(firstArticle(page)).toBeFocused();
});

test("PageDown and PageUp move between articles @cross", async ({ page }) => {
  await firstArticle(page).focus();
  await page.keyboard.press("PageDown");
  await expect(team(page).locator("article").nth(1)).toBeFocused();
  await page.keyboard.press("PageDown");
  await page.keyboard.press("PageUp");
  await expect(team(page).locator("article").nth(1)).toBeFocused();
});

test("the deploy history loads more at the end", async ({ page }) => {
  const sc = scroller(page, "deploys");
  await sc.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect(page.getByTestId("deploys").getByRole("feed")).toHaveAttribute("aria-busy", "true");
  await expect.poll(() => page.getByTestId("deploys").locator("article").last().getAttribute("aria-posinset"), { timeout: 4000 }).not.toBe("40");
  await sc.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect.poll(async () => Number(await page.getByTestId("deploys").locator("article").last().getAttribute("aria-posinset"))).toBeGreaterThan(40);
});

test("arrivals are announced as one count", async ({ page }) => {
  await away(page);
  await page.getByTestId("add-burst").click();
  await expect(team(page).locator(".activity-feed-status")).toHaveText("새 이벤트 3개", { timeout: 4000 });
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
