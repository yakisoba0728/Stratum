import { test, expect, type Page, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#commandpalette");
  await page.evaluate(() => document.fonts.ready);
});

const settle = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
const dialog = (page: Page) => page.getByRole("dialog", { name: "명령 팔레트" });
const search = (page: Page) => page.getByRole("combobox", { name: "명령 팔레트" });
const names = (page: Page) => dialog(page).getByRole("option").locator(".command-palette-text > span:first-child");
const active = (page: Page) => search(page).evaluate((el) => document.getElementById(el.getAttribute("aria-activedescendant") ?? "")?.querySelector(".command-palette-text > span")?.textContent ?? null);
const hlY = (page: Page) => page.locator(".command-palette-hl").evaluate((el) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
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

test("the keyboard's highlight wears the accent ring; the pointer's is only the tint", async ({ page }) => {
  await open(page);
  const ring = () => page.locator(".command-palette-hl").evaluate((el) => getComputedStyle(el).boxShadow);
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect(await ring()).toMatch(/inset/);
  const third = dialog(page).getByRole("option").nth(2);
  const b = (await third.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 });
  await expect.poll(() => active(page)).toBe(await third.locator(".command-palette-text > span").first().textContent());
  await settle(page);
  expect(await ring()).toBe("none");
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect(await ring()).toMatch(/inset/);
});

test("it fades in, the highlight glides, and the height eases as the list shrinks", async ({ page }) => {
  await stretch(page);
  await open(page);
  const fade = await scrub(page, "dialog.command-palette", 12, () => dialog(page).evaluate((el) => Number(getComputedStyle(el).opacity)));
  await release(page);
  expect(fade.some((o) => o > 0.02 && o < 0.98), JSON.stringify(fade)).toBe(true);
  await settle(page);
  await stretch(page);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const ys = await scrub(page, ".command-palette-hl", 12, () => hlY(page));
  await release(page);
  const end = await hlY(page);
  expect(end).toBeGreaterThan(60);
  expect(ys.some((y) => y > 1 && y < end - 1), JSON.stringify(ys)).toBe(true);
  await settle(page);
  const before = (await dialog(page).boundingBox())!;
  await stretch(page);
  await page.keyboard.type("결제");
  // The height morph (WAAPI on the dialog) starts once the shorter list has rendered.
  await page.waitForFunction(() => document.querySelector("dialog.command-palette")!.getAnimations()
    .some((a) => a.playState === "running" && (a.effect as KeyframeEffect).getKeyframes().some((k) => "height" in k)));
  const hs = await scrub(page, "dialog.command-palette", 12, () => dialog(page).evaluate((el) => el.getBoundingClientRect().height));
  await release(page);
  await settle(page);
  const after = (await dialog(page).boundingBox())!;
  expect(after.height).toBeLessThan(before.height - 100);
  expect(hs.some((h) => h < before.height - 1 && h > after.height + 1), JSON.stringify(hs)).toBe(true);
  // The top edge stays put while the height changes.
  expect(Math.abs(after.y - before.y)).toBeLessThan(1);
});

test("reduced motion: no travel or growth on open, the highlight jumps", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page); // travel or a glide would surely still be running when seek looks
  await open(page);
  for (const at of [0, 0.5]) {
    await seek(page, at, "dialog.command-palette");
    const [translate, scale] = await dialog(page).evaluate((el) => [getComputedStyle(el).translate, getComputedStyle(el).scale]);
    expect(["none", "0px", "0px 0px"]).toContain(translate);
    expect(["none", "1"]).toContain(scale);
  }
  await release(page);
  await settle(page);
  await stretch(page);
  await page.keyboard.press("ArrowDown");
  await seek(page, 0.5, ".command-palette-hl");
  const mid = await hlY(page);
  await release(page);
  expect(mid).toBe(await hlY(page)); // halfway through anything still running, it is already where it ends
});

test("reduced motion: the highlight is on the next row in the first frame after the key", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.keyboard.press("ArrowDown");
  await settle(page);
  const before = await hlY(page);
  // Armed before the key: a read sent after it can land frames later and miss a held highlight.
  await page.evaluate(() => {
    (window as unknown as { __first: Promise<number> }).__first = new Promise((done) => document.addEventListener("keydown", () => requestAnimationFrame(() =>
      done(parseFloat(getComputedStyle(document.querySelector(".command-palette-hl")!).translate.split(" ")[1] ?? "0"))), { capture: true, once: true }));
  });
  await page.keyboard.press("ArrowDown");
  const first = await page.evaluate(() => (window as unknown as { __first: Promise<number> }).__first);
  await settle(page);
  const end = await hlY(page);
  expect(end).toBeGreaterThan(before);
  expect(first).toBe(end);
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
