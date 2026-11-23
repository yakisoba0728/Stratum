import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#commandpalette");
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
          out.push(el ? fn(el) : null);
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
const dialog = (page: Page) => page.getByRole("dialog", { name: "명령 팔레트" });
const search = (page: Page) => page.getByRole("combobox", { name: "명령 팔레트" });
const names = (page: Page) => dialog(page).getByRole("option").locator(".command-palette-text > span:first-child");
const active = (page: Page) => search(page).evaluate((el) => document.getElementById(el.getAttribute("aria-activedescendant") ?? "")?.querySelector(".command-palette-text > span")?.textContent ?? null);
const open = async (page: Page) => {
  await page.keyboard.press("ControlOrMeta+k");
  await expect(dialog(page)).toBeVisible();
};

test("⌘K / Ctrl+K opens with the search focused; typing filters; Enter runs, closes and hands focus back", async ({ page }) => {
  await page.getByTestId("open").focus();
  await open(page);
  await expect(search(page)).toBeFocused();
  await expect(dialog(page).getByRole("group")).toHaveCount(3);
  await page.keyboard.type("ㅇㄹ");
  await expect(names(page)).toHaveText(["알림함으로 이동", "알림 일시 중지"]);
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => active(page)).toBe("알림 일시 중지");
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByTestId("log")).toHaveText("알림을 멈췄습니다");
  await expect(page.getByTestId("open")).toBeFocused();
  // The shortcut toggles: open, then close again.
  await open(page);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(dialog(page)).toBeHidden();
});

test("the run item comes first under 최근 next time; Escape clears the search, then closes @cross", async ({ page }) => {
  await page.getByTestId("open").click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.type("결제");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("log")).toHaveText("결제 내역으로 이동");
  await open(page);
  await expect(search(page)).toHaveValue("");
  await expect(dialog(page).getByRole("group", { name: "최근" }).getByRole("option")).toHaveCount(1);
  await expect(names(page).first()).toHaveText("결제 내역");
  await page.keyboard.type("새");
  await page.keyboard.press("Escape");
  await expect(search(page)).toHaveValue("");
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
});

test("a mouse click runs an item; a disabled item does nothing; nothing matching shows the empty line", async ({ page }) => {
  await open(page);
  await dialog(page).getByRole("option", { name: /데이터 내보내기/ }).click({ force: true });
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.type("없는 명령");
  await expect(dialog(page).getByText("일치하는 명령이 없습니다")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await dialog(page).getByRole("option", { name: /팀원 목록/ }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByTestId("log")).toHaveText("팀원 목록으로 이동");
});

test("it fades in, the highlight glides, and the height eases as the list shrinks @chromium", async ({ page }) => {
  const fade = await record<[number, boolean] | null>(page, "dialog.command-palette", "[Number(getComputedStyle(el).opacity), el.getAnimations().some((a) => a.playState === 'running')]", 500, () => page.keyboard.press("ControlOrMeta+k"));
  expect(fade.some((f) => f && ((f[0] > 0.02 && f[0] < 0.98) || (f[1] && f[0] < 0.98)))).toBe(true);
  await settle(page);
  const ys = await record<[number, boolean]>(page, ".command-palette-hl", "[parseFloat(getComputedStyle(el).translate.split(' ')[1] ?? '0'), el.getAnimations().some((a) => a.transitionProperty === 'translate' && a.playState === 'running')]", 400, async () => {
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
  });
  const end = ys.at(-1)![0];
  expect(end).toBeGreaterThan(60);
  expect(ys.some(([y, running]) => (y > 1 && y < end - 1) || running)).toBe(true);
  await settle(page);
  const before = (await dialog(page).boundingBox())!;
  const hs = await record<[number, boolean]>(page, "dialog.command-palette", "[el.getBoundingClientRect().height, el.getAnimations().some((a) => a.playState === 'running')]", 600, () => page.keyboard.type("결제"));
  const after = (await dialog(page).boundingBox())!;
  expect(after.height).toBeLessThan(before.height - 100);
  expect(hs.some(([h, running]) => (h < before.height - 1 && h > after.height + 1) || running)).toBe(true);
  // The top edge stays put while the height changes.
  expect(Math.abs(after.y - before.y)).toBeLessThan(1);
});

test("reduced motion: no travel or growth on open, the highlight jumps @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const frames = await record<[string, string] | null>(page, "dialog.command-palette", "[getComputedStyle(el).translate, getComputedStyle(el).scale]", 300, () => page.keyboard.press("ControlOrMeta+k"));
  for (const f of frames) if (f) {
    expect(["none", "0px", "0px 0px"]).toContain(f[0]);
    expect(["none", "1"]).toContain(f[1]);
  }
  await page.waitForTimeout(100);
  const ys = await record<string>(page, ".command-palette-hl", "getComputedStyle(el).translate", 200, () => page.keyboard.press("ArrowDown"));
  expect(new Set(ys).size).toBeLessThanOrEqual(2);
});

test("on a phone it hangs from the top edge, inside the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByTestId("open").click();
  await expect(dialog(page)).toBeVisible();
  await settle(page);
  const b = (await dialog(page).boundingBox())!;
  expect(b.y).toBeLessThan(20);
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(390);
  expect(b.y + b.height).toBeLessThanOrEqual(800);
  await expect(search(page)).toBeFocused();
});

test("no axe violations while open, and with nothing matching @chromium", async ({ page }) => {
  await open(page);
  await settle(page);
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
  await page.keyboard.type("없는 명령");
  await settle(page);
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
});
