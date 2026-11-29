import { test, expect, type Page, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import { expectSlowSpin, reduceMotion } from "./motion.js";

test.beforeEach(async ({ page }) => {
  await page.goto("/#combobox");
  await page.evaluate(() => document.fonts.ready);
});

const settle = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
const city = (page: Page) => page.getByTestId("city");
const list = (page: Page) => page.locator(".combobox-list:popover-open");
const hlSel = ".combobox-list:popover-open .combobox-hl";
const hlY = (page: Page) => page.locator(hlSel).evaluate((el) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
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

test("the panel grows in mid-flight and the highlight glides between options", async ({ page }) => {
  const o = () => list(page).evaluate((el) => Number(getComputedStyle(el).opacity));
  await stretch(page);
  await city(page).click();
  const frames = await scrub(page, ".combobox-list:popover-open", 12, o);
  await release(page);
  expect(frames.some((x) => x > 0.02 && x < 0.98), JSON.stringify(frames)).toBe(true);
  await settle(page);
  expect(await o()).toBe(1);
  await page.keyboard.press("ArrowDown"); // onto 서울 (the chosen one)
  await settle(page);
  await stretch(page);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const ys = await scrub(page, hlSel, 12, () => hlY(page));
  await release(page);
  const end = await hlY(page);
  expect(end).toBeGreaterThan(60);
  expect(ys.some((y) => y > 1 && y < end - 1), JSON.stringify(ys)).toBe(true);
});

test("the option the keys reach carries the accent ring; one under the pointer is only tinted", async ({ page }) => {
  const ring = () => page.locator(hlSel).evaluate((el) => getComputedStyle(el).boxShadow);
  await city(page).click();
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect(await ring()).toContain("inset");
  await list(page).getByRole("option").nth(3).hover();
  await settle(page);
  expect(await ring()).toBe("none");
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect(await ring()).toContain("inset");
});

test("reduced motion: the highlight jumps, the panel neither moves nor scales", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await city(page).click();
  await page.keyboard.press("ArrowDown");
  await settle(page);
  const before = await hlY(page);
  // Read in the first frame after the key, armed before it: a read sent after can land frames later and miss a held row.
  await page.evaluate((sel) => {
    (window as unknown as { __first: Promise<number> }).__first = new Promise((done) => document.addEventListener("keydown", () => requestAnimationFrame(() =>
      done(parseFloat(getComputedStyle(document.querySelector(sel)!).translate.split(" ")[1] ?? "0"))), { capture: true, once: true }));
  }, hlSel);
  await stretch(page); // a glide would surely still be running in that frame
  await page.keyboard.press("ArrowDown");
  const first = await page.evaluate(() => (window as unknown as { __first: Promise<number> }).__first);
  await release(page);
  await settle(page);
  const end = await hlY(page);
  expect(end).toBeGreaterThan(before);
  expect(first).toBe(end); // the first frame already has it where it ends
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

test("controlled open: the page's button opens the list under the box and focuses the input; each change reports once; a refusing page keeps it shut", async ({ page }) => {
  const input = page.getByTestId("open-combo");
  const log = page.getByTestId("open-combo-log");
  await input.scrollIntoViewIfNeeded();
  await page.getByTestId("open-combo-show").click();
  await expect(list(page)).toHaveCount(1);
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await expect(list(page).getByRole("option")).toHaveCount(13);
  await settle(page);
  const box = (await page.locator(".combobox").filter({ has: input }).boundingBox())!;
  const panel = (await list(page).boundingBox())!;
  // Placed as on a click: beside the box (below unless there is no room), at its width.
  expect(panel.y >= box.y + box.height - 1 || panel.y + panel.height <= box.y + 1).toBe(true);
  expect(Math.abs(panel.x - box.x)).toBeLessThan(1);
  expect(Math.abs(panel.width - box.width)).toBeLessThan(1);
  // An open made through `open` isn't reported back.
  await expect(log).toHaveText("open=true · onOpenChange 0번");
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(log).toHaveText("open=false · onOpenChange 1번 (마지막 false)");
  // Typing opens once, however many keys.
  await page.keyboard.type("ㅈㅈ");
  await expect(list(page).getByRole("option")).toHaveText(["전주", "제주"]);
  await expect(log).toHaveText("open=true · onOpenChange 2번 (마지막 true)");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("전주");
  await expect(list(page)).toHaveCount(0);
  await expect(log).toHaveText("open=false · onOpenChange 3번 (마지막 false)");
  await page.keyboard.press("Alt+ArrowDown");
  await expect(list(page)).toHaveCount(1);
  await expect(log).toHaveText("open=true · onOpenChange 4번 (마지막 true)");
  // Tab closes on the key and the blur that follows finds it closed: one report.
  await page.keyboard.press("Tab");
  await expect(list(page)).toHaveCount(0);
  await expect(log).toHaveText("open=false · onOpenChange 5번 (마지막 false)");
  // Refused: the click and the keys only ask; the list stays shut.
  await page.getByTestId("open-combo-lock").check();
  await input.click();
  await expect(log).toHaveText("open=false · onOpenChange 6번 (마지막 true)");
  await page.keyboard.press("ArrowDown");
  await expect(log).toHaveText("open=false · onOpenChange 7번 (마지막 true)");
  await settle(page);
  await expect(list(page)).toHaveCount(0);
  await expect(input).toHaveAttribute("aria-expanded", "false");
  // The page's own open still works while it refuses the user's, and Escape can't close it then.
  await page.getByTestId("open-combo-show").click();
  await expect(list(page)).toHaveCount(1);
  await expect(input).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(log).toHaveText("open=true · onOpenChange 8번 (마지막 false)");
  await expect(list(page)).toHaveCount(1);
});
