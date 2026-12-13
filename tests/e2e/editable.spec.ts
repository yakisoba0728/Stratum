import { test, expect, type Page, settled, stretch, release } from "./fixtures";
import AxeBuilder from "./axe";

// Editable (playground/pages/editable.tsx): the input opens where the text was (no shift), Enter / Escape / leaving,
// focus going back, the async save and its revert, Field validation, the double-click mode, Korean IME and reduced
// motion.

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#editable`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const TITLE = '[data-testid="title"]';
const TEAM = '[data-testid="team"]';
const preview = (page: Page, root: string) => page.locator(`${root} .editable-preview`);
const input = (page: Page, root: string) => page.locator(`${root} .editable-input`);
/** The text's own box: where the glyphs start, and the line box. */
const textBox = (page: Page, root: string, sel: string) =>
  page.locator(`${root} ${sel}`).evaluate((el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return { x: r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft), y: r.top, w: r.width, h: r.height, font: cs.fontSize };
  });

test("the input opens in the preview's box at the heading's size: nothing moves", async ({ page }) => {
  const before = await textBox(page, TITLE, ".editable-preview");
  await preview(page, TITLE).click();
  await expect(input(page, TITLE)).toBeFocused();
  const after = await textBox(page, TITLE, ".editable-input");
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.y).toBeCloseTo(before.y, 0);
  expect(after.w).toBeCloseTo(before.w, 0);
  expect(after.h).toBeCloseTo(before.h, 0);
  expect(after.font).toBe(before.font);
  // The text is selected, ready to be replaced.
  expect(await input(page, TITLE).evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd, el.value.length])).toEqual([0, 7, 7]);
});

test("Enter saves (after the async save) and focus comes back; Escape cancels", async ({ page }) => {
  await preview(page, TITLE).click();
  await page.keyboard.type("4분기 로드맵");
  await page.keyboard.press("Enter");
  await expect(preview(page, TITLE)).toBeFocused();
  await expect(preview(page, TITLE)).toHaveAttribute("aria-busy", "true");
  await expect(page.locator(`${TITLE} .editable-spinner`)).toBeVisible();
  await expect(preview(page, TITLE)).not.toHaveAttribute("aria-busy", { timeout: 5000 });
  await expect(preview(page, TITLE)).toHaveText("4분기 로드맵");

  await page.keyboard.press("Enter");
  await expect(input(page, TITLE)).toBeFocused();
  await page.keyboard.type("버릴 글");
  await page.keyboard.press("Escape");
  await expect(preview(page, TITLE)).toBeFocused();
  await expect(preview(page, TITLE)).toHaveText("4분기 로드맵");
});

test("a failed save puts the old title back, shakes the preview and announces it", async ({ page }) => {
  await preview(page, TITLE).click();
  await page.keyboard.type("실패할 제목");
  // The shake lasts --dur-slow (320ms), less than the waits below: stretched, it is still going when looked at.
  await stretch(page);
  await page.keyboard.press("Enter");
  await expect(preview(page, TITLE)).toHaveText("실패할 제목");
  await expect(preview(page, TITLE)).toHaveText("3분기 로드맵", { timeout: 5000 });
  await expect(page.locator(`${TITLE} .editable-status`)).toHaveText(/저장하지 못했습니다/);
  await expect(page.getByTestId("title-error")).toHaveText("서버 오류");
  expect(await preview(page, TITLE).evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0);
  await release(page);
  await preview(page, TITLE).evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
  await settled(page);
});

test("leaving the input saves; clicking elsewhere keeps focus there", async ({ page }) => {
  const F = '[data-testid="file-회의록.docx"]';
  await preview(page, F).dblclick();
  await page.keyboard.type("주간 회의록.docx");
  await page.locator("h1").click();
  await expect(preview(page, F)).toHaveText("주간 회의록.docx");
  await expect(preview(page, F)).not.toBeFocused();
});

test("double-click mode: a single click doesn't open it, Enter does", async ({ page }) => {
  const F = '[data-testid="file-보고서.pdf"]';
  await preview(page, F).click();
  await expect(input(page, F)).toHaveCount(0);
  await preview(page, F).focus();
  await page.keyboard.press("Enter");
  await expect(input(page, F)).toBeFocused();
});

test("inside a Field: an empty name keeps the input open with the message under it, and the box shakes", async ({ page }) => {
  await preview(page, TEAM).click();
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Enter");
  await expect(input(page, TEAM)).toBeFocused();
  await expect(input(page, TEAM)).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator(".field:has([data-testid=team]) .field-error")).toBeVisible();
  await page.keyboard.type("디");
  await page.keyboard.press("Enter");
  await expect(page.locator(".field:has([data-testid=team]) .field-error")).toContainText("두 글자");
  await page.keyboard.type("자인팀");
  await page.keyboard.press("Enter");
  await expect(preview(page, TEAM)).toHaveText("디자인팀");
  await expect(preview(page, TEAM)).toBeFocused();
});

test("multiline: Enter adds a line, ⌘/Ctrl+Enter saves; the ✓ button saves without the input blurring first", async ({ page }) => {
  const D = '[data-testid="desc"]';
  await preview(page, D).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("담당: 김하나");
  await expect(input(page, D)).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(preview(page, D)).toContainText("담당: 김하나");
  await preview(page, D).click();
  await page.keyboard.type("한 줄로");
  await page.locator(`${D} .editable-controls button`).first().click();
  await expect(preview(page, D)).toHaveText("한 줄로");
});

test("Korean IME: a composition stays in the input; the Enter after it saves @chromium", async ({ page }) => {
  // (The Enter that ends a composition, isComposing, is covered by the unit test: CDP can't send that key.)
  const F = '[data-testid="file-예산.xlsx"]';
  await preview(page, F).dblclick();
  await page.keyboard.press("ControlOrMeta+a");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "ㅇ", selectionStart: 1, selectionEnd: 1 });
  await cdp.send("Input.imeSetComposition", { text: "예", selectionStart: 1, selectionEnd: 1 });
  await expect(input(page, F)).toHaveValue("예");
  await cdp.send("Input.insertText", { text: "예산안.xlsx" });
  await expect(input(page, F)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(preview(page, F)).toHaveText("예산안.xlsx");
});

test("reduced motion: no shake on a failed save", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await preview(page, TITLE).click();
  await page.keyboard.type("실패");
  await page.keyboard.press("Enter");
  await expect(preview(page, TITLE)).toHaveText("3분기 로드맵", { timeout: 5000 });
  expect(await preview(page, TITLE).evaluate((el) => el.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator(`${TEAM} .editable-preview`).click();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
