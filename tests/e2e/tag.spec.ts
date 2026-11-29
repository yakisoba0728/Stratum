import { test, expect, type Page, stretch, scrub, release, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Tag and TagGroup (playground/pages/tag.tsx): the chip looks like TagInput's, tones as Badge; the group is a grid with
// one Tab stop, arrow keys, Space/Enter selection and Delete removal (fade out + the rest slide).

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#tag`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const REMOVE = '[data-testid="group-remove"]';
const row = (group: string, n: number) => `${group} > [role="row"]:nth-child(${n})`;
const labels = (page: Page, group: string) => page.locator(`${group} > [role="row"] .tag-label`);
const focusedValue = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.value ?? document.activeElement?.getAttribute("role"));

test("chips: TagInput's size, Badge's tones, even padding without a remove button", async ({ page }) => {
  const tags = page.locator('[data-testid="static"] > .tag');
  const h = await tags.first().evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBe(26); // --chip
  const sm = await page.locator('[data-testid="static"] > .tag-sm').evaluate((el) => el.getBoundingClientRect().height);
  expect(sm).toBe(22);
  const pads = await tags.first().evaluate((el) => [getComputedStyle(el).paddingInlineStart, getComputedStyle(el).paddingInlineEnd]);
  expect(pads).toEqual(["8px", "8px"]);
  const colours = await tags.evaluateAll((els) => els.slice(0, 5).map((el) => getComputedStyle(el).color));
  expect(new Set(colours).size).toBe(5);
  // A removable chip keeps the narrow end padding for its × button, as in TagInput.
  expect(await page.locator('[data-testid="filters"] > .tag').first().evaluate((el) => getComputedStyle(el).paddingInlineEnd)).toBe("2px");
});

test("Tag: the × removes; a selectable tag is a toggle button", async ({ page }) => {
  await page.locator('[data-testid="filters"] .tag-remove').first().click();
  await expect(page.locator('[data-testid="filters"] .tag-label')).toHaveText(["이미지", "지난 7일"]);
  const toggle = page.getByTestId("toggle");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle.locator(".tag-check")).toHaveCount(1);
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test("group: one Tab stop, arrows/Home/End move, Delete removes and focus moves on; the removed chip fades while the rest slide", async ({ page }) => {
  await page.locator(row(REMOVE, 1)).focus();
  await page.keyboard.press("ArrowRight");
  expect(await focusedValue(page)).toBe("긴급");
  await page.keyboard.press("End");
  expect(await focusedValue(page)).toBe("번역");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  expect(await focusedValue(page)).toBe("긴급");
  // Only the focused chip is in the Tab order.
  expect(await page.locator(`${REMOVE} > [role="row"][tabindex="0"]`).count()).toBe(1);

  await stretch(page);
  const before = await page.locator(row(REMOVE, 3)).evaluate((el) => el.getBoundingClientRect().left);
  await page.keyboard.press("Delete");
  await expect(labels(page, REMOVE)).toHaveText(["디자인", "다음 주", "결제", "회의록", "번역"]);
  expect(await focusedValue(page)).toBe("다음 주");
  const read = () =>
    page.locator(REMOVE).evaluate((el) => {
      const ghost = el.querySelector<HTMLElement>(".tag-ghosts > .tag");
      const next = el.querySelector<HTMLElement>('[data-value="다음 주"]')!;
      return { ghost: ghost ? +getComputedStyle(ghost).opacity : -1, left: next.getBoundingClientRect().left };
    });
  const frames = await scrub(page, REMOVE, 10, read);
  await release(page);
  // The copy fades out where the chip was; the next chip slides from its old place to the new one, without overshoot.
  expect(frames[0]!.ghost).toBeGreaterThan(0.9);
  expect(frames.some((f) => f.ghost > 0.05 && f.ghost < 0.9)).toBe(true);
  expect(frames[0]!.left).toBeCloseTo(before, 0);
  const after = frames.at(-1)!.left;
  expect(after).toBeLessThan(before - 20);
  for (let i = 1; i < frames.length; i++) {
    expect(frames[i]!.left).toBeLessThanOrEqual(frames[i - 1]!.left + 0.5);
    expect(frames[i]!.left).toBeGreaterThanOrEqual(after - 0.5);
  }
  await settled(page);
  await expect(page.locator(`${REMOVE} .tag-ghosts > *`)).toHaveCount(0);

  // Backspace too; the last one: focus to the new last.
  await page.keyboard.press("End");
  await page.keyboard.press("Backspace");
  expect(await focusedValue(page)).toBe("회의록");
  await expect(page.locator(`${REMOVE} + .tag-group-status`)).toHaveText("번역 삭제함");
});

test("group: the × removes by pointer without moving focus there; all gone shows the empty text", async ({ page }) => {
  await page.locator(`${REMOVE} [data-value="긴급"] .tag-remove`).click();
  await expect(labels(page, REMOVE)).toHaveCount(5);
  for (let i = 0; i < 5; i++) await page.locator(`${REMOVE} > [role="row"]:first-child .tag-remove`).click();
  await expect(page.locator(`${REMOVE} .tag-group-empty`)).toHaveText("태그 없음");
  await page.getByTestId("reset").click();
  await expect(labels(page, REMOVE)).toHaveCount(6);
});

test("single selection: the selected tag is the Tab stop; Space selects, disabled is skipped, a click selects", async ({ page }) => {
  const S = '[data-testid="group-single"]';
  await expect(page.locator(`${S} > [role="row"][tabindex="0"]`)).toHaveAttribute("data-value", "m");
  await page.locator(`${S} [data-value="m"]`).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("single-value")).toHaveText("고른 사이즈: l");
  await expect(page.locator(`${S} [data-value="l"]`)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(`${S} [data-value="m"]`)).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("ArrowRight"); // XL is disabled: stays on L
  expect(await focusedValue(page)).toBe("l");
  // Playwright won't click an aria-disabled element (not "enabled"): press the real mouse on it instead.
  const xl = (await page.locator(`${S} [data-value="xl"]`).boundingBox())!;
  await page.mouse.click(xl.x + xl.width / 2, xl.y + xl.height / 2);
  expect(await focusedValue(page)).toBe("l"); // a disabled tag doesn't take focus from a click either
  await expect(page.getByTestId("single-value")).toHaveText("고른 사이즈: l");
  await page.locator(`${S} [data-value="s"]`).click();
  await expect(page.getByTestId("single-value")).toHaveText("고른 사이즈: s");
  await page.keyboard.press("Enter"); // again: deselects
  await expect(page.getByTestId("single-value")).toHaveText("고른 사이즈: 없음");
});

test("multiple selection: a tick pops in on a spring next to the label", async ({ page }) => {
  const M = '[data-testid="group-multi"]';
  await stretch(page);
  await page.locator(`${M} [data-value="photo"]`).click();
  const check = `${M} [data-value="photo"] .tag-check`;
  // At rest the tick has no scale of its own: the computed value is "none" (1).
  const scale = () => page.locator(check).evaluate((el) => { const s = getComputedStyle(el).scale; return s === "none" ? 1 : parseFloat(s); });
  const frames = await scrub(page, check, 12, scale);
  await release(page);
  expect(frames[0]!).toBeLessThan(0.6);
  expect(Math.max(...frames)).toBeGreaterThan(1); // the spring's overshoot
  expect(frames.at(-1)!).toBeCloseTo(1, 2);
  await expect(page.getByTestId("multi-value")).toHaveText("고른 관심사: travel, photo");
  await expect(page.locator(M)).toHaveAttribute("aria-multiselectable", "true");
});

test("right to left: ← moves to the next tag", async ({ page }) => {
  await go(page, "?dir=rtl");
  const M = '[data-testid="group-multi"]';
  const [a, b] = await page.locator(M).evaluate((el) => [...el.querySelectorAll('[role="row"]')].slice(0, 2).map((r) => r.getBoundingClientRect().left));
  expect(a!).toBeGreaterThan(b!);
  await page.locator(`${M} [data-value="travel"]`).focus();
  await page.keyboard.press("ArrowLeft");
  expect(await focusedValue(page)).toBe("music");
  await page.keyboard.press("ArrowRight");
  expect(await focusedValue(page)).toBe("travel");
});

test("reduced motion: a removed tag goes at once (no copy, no slide)", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await page.locator(row(REMOVE, 2)).focus();
  await page.keyboard.press("Delete");
  await expect(labels(page, REMOVE)).toHaveCount(5);
  await expect(page.locator(`${REMOVE} .tag-ghosts > *`)).toHaveCount(0);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await page.locator(REMOVE).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="group-multi"] [data-value="photo"]').click();
  await page.locator('[data-testid="toggle"]').click();
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
