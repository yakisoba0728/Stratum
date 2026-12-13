import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "./axe";

// Mentions (playground/pages/mentions.tsx): a code review comment with @people and #issues (who gets notified, what
// was picked), a directory searched on a "server" (400ms answers, aborted requests counted), and a task form (Field,
// name, limit, reset). Real typing: the list opens at the caret's line, filters (Korean initials too), ↑↓ Enter Tab
// Escape, a pointer pick, Korean IME composition that never opens it, and the form's submit and reset.

const go = async (page: Page) => {
  await page.goto("/#mentions");
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const review = (page: Page) => page.getByTestId("review");
const listFor = (page: Page, testId: string) => page.getByTestId(testId).locator("xpath=ancestor::div[contains(@class,'mentions')][1]").getByRole("listbox");

test("@ opens suggestions under the caret's line; initials filter; Enter inserts and notifies @cross", async ({ page }) => {
  await review(page).click();
  await page.keyboard.type("확인 부탁 @");
  const list = listFor(page, "review");
  await expect(list).toBeVisible();
  await expect(list.getByRole("option")).toHaveCount(5);
  // The list hangs under the line, starting near the "@" (not at the textarea's start).
  const [t, l] = [(await review(page).boundingBox())!, (await list.boundingBox())!];
  expect(l.y).toBeGreaterThan(t.y + 10);
  expect(l.x).toBeGreaterThan(t.x + 40);
  await expect(review(page)).toHaveAttribute("aria-activedescendant", /.+/);
  await page.keyboard.type("ㅇㄷ");
  await expect(list.getByRole("option")).toHaveText([/이도윤/]);
  await page.keyboard.press("Enter");
  await expect(review(page)).toHaveValue("확인 부탁 @이도윤 ");
  await expect(list).toBeHidden();
  await expect(page.getByTestId("review-notify")).toHaveText("알림 받을 사람: 이도윤");
  await expect(page.getByTestId("review-picked")).toHaveText("@이도윤");
  // Enter with the list closed is a new line.
  await page.keyboard.press("Enter");
  await expect(review(page)).toHaveValue("확인 부탁 @이도윤 \n");
});

test("# for issues, in groups; Tab inserts; ↑ goes to the last enabled person; Escape closes @cross", async ({ page }) => {
  await review(page).click();
  await page.keyboard.type("#결제");
  const list = listFor(page, "review");
  await expect(list.getByRole("option")).toHaveText([/#1024 결제 영수증 중복 발행/]);
  await page.keyboard.press("Tab");
  await expect(review(page)).toHaveValue("#1024 ");
  await expect(review(page)).toBeFocused();
  await page.keyboard.type("@");
  await page.keyboard.press("ArrowUp");
  await expect(list.locator("[role=option][data-active]")).toContainText("최유나"); // 정민재 is disabled
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(review(page)).toBeFocused();
  // Closed until the caret leaves that mention.
  await page.keyboard.type("최");
  await expect(list).toBeHidden();
  await page.keyboard.type(" @");
  await expect(list).toBeVisible();
});

test("a mention on a later line opens under that line; a pointer pick keeps focus @cross", async ({ page }) => {
  await review(page).click();
  await page.keyboard.type("첫 줄");
  await page.keyboard.press("Enter");
  await page.keyboard.type("둘째 줄");
  await page.keyboard.press("Enter");
  await page.keyboard.type("@");
  const list = listFor(page, "review");
  await expect(list).toBeVisible();
  const t = (await review(page).boundingBox())!;
  const line = await review(page).evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
  expect((await list.boundingBox())!.y).toBeGreaterThan(t.y + line * 2.5);
  await list.getByRole("option", { name: /박서준/ }).click();
  await expect(review(page)).toHaveValue("첫 줄\n둘째 줄\n@박서준 ");
  await expect(review(page)).toBeFocused();
});

test("an @ composed through an IME doesn't open the list until the composition ends; Hangul still filters @chromium", async ({ page }) => {
  await review(page).click();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "@", selectionStart: 1, selectionEnd: 1 });
  const list = listFor(page, "review");
  await expect(list).toBeHidden();
  await cdp.send("Input.insertText", { text: "@" });
  await expect(list).toBeVisible();
  for (const step of ["ㄱ", "기", "김"]) await cdp.send("Input.imeSetComposition", { text: step, selectionStart: 1, selectionEnd: 1 });
  await expect(list.getByRole("option")).toHaveText([/김하나/]);
  await cdp.send("Input.insertText", { text: "김" });
  await page.keyboard.press("Enter");
  await expect(review(page)).toHaveValue("@김하나 ");
});

test("server suggestions: loading, then results; a fast-typed query asks once @cross", async ({ page }) => {
  const box = page.getByTestId("directory");
  await box.click();
  await page.keyboard.type("@김");
  const list = listFor(page, "directory");
  // Loading: the popover shows the loading row under a listbox that is still empty (no height yet) and busy.
  await expect(page.getByText("찾는 중…")).toBeVisible();
  await expect(list).toHaveAttribute("aria-busy", "true");
  await expect(list.getByRole("option").first()).toContainText("김", { timeout: 3000 });
  await expect(list).not.toHaveAttribute("aria-busy");
  await expect(page.getByText("찾는 중…")).toBeHidden();
  await expect(page.getByTestId("directory-calls")).toHaveText("서버 요청 1번");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(box).toHaveValue(/^@김\S+ $/);
});

test("the form: Field label, submit with the mention, reset to the first text @cross", async ({ page }) => {
  const desc = page.getByRole("textbox", { name: "설명" });
  await expect(desc).toHaveAttribute("name", "desc");
  await desc.click();
  await page.keyboard.press("End");
  await page.keyboard.type("@박");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "만들기" }).click();
  await expect(page.getByTestId("task-output")).toHaveText("담당: @박서준 ");
  await page.getByTestId("task-reset").click();
  await expect(desc).toHaveValue("담당: ");
});

test("no axe violations with the list open @chromium", async ({ page }) => {
  await review(page).click();
  await page.keyboard.type("@");
  await expect(listFor(page, "review")).toBeVisible();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
