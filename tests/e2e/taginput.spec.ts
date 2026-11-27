import { test, expect, type Page, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#taginput");
  await page.evaluate(() => document.fonts.ready);
});

/** The computed transform of the first match. */
const transform = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).transform);
const settle = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
const box = '.field:has([data-testid="labels"]) .tag-input';
/** How many removed chips are fading in the ghost layer, and where the 문서 chip is drawn. */
const ghostsAndLeft = (page: Page) =>
  page.locator(box).evaluate((el) => [el.querySelectorAll(".tag-ghosts > .tag").length, el.querySelector('[data-tag="문서"]')!.getBoundingClientRect().left]);
const moved = (t: string) => t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)";
const chips = (page: Page) => page.locator(`${box} .tag-input-list .tag-label`);
const log = (page: Page) => page.getByTestId("log");

test("Enter and comma add, a duplicate is refused with a shake, Backspace in the empty input removes the last", async ({ page }) => {
  const input = page.getByTestId("labels");
  await input.click();
  await page.keyboard.type("디자인");
  await page.keyboard.press("Enter");
  await page.keyboard.type("회의록,예산,");
  await expect(chips(page)).toHaveText(["긴급", "문서", "다음 주", "디자인", "회의록", "예산"]);
  await expect(input).toHaveValue("");
  // The duplicate's chip shakes (a transform runs on it) and nothing is added.
  await stretch(page);
  await page.keyboard.type("긴급");
  await page.keyboard.press("Enter");
  const xs = await scrub(page, `${box} [data-tag="긴급"]`, 8, () => transform(page, `${box} [data-tag="긴급"]`));
  await release(page);
  expect(xs.some(moved)).toBe(true);
  await expect(chips(page)).toHaveCount(6);
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(chips(page)).toHaveText(["긴급", "문서", "다음 주", "디자인"]);
  await expect(log(page)).toHaveText('라벨=["긴급","문서","다음 주","디자인"]');
  await expect(input).toBeFocused();
});

test("← walks into the chips; arrows move, Delete and Backspace remove, focus stays nearby", async ({ page }) => {
  const input = page.getByTestId("labels");
  await input.click();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("button", { name: "다음 주 삭제" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("button", { name: "긴급 삭제" })).toBeFocused();
  // The focused chip shows the accent ring.
  expect(await page.locator(`${box} [data-tag="긴급"]`).evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
  await page.keyboard.press("Delete");
  await expect(page.getByRole("button", { name: "문서 삭제" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Backspace");
  await expect(page.getByRole("button", { name: "문서 삭제" })).toBeFocused();
  await expect(chips(page)).toHaveText(["문서"]);
  await page.keyboard.press("ArrowRight");
  await expect(input).toBeFocused();
  await page.getByRole("button", { name: "문서 삭제" }).click();
  await expect(chips(page)).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(log(page)).toHaveText("라벨=[]");
});

test("a new chip pops in; a removed one fades out while the rest slide into place", async ({ page }) => {
  const input = page.getByTestId("labels");
  await input.click();
  await stretch(page);
  await page.keyboard.type("새 항목");
  await page.keyboard.press("Enter");
  const fresh = page.locator(`${box} [data-tag="새 항목"]`);
  const pop = await scrub(page, `${box} [data-tag="새 항목"]`, 8, () => fresh.evaluate((el) => getComputedStyle(el).scale));
  await release(page);
  expect(pop.some((s) => s !== "none" && Number(s) < 0.98), pop.join()).toBe(true);
  await settle(page);
  expect(await page.locator(`${box} [data-tag="새 항목"]`).evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(none|1)$/);
  // Removing the first chip: a ghost fades where it stood, the next chip slides left from its old place.
  const before = (await page.locator(`${box} [data-tag="문서"]`).boundingBox())!;
  await stretch(page);
  await page.getByRole("button", { name: "긴급 삭제" }).click();
  const frames = await scrub(page, box, 10, () => ghostsAndLeft(page));
  await release(page);
  const after = (await page.locator(`${box} [data-tag="문서"]`).boundingBox())!;
  expect(after.x).toBeLessThan(before.x - 20);
  expect(frames.some((f) => f[0] === 1)).toBe(true);
  expect(frames.some((f) => f[1] < before.x - 1 && f[1] > after.x + 1), JSON.stringify(frames)).toBe(true);
  await expect(page.locator(`${box} .tag-ghosts > *`)).toHaveCount(0);
});

test("reduced motion: no pop, no ghost, no slide", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("labels").click();
  await stretch(page);
  await page.getByRole("button", { name: "긴급 삭제" }).click();
  await seek(page, 0.5, box); // mid-way through anything that runs
  const [ghosts, mid] = await ghostsAndLeft(page);
  await release(page);
  expect(ghosts).toBe(0);
  expect(mid).toBeCloseTo((await ghostsAndLeft(page))[1], 0); // already where it ends up
});

test("suggestions: type, ↓, Enter adds one; the form submits every tag", async ({ page }) => {
  const input = page.getByTestId("skills");
  await input.click();
  await page.keyboard.type("ㄷ");
  const list = page.locator(".combobox-list:popover-open");
  await expect(list.getByRole("option")).toHaveText(["디자인", "디자인 시스템", "데이터 분석", "고객 응대"]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator('.field:has([data-testid="skills"]) .tag-label')).toHaveText(["번역", "디자인 시스템"]);
  await expect(list).toHaveCount(0);
  // Free text still goes in as typed.
  await page.keyboard.type("캘리그라피");
  await page.keyboard.press("Enter");
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("sent")).toHaveText("번역, 디자인 시스템, 캘리그라피");
});

test("on a phone the box wraps its chips without pushing the page sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const input = page.getByTestId("labels");
  await input.scrollIntoViewIfNeeded();
  await input.click();
  await page.keyboard.type("아주 긴 이름의 라벨 하나, 그리고 또 하나의 라벨, 세 번째,");
  await expect(chips(page)).toHaveCount(6);
  const b = (await page.locator(box).boundingBox())!;
  expect(b.x + b.width).toBeLessThanOrEqual(390);
  expect(b.height).toBeGreaterThan(60);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

const invite = '.field:has([data-testid="invite"])';
const inviteChips = (page: Page) => page.locator(`${invite} .tag-input-list .tag-label`);
/** A paste of plain text with the events a real paste fires (Playwright has no clipboard in WebKit and Firefox). */
const paste = (page: Page, selector: string, text: string) =>
  page.locator(selector).evaluate((el, t) => {
    const e = new ClipboardEvent("paste", { bubbles: true, cancelable: true });
    // Firefox ignores `clipboardData` in the init dict, so set it on the event itself.
    Object.defineProperty(e, "clipboardData", { value: { getData: () => t } });
    el.dispatchEvent(e);
  }, text);

test("validate: a refused value shakes the box, shows its reason as an error and stays to be fixed", async ({ page }) => {
  const input = page.getByTestId("invite");
  await input.click();
  await page.keyboard.type("jisu");
  await stretch(page);
  await page.keyboard.press("Enter");
  const xs = await scrub(page, `${invite} .tag-input`, 8, () => transform(page, `${invite} .tag-input`));
  await release(page);
  expect(xs.some(moved)).toBe(true);
  await expect(inviteChips(page)).toHaveText(["minji@example.com"]);
  await expect(input).toHaveValue("jisu");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  const error = page.locator(`${invite} .field-reveal[data-open] [role=alert]`);
  await expect(error).toHaveText("jisu: 이메일 주소 형식이 아닙니다.");
  expect((await input.getAttribute("aria-describedby"))!.split(" ")).toContain(await error.getAttribute("id"));
  // Fixing the text clears the error; Enter adds it.
  await page.keyboard.type("@example.com");
  await expect(input).not.toHaveAttribute("aria-invalid");
  await expect(page.locator(`${invite} .field-reveal[data-open] [role=alert]`)).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(inviteChips(page)).toHaveText(["minji@example.com", "jisu@example.com"]);
});

test("max: a pasted list fills up to the limit, the input locks with a note, Backspace opens it again", async ({ page }) => {
  const input = page.getByTestId("invite");
  await input.click();
  await paste(page, '[data-testid="invite"]', "a@team.io, 오타, b@team.io, c@team.io, d@team.io");
  // Valid ones go in up to four; the refused and the extra wait in the input.
  await expect(inviteChips(page)).toHaveText(["minji@example.com", "a@team.io", "b@team.io", "c@team.io"]);
  await expect(input).toHaveValue("오타, d@team.io");
  await expect(page.locator(`${invite} .field-reveal[data-open] [role=alert]`)).toHaveText("오타: 이메일 주소 형식이 아닙니다.");
  const note = page.locator(`${invite} .field-reveal[data-open] .field-hint`).filter({ hasText: "최대 4개" });
  await expect(note).toBeVisible();
  // Clearing the waiting text locks the full box: typing shakes it and types nothing.
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await expect(input).toHaveValue("");
  await expect(input).toHaveAttribute("readonly");
  expect((await input.getAttribute("aria-describedby"))!.split(" ")).toContain(await note.getAttribute("id"));
  await stretch(page);
  await page.keyboard.type("e");
  const xs = await scrub(page, `${invite} .tag-input`, 8, () => transform(page, `${invite} .tag-input`));
  await release(page);
  expect(xs.some(moved)).toBe(true);
  await expect(input).toHaveValue("");
  await page.keyboard.press("Backspace");
  await expect(inviteChips(page)).toHaveCount(3);
  await expect(input).not.toHaveAttribute("readonly");
  await expect(note).toHaveCount(0);
  await page.keyboard.type("e@team.io,");
  await expect(inviteChips(page)).toHaveText(["minji@example.com", "a@team.io", "b@team.io", "e@team.io"]);
});

test("reduced motion: a refusal does not shake", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("invite").click();
  await page.keyboard.type("x");
  await stretch(page);
  await page.keyboard.press("Enter");
  await seek(page, 0.5, `${invite} .tag-input`); // mid-way through anything that runs
  expect(moved(await transform(page, `${invite} .tag-input`))).toBe(false);
  await release(page);
  await expect(page.locator(`${invite} .field-reveal[data-open] [role=alert]`)).toHaveCount(1);
});

test("no axe violations, with chips focused and suggestions open @chromium", async ({ page }) => {
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await page.getByTestId("labels").click();
  await page.keyboard.press("ArrowLeft");
  await page.getByTestId("skills").click();
  await page.keyboard.type("디");
  await expect(page.locator(".combobox-list:popover-open")).toHaveCount(1);
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
});

test("no axe violations with a refusal and the limit note showing @chromium", async ({ page }) => {
  await page.getByTestId("invite").click();
  await paste(page, '[data-testid="invite"]', "a@b.co, c@d.co, e@f.co, 틀림");
  await expect(page.locator(`${invite} .field-reveal[data-open] [role=alert]`)).toHaveText("틀림: 이메일 주소 형식이 아닙니다.");
  await expect(page.locator(`${invite} .field-reveal[data-open] .field-hint`).filter({ hasText: "최대 4개" })).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
});
