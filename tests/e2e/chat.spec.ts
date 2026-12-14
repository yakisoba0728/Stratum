import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "./axe";

// Chat parts (playground/pages/chat.tsx): a support conversation that opens at the newest message, follows new ones,
// holds still when scrolled up (with a "새 메시지 N개" button), keeps its place when older messages load above; the
// composer (Enter sends, Shift+Enter a new line, IME composition never sends; it grows), a failed send and its retry,
// an upload's progress, typing (still under reduced motion); a streamed answer read out by sentence.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#chat`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const log = (page: Page) => page.getByTestId("support");
const box = (page: Page) => page.getByTestId("composer");
const atEnd = (page: Page) => log(page).evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop <= 2);

test("opens at the newest message; a sent one is followed, Shift+Enter is a new line @cross", async ({ page }) => {
  await expect(log(page)).toHaveAttribute("role", "log");
  expect(await atEnd(page)).toBe(true);
  await box(page).click();
  await page.keyboard.type("첫 줄");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("둘째 줄");
  await expect(box(page)).toHaveValue("첫 줄\n둘째 줄");
  // The field grew to two lines: read once its height transition is over (right after the key it was still 36px).
  await settled(page);
  const h1 = (await box(page).boundingBox())!.height;
  expect(h1).toBeGreaterThan(40);
  await page.keyboard.press("Enter");
  await expect(box(page)).toHaveValue("");
  await expect(log(page).locator(".message[data-side=sent]").last()).toContainText("첫 줄\n둘째 줄");
  await expect.poll(() => atEnd(page)).toBe(true);
  // Delivery: sending, then sent, then read; the agent types, then answers (followed).
  await expect(log(page).locator(".message[data-side=sent]").last()).toHaveAttribute("data-status", "read", { timeout: 3000 });
  await expect(log(page).locator(".message-list-footer [role=status]")).toHaveText(/상담원님이 입력 중/);
  await expect(log(page).locator(".message[data-side=received]").last()).toContainText("잠시만 기다려", { timeout: 4000 });
  await expect.poll(() => atEnd(page)).toBe(true);
});

test("the Enter that ends a Korean composition doesn't send @chromium", async ({ page }) => {
  await box(page).click();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "ㅇ", selectionStart: 1, selectionEnd: 1 });
  await cdp.send("Input.imeSetComposition", { text: "안", selectionStart: 1, selectionEnd: 1 });
  await cdp.send("Input.insertText", { text: "안" });
  await expect(box(page)).toHaveValue("안");
  // A real Enter afterwards sends; the composing Enter itself is covered by the unit tests (CDP can't send one).
  await page.keyboard.press("Enter");
  await expect(box(page)).toHaveValue("");
  await expect(log(page).locator(".message[data-side=sent]").last()).toContainText("안");
});

test("scrolled up: arrivals don't move the view; the button counts them and goes back down @cross", async ({ page }) => {
  await log(page).hover();
  await page.mouse.wheel(0, -500);
  await expect(page.getByRole("button", { name: "맨 아래로" })).toBeVisible();
  // Read where the wheel comes to rest: its scroll is animated (WebKit keeps going after the button shows), and the
  // list holds corrections for messages measured above the view until it stops (then writes them, view unmoved).
  const resting = () => log(page).evaluate((el) => new Promise<boolean>((r) => {
    const a = el.scrollTop;
    setTimeout(() => r(el.scrollTop === a), 300);
  }));
  await expect.poll(resting).toBe(true);
  const top = await log(page).evaluate((el) => el.scrollTop);
  await page.getByTestId("incoming").evaluate((b: HTMLElement) => b.click());
  await page.getByTestId("incoming").evaluate((b: HTMLElement) => b.click());
  await expect(page.getByRole("button", { name: "새 메시지 2개" })).toBeVisible();
  expect(Math.abs((await log(page).evaluate((el) => el.scrollTop)) - top)).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "새 메시지 2개" }).click();
  await expect.poll(() => atEnd(page)).toBe(true);
  await expect(page.getByRole("button", { name: /새 메시지|맨 아래로/ })).toHaveCount(0);
});

test("older messages load at the top; the message read stays where it was @cross", async ({ page }) => {
  await log(page).evaluate((el) => (el.scrollTop = 0));
  // The demo answers after 600ms. Read once the list is busy, by when it has drawn the rows at the top (the "loading"
  // row above them): the first message there, by the demo's message id (its text repeats, and its avatar and name go
  // once older messages from the same side join its group), and where it sits in the scroller.
  await expect(log(page)).toHaveAttribute("aria-busy", "true");
  const where = (sel: string) => log(page).evaluate((el, sel) => {
    const m = el.querySelector<HTMLElement>(sel)!;
    return { id: m.dataset.id!, top: m.getBoundingClientRect().top - el.getBoundingClientRect().top };
  }, sel);
  const before = await where(".message[data-id]");
  await expect(log(page)).not.toHaveAttribute("aria-busy", "true", { timeout: 4000 });
  const same = log(page).locator(`.message[data-id="${before.id}"]`);
  await expect(same).toHaveCount(1);
  await expect(same).toBeInViewport();
  // In the same place: 12 older messages came above it, and the "loading" row above went (polled: the new rows are
  // measured a frame later, each correction keeping it in place again).
  await expect.poll(async () => Math.abs((await where(`.message[data-id="${before.id}"]`)).top - before.top)).toBeLessThanOrEqual(2);
  expect(await log(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(300);
});

test("a failed send shows in words and retries", async ({ page }) => {
  await box(page).fill("이건 실패할 메시지");
  await box(page).press("Enter");
  const msg = log(page).locator(".message[data-side=sent]").last();
  await expect(msg).toHaveAttribute("data-status", "failed");
  await expect(msg.getByText("보내지 못했습니다")).toBeVisible();
  await msg.getByRole("button", { name: "다시 보내기" }).click();
  await expect(msg).toHaveAttribute("data-status", "sent");
});

test("an upload shows its progress, then the file card", async ({ page }) => {
  await page.getByTestId("attach").click();
  const att = log(page).locator(".attachment").last();
  await expect(att.getByRole("progressbar")).toBeVisible();
  await expect(att.getByRole("button", { name: /올리기 취소/ })).toBeVisible();
  await expect(att.getByRole("progressbar")).toHaveCount(0, { timeout: 3000 });
  // The size, as Intl formats bytes ("470.8kB").
  await expect(att).toContainText(/\d kB|\dkB/);
});

test("typing dots pulse, and stand still under reduced motion", async ({ page }) => {
  await box(page).fill("질문");
  await box(page).press("Enter");
  const dot = log(page).locator(".typing-dot").first();
  await expect(dot).toBeVisible({ timeout: 3000 });
  expect(await dot.evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await dot.evaluate((el) => el.getAnimations().length)).toBe(0);
});

test("a streamed answer grows smoothly and is read by sentence, not by character", async ({ page }) => {
  const q = page.getByTestId("assistant-composer");
  await q.fill("영수증은 어디서 받나요?");
  await page.keyboard.press("Control+Enter");
  const answer = page.getByTestId("answer-0");
  await expect(answer.locator(".streaming-caret")).toBeVisible();
  // While streaming, the hidden log holds whole sentences only.
  await expect(answer.getByRole("log").locator("p").first()).toHaveText(/다\.$/, { timeout: 6000 });
  await expect(answer.locator(".streaming-caret")).toHaveCount(0, { timeout: 10000 });
  await expect(answer).toContainText("하루 안에 끝납니다.");
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
