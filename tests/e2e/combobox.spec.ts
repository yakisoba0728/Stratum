import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import { expectSlowSpin, reduceMotion } from "./motion.js";

test.beforeEach(async ({ page }) => {
  await page.goto("/#combobox");
  await page.evaluate(() => document.fonts.ready);
});

/** Records an expression of the first match every frame while `act` runs and for `ms` after it, to sample mid-animation. */
async function record<T>(page: Page, selector: string, read: string, ms: number, act: () => Promise<unknown>) {
  const key = Math.random().toString(36).slice(2);
  const done = page.evaluate(
    ([sel, src, key]) =>
      new Promise<unknown[]>((resolve) => {
        const fn = new Function("el", `return ${src}`) as (el: Element) => unknown;
        const out: unknown[] = [];
        // Runs until `ms` after `act` has finished (set below): a busy machine can take long to deliver the input.
        const w = window as unknown as { __rec?: Record<string, number> };
        (w.__rec ??= {})[key as string] ??= Infinity;
        const tick = () => {
          const el = document.querySelector(sel as string);
          if (el) out.push(fn(el));
          if (performance.now() < w.__rec![key as string]) requestAnimationFrame(tick);
          else resolve(out);
        };
        tick();
      }),
    [selector, read, key] as const,
  );
  await act();
  await page.evaluate(([k, ms]) => void ((window as unknown as { __rec: Record<string, number> }).__rec[k] = performance.now() + ms), [key, ms] as const);
  return (await done) as T[];
}
const settle = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
const city = (page: Page) => page.getByTestId("city");
const list = (page: Page) => page.locator(".combobox-list:popover-open");
const active = (page: Page) => city(page).evaluate((el) => document.getElementById(el.getAttribute("aria-activedescendant") ?? "")?.textContent ?? null);

test("typing filters by Hangul initials; arrows and Enter pick; Escape closes, then clears @cross", async ({ page }) => {
  const input = city(page);
  await input.click();
  await input.press("ControlOrMeta+a");
  await page.keyboard.type("ㅈㅈ");
  await expect(list(page).getByRole("option")).toHaveText(["전주", "제주"]);
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => active(page)).toBe("전주");
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => active(page)).toBe("제주");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("제주");
  await expect(page.getByTestId("log")).toContainText("도시=제주");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect(input).toBeFocused();
  // Reopening on a chosen value lists everything, starting on the chosen one.
  await page.keyboard.press("ArrowDown");
  await expect(list(page).getByRole("option")).toHaveCount(13);
  await expect.poll(() => active(page)).toBe("제주");
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(input).toHaveValue("제주");
  await page.keyboard.press("Escape");
  await expect(input).toHaveValue("");
  await expect(page.getByTestId("log")).toContainText("도시=∅");
});

test("the list sits under the box at its width; a click picks and leaving puts back unmatched text", async ({ page }) => {
  await page.getByTestId("pay").click();
  await expect(list(page)).toHaveCount(1);
  await settle(page);
  const box = (await page.locator(".combobox").nth(1).boundingBox())!;
  const panel = (await list(page).boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(box.y + box.height);
  expect(Math.abs(panel.x - box.x)).toBeLessThan(1);
  expect(Math.abs(panel.width - box.width)).toBeLessThan(1);
  // A disabled option ignores the click.
  await list(page).getByRole("option", { name: /휴대폰 결제/ }).click({ force: true });
  await expect(page.getByTestId("log")).toContainText("결제=∅");
  await list(page).getByRole("option", { name: /계좌 이체/ }).click();
  await expect(page.getByTestId("pay")).toHaveValue("계좌 이체");
  await expect(page.getByTestId("pay")).toBeFocused();
  await expect(page.getByTestId("log")).toContainText("결제=transfer");
  await page.keyboard.type("는 없음");
  await page.getByRole("heading", { name: "Combobox" }).click();
  await expect(page.getByTestId("pay")).toHaveValue("계좌 이체");
});

test("allowCustom keeps typed text; async search shows a loading row, then results", async ({ page }) => {
  const cat = page.getByTestId("cat");
  await cat.click();
  await page.keyboard.type("워크숍");
  await expect(page.locator(".combobox-note:visible")).toHaveText("결과가 없습니다");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("log")).toContainText("분류=워크숍");

  const who = page.getByTestId("who");
  await who.click();
  await page.keyboard.type("서");
  await expect(list(page).locator(".combobox-note")).toContainText("불러오는 중");
  await expect(list(page).getByRole("listbox")).toHaveAttribute("aria-busy", "true");
  await expect(list(page).getByRole("option")).toHaveText(["박서연", "강서준"]);
  await page.keyboard.press("ArrowDown"); // the first match is already active
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("log")).toContainText("담당자=강서준");
});

test("the panel grows in mid-flight and the highlight glides between options @chromium", async ({ page }) => {
  const read = "[Number(getComputedStyle(el).opacity), el.getAnimations().some((a) => a.transitionProperty === 'opacity' && a.playState === 'running')]";
  const frames = await record<[number, boolean]>(page, ".combobox-list", read, 500, () => city(page).click());
  expect(frames.some(([o, running]) => (o > 0.02 && o < 0.98) || (running && o < 0.98))).toBe(true);
  // Read the end once the fade is over, not on the last recorded frame: a busy machine can start it late in the window.
  await settle(page);
  expect(await list(page).evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
  await page.keyboard.press("ArrowDown"); // onto 서울 (the chosen one)
  await settle(page);
  // A frame's offset, and whether the glide is running then (a busy machine may skip the middle frames).
  const glideRead = "[parseFloat(getComputedStyle(el).translate.split(' ')[1] ?? '0'), el.getAnimations().some((a) => a.transitionProperty === 'translate' && a.playState === 'running')]";
  const ys = await record<[number, boolean]>(page, ".combobox-list .combobox-hl", glideRead, 400, async () => {
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
  });
  const end = ys.at(-1)![0];
  expect(end).toBeGreaterThan(60);
  expect(ys.some(([y, running]) => (y > 1 && y < end - 1) || running)).toBe(true);
});

test("reduced motion: the highlight jumps, the panel neither moves nor scales @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await city(page).click();
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(100);
  const ys = await record<string>(page, ".combobox-list .combobox-hl", "getComputedStyle(el).translate", 200, () => page.keyboard.press("ArrowDown"));
  expect(new Set(ys).size).toBeLessThanOrEqual(2);
  const [translate, scale] = await list(page).evaluate((el) => [getComputedStyle(el).translate, getComputedStyle(el).scale]);
  expect(["none", "0px"]).toContain(translate);
  expect(["none", "1"]).toContain(scale);
});

test("on a phone the list stays under the box, inside the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByTestId("pay").scrollIntoViewIfNeeded();
  await page.getByTestId("pay").click();
  await settle(page);
  const box = (await page.locator(".combobox").nth(1).boundingBox())!;
  const panel = (await list(page).boundingBox())!;
  expect(panel.y).toBeGreaterThanOrEqual(box.y + box.height);
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const h = await list(page).getByRole("option").first().evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeGreaterThanOrEqual(44);
});

test("no axe violations, closed or open @chromium", async ({ page }) => {
  await settle(page); // Field hints rise in on mount (field-swap); mid-fade they read as low contrast
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await city(page).click();
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await page.keyboard.type("없는 도시");
  await settle(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
});

for (const how of ["media", "attr"] as const) {
  test(`reduced motion (${how}): the loading spinner keeps turning, at half speed @chromium`, async ({ page }) => {
    await reduceMotion(page, how);
    await page.getByTestId("who").click();
    await expectSlowSpin(page, ".combobox-spinner", () => page.keyboard.type("서"));
  });
}
