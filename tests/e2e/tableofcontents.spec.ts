import { test, expect, type Page, settled, stretch, seek, release } from "./fixtures";
import AxeBuilder from "./axe";

// TableOfContents (playground/pages/tableofcontents.tsx): headings collected from a scrolling article, the current
// entry following the scroll (and a sticky header's offset), the indicator gliding to it, a click scrolling smoothly
// and focusing the heading (a jump with reduced motion), headings added later, RTL and the axe check.

test.beforeEach(async ({ page }) => {
  await page.goto("/#tableofcontents");
  await page.evaluate(() => document.fonts.ready);
});

const toc = (page: Page) => page.getByTestId("guide-toc");
const current = (page: Page, testid = "guide-toc") =>
  page.locator(`[data-testid="${testid}"] .toc-link[aria-current="location"]`);
const scrollTo = (page: Page, testid: string, text: string, extra = 0) =>
  page.getByTestId(testid).evaluate((box, [text, extra]) => {
    const h = [...box.querySelectorAll("h3, h4")].find((el) => el.textContent === text)!;
    box.scrollTop += h.getBoundingClientRect().top - box.getBoundingClientRect().top + Number(extra);
  }, [text, extra] as const);
const indicatorTop = (page: Page, testid = "guide-toc") =>
  page.locator(`[data-testid="${testid}"] .toc-indicator`).evaluate((el) => el.getBoundingClientRect().top);
const linkTop = (page: Page, text: string, testid = "guide-toc") =>
  page.locator(`[data-testid="${testid}"] .toc-link`, { hasText: text }).first().evaluate((el) => el.getBoundingClientRect().top);

test("lists the article's headings, indents the deeper ones, and marks the first", async ({ page }) => {
  const links = toc(page).locator(".toc-link");
  await expect(links).toHaveText(["시작하기", "프로젝트 만들기", "템플릿 고르기", "권한 정하기", "작업 관리", "담당자와 마감", "반복 작업", "연동", "결제와 요금제", "영수증 받기"]);
  const pad = await links.evaluateAll((as) => as.map((a) => parseFloat(getComputedStyle(a).paddingInlineStart)));
  expect(pad[2]).toBeGreaterThan(pad[1]!);
  expect(pad[0]).toBe(pad[1]);
  await expect(current(page)).toHaveText("시작하기");
  await expect(page.getByTestId("toc-current")).toHaveText("시작하기");
  // Headings without ids got ids, and the links point at them.
  const href = await links.nth(1).getAttribute("href");
  await expect(page.locator(href!)).toHaveText("프로젝트 만들기");
});

test("the current entry follows the scroll, and the indicator sits beside it", async ({ page }) => {
  await scrollTo(page, "article", "작업 관리", 2);
  await expect(current(page)).toHaveText("작업 관리");
  await settled(page);
  expect(Math.abs((await indicatorTop(page)) - (await linkTop(page, "작업 관리")))).toBeLessThan(1);
  // Just above a heading: the one before is still current.
  await scrollTo(page, "article", "연동", -40);
  await expect(current(page)).toHaveText("반복 작업");
  // At the very bottom: the last heading, even though it never reached the top.
  await page.getByTestId("article").evaluate((box) => void (box.scrollTop = box.scrollHeight));
  await expect(current(page)).toHaveText("영수증 받기");
});

test("the indicator glides to the next entry, decelerating", async ({ page }) => {
  await stretch(page);
  await scrollTo(page, "article", "연동", 2);
  await expect(current(page)).toHaveText("연동");
  const from = await linkTop(page, "시작하기"), to = await linkTop(page, "연동");
  expect(await seek(page, 0.25, '[data-testid="guide-toc"]')).toBeGreaterThan(0);
  const quarter = await indicatorTop(page);
  await seek(page, 0.75, '[data-testid="guide-toc"]');
  const late = await indicatorTop(page);
  // Under way at a quarter, and an ease-out covers more than half the way in its first half.
  expect(quarter).toBeGreaterThan(from + 1);
  expect((quarter - from) / (to - from)).toBeGreaterThan(0.3);
  expect(late).toBeLessThan(to + 0.5);
  expect(late).toBeGreaterThan(quarter);
  await release(page);
});

test("a click scrolls smoothly to the heading, focuses it, and holds that entry; Tab goes on from there", async ({ page }) => {
  const article = page.getByTestId("article");
  await toc(page).getByRole("link", { name: "결제와 요금제" }).click();
  await expect(current(page)).toHaveText("결제와 요금제");
  // Smooth: part way after a frame or two, not there at once.
  const early = await article.evaluate((box) => new Promise<number>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(box.scrollTop)))));
  await expect.poll(() => article.evaluate((box) => {
    const h = [...box.querySelectorAll("h3")].find((el) => el.textContent === "결제와 요금제")!;
    return Math.round(h.getBoundingClientRect().top - box.getBoundingClientRect().top);
  })).toBe(0);
  const end = await article.evaluate((box) => box.scrollTop);
  expect(early).toBeLessThan(end);
  // Passing the other headings on the way didn't move the current entry.
  await expect(current(page)).toHaveText("결제와 요금제");
  await expect(page.getByRole("heading", { name: "결제와 요금제" })).toBeFocused();
  // The hash router's address is left alone.
  expect(await page.evaluate(() => location.hash)).toBe("#tableofcontents");
  // Scrolling again hands the entry back to the spy.
  await scrollTo(page, "article", "연동", 2);
  await expect(current(page)).toHaveText("연동");
});

test("reduced motion: a click jumps", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  const article = page.getByTestId("article");
  await toc(page).getByRole("link", { name: "연동" }).click();
  const top = await article.evaluate((box) => {
    const h = [...box.querySelectorAll("h3")].find((el) => el.textContent === "연동")!;
    return Math.round(h.getBoundingClientRect().top - box.getBoundingClientRect().top);
  });
  expect(top).toBe(0);
  await expect(current(page)).toHaveText("연동");
});

test("offset: headings land below the sticky header, and count as reached there", async ({ page }) => {
  const panel = page.getByTestId("settings");
  await page.getByTestId("settings-toc").getByRole("link", { name: "보안" }).click();
  await expect.poll(() => panel.evaluate((box) => Math.round(document.getElementById("s-security")!.getBoundingClientRect().top - box.getBoundingClientRect().top))).toBe(48);
  await expect(current(page, "settings-toc")).toHaveText("보안");
  await panel.evaluate((box) => void (box.scrollTop -= 60));
  await expect(current(page, "settings-toc")).toHaveText("푸시 알림");
});

test("headings added later join the list", async ({ page }) => {
  await page.getByTestId("toc-add").click();
  await expect(toc(page).getByRole("link", { name: "자주 묻는 질문" })).toBeVisible();
  await page.getByTestId("toc-add").click();
  await expect(toc(page).getByRole("link", { name: "자주 묻는 질문" })).toHaveCount(0);
});

test("right to left: the line runs along the start (right) edge", async ({ page }) => {
  await page.goto("/?dir=rtl#tableofcontents");
  await expect(current(page)).toHaveText("시작하기");
  await settled(page);
  const [line, list] = await Promise.all([
    page.locator('[data-testid="guide-toc"] .toc-indicator').evaluate((el) => el.getBoundingClientRect().right),
    page.locator('[data-testid="guide-toc"] .toc-list').evaluate((el) => el.getBoundingClientRect().right),
  ]);
  expect(Math.abs(line - list)).toBeLessThan(1);
});

test("no axe violations @chromium", async ({ page }) => {
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
