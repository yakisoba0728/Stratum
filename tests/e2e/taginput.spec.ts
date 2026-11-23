import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#taginput");
  await page.evaluate(() => document.fonts.ready);
});

/** Records an expression of the first match every frame for `ms` while `act` runs, to sample mid-animation. */
async function record<T>(page: Page, selector: string, read: string, ms: number, act: () => Promise<unknown>) {
  const done = page.evaluate(
    ([sel, src, dur]) =>
      new Promise<unknown[]>((resolve) => {
        const fn = new Function("el", `return ${src}`) as (el: Element) => unknown;
        const out: unknown[] = [];
        const start = performance.now();
        const tick = () => {
          const el = document.querySelector(sel as string);
          out.push(el ? fn(el) : null);
          if (performance.now() - start < (dur as number)) requestAnimationFrame(tick);
          else resolve(out);
        };
        tick();
      }),
    [selector, read, ms] as const,
  );
  await act();
  return (await done) as T[];
}
const settle = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
const box = '.field:has([data-testid="labels"]) .tag-input';
const chips = (page: Page) => page.locator(`${box} .tag-input-list .tag-label`);
const log = (page: Page) => page.getByTestId("log");

test("Enter and comma add, a duplicate is refused with a shake, Backspace in the empty input removes the last @chromium", async ({ page }) => {
  const input = page.getByTestId("labels");
  await input.click();
  await page.keyboard.type("디자인");
  await page.keyboard.press("Enter");
  await page.keyboard.type("회의록,예산,");
  await expect(chips(page)).toHaveText(["긴급", "문서", "다음 주", "디자인", "회의록", "예산"]);
  await expect(input).toHaveValue("");
  // The duplicate's chip shakes (a transform runs on it) and nothing is added.
  const xs = await record<string>(page, `${box} [data-tag="긴급"]`, "getComputedStyle(el).transform", 400, async () => {
    await page.keyboard.type("긴급");
    await page.keyboard.press("Enter");
  });
  expect(xs.some((t) => t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)")).toBe(true);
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

test("a new chip pops in; a removed one fades out while the rest slide into place @chromium", async ({ page }) => {
  const input = page.getByTestId("labels");
  await input.click();
  // A frame's scale, and whether the pop is running then (a busy machine may skip the middle frames).
  const pop = await record<[number, boolean] | null>(page, `${box} [data-tag="새 항목"]`, "[Number(getComputedStyle(el).scale === 'none' ? 1 : getComputedStyle(el).scale), el.getAnimations().some((a) => a.transitionProperty === 'scale' && a.playState === 'running')]", 500, async () => {
    await page.keyboard.type("새 항목");
    await page.keyboard.press("Enter");
  });
  expect(pop.some((f) => f && (f[0] < 0.98 || f[1]))).toBe(true);
  await settle(page);
  expect(await page.locator(`${box} [data-tag="새 항목"]`).evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(none|1)$/);
  // Removing the first chip: a ghost fades where it stood, the next chip slides left from its old place.
  const before = (await page.locator(`${box} [data-tag="문서"]`).boundingBox())!;
  const frames = await record<[number, number, boolean] | null>(page, `${box}`, "[el.querySelectorAll('.tag-ghosts > .tag').length, el.querySelector('[data-tag=\"문서\"]').getBoundingClientRect().left, el.querySelector('[data-tag=\"문서\"]').getAnimations().some((a) => a.playState === 'running')]", 400, () =>
    page.getByRole("button", { name: "긴급 삭제" }).click(),
  );
  const after = (await page.locator(`${box} [data-tag="문서"]`).boundingBox())!;
  expect(after.x).toBeLessThan(before.x - 20);
  expect(frames.some((f) => f && f[0] === 1)).toBe(true);
  expect(frames.some((f) => f && ((f[1] < before.x - 1 && f[1] > after.x + 1) || f[2]))).toBe(true);
  await expect(page.locator(`${box} .tag-ghosts > *`)).toHaveCount(0);
});

test("reduced motion: no pop, no ghost, no slide @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("labels").click();
  const frames = await record<[number, number]>(page, box, "[el.querySelectorAll('.tag-ghosts > .tag').length, el.querySelector('[data-tag=\"문서\"]').getBoundingClientRect().left]", 300, () =>
    page.getByRole("button", { name: "긴급 삭제" }).click(),
  );
  expect(frames.every((f) => f[0] === 0)).toBe(true);
  expect(new Set(frames.map((f) => Math.round(f[1]))).size).toBeLessThanOrEqual(2);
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
const moved = (t: string) => t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)";
/** A paste of plain text with the events a real paste fires (Playwright has no clipboard in WebKit and Firefox). */
const paste = (page: Page, selector: string, text: string) =>
  page.locator(selector).evaluate((el, t) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", t);
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  }, text);

test("validate: a refused value shakes the box, shows its reason as an error and stays to be fixed @chromium", async ({ page }) => {
  const input = page.getByTestId("invite");
  await input.click();
  await page.keyboard.type("jisu");
  const xs = await record<string>(page, `${invite} .tag-input`, "getComputedStyle(el).transform", 400, () => page.keyboard.press("Enter"));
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

test("max: a pasted list fills up to the limit, the input locks with a note, Backspace opens it again @chromium", async ({ page }) => {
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
  const xs = await record<string>(page, `${invite} .tag-input`, "getComputedStyle(el).transform", 400, () => page.keyboard.type("e"));
  expect(xs.some(moved)).toBe(true);
  await expect(input).toHaveValue("");
  await page.keyboard.press("Backspace");
  await expect(inviteChips(page)).toHaveCount(3);
  await expect(input).not.toHaveAttribute("readonly");
  await expect(note).toHaveCount(0);
  await page.keyboard.type("e@team.io,");
  await expect(inviteChips(page)).toHaveText(["minji@example.com", "a@team.io", "b@team.io", "e@team.io"]);
});

test("reduced motion: a refusal does not shake @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("invite").click();
  await page.keyboard.type("x");
  const xs = await record<string>(page, `${invite} .tag-input`, "getComputedStyle(el).transform", 300, () => page.keyboard.press("Enter"));
  expect(xs.some(moved)).toBe(false);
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
