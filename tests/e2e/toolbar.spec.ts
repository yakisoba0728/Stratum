import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Toolbar (on the Toggle page): one tab stop, arrow keys across buttons, toggles, ToggleGroup items, a Menu trigger and a
// text field. Keys and logical layout only, so Chromium only. Focus is checked by CSS locators (no name lookups, which
// must not run before axe).
test.describe.configure({ timeout: 60_000 });

const go = async (page: Page, query = "") => {
  await page.goto(`/${query}#toggle`);
  await page.evaluate(() => document.fonts.ready);
};
test.beforeEach(async ({ page }) => go(page));

const bar = '[data-testid="toolbar"]';
const by = (page: Page, label: string) => page.locator(`${bar} [aria-label="${label}"]`);
/** The toolbar's controls in order, as the keyboard should meet them (the disabled 다시 실행 is not among them). */
const order = ["실행 취소", "굵게", "기울임", "밑줄", "왼쪽 정렬", "가운데 정렬", "오른쪽 정렬", "양쪽 정렬", "링크"];
/** Tab stops among the toolbar's own controls (the Menu's popup inside it keeps its own focus handling). */
const stops = (page: Page) => page.locator(bar).evaluate((el) => [...el.querySelectorAll('[tabindex="0"]')].filter((c) => !c.closest('[role="menu"]')).length);

test("one tab stop: Tab enters on the first control and the next Tab leaves the toolbar", async ({ page }) => {
  await expect(page.locator(bar)).toHaveAttribute("role", "toolbar");
  await expect(page.locator(bar)).toHaveAttribute("aria-orientation", "horizontal");
  expect(await stops(page)).toBe(1);
  await page.locator('[data-testid="channels-form"] button[type="reset"]').focus();
  await page.keyboard.press("Tab");
  await expect(by(page, "실행 취소")).toBeFocused();
  await page.keyboard.press("Tab");
  // Out of the toolbar: the vertical toolbar's tab stop (its pressed tool) is next.
  await expect(page.locator('[data-testid="toolbar-vertical"] [aria-label="펜"]')).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(by(page, "실행 취소")).toBeFocused();
});

test("arrows walk every control in order (ToggleGroup items included, disabled skipped), through the field, and wrap; Home/End", async ({ page }) => {
  await by(page, "실행 취소").focus();
  for (const label of order.slice(1)) {
    await page.keyboard.press("ArrowRight");
    await expect(by(page, label)).toBeFocused();
  }
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("tb-menu")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const find = page.getByTestId("tb-find");
  await expect(find).toBeFocused();
  // In the field the arrows move the caret until it reaches the end.
  await page.keyboard.type("회의");
  await page.keyboard.press("ArrowLeft");
  await expect(find).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(find).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("tb-save")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(by(page, "실행 취소")).toBeFocused(); // wraps
  await page.keyboard.press("End");
  await expect(page.getByTestId("tb-save")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(by(page, "실행 취소")).toBeFocused();
  expect(await stops(page)).toBe(1);
});

test("Space and Enter press toggles and ToggleGroup items in place; the background glides inside the toolbar too", async ({ page }) => {
  await by(page, "밑줄").focus();
  await page.keyboard.press("Space");
  await expect(by(page, "밑줄")).toHaveAttribute("aria-pressed", "true");
  await expect(by(page, "기울임")).toHaveAttribute("aria-pressed", "true"); // multiple: the default stays
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(by(page, "가운데 정렬")).toHaveAttribute("aria-pressed", "true");
  await expect(by(page, "왼쪽 정렬")).toHaveAttribute("aria-pressed", "false");
  await expect(by(page, "가운데 정렬")).toBeFocused();
  await settled(page);
  const [t, b] = await page.getByTestId("tb-align").evaluate((g) => {
    const cs = getComputedStyle(g, "::before"), it = g.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    return [parseFloat(cs.translate), it.offsetLeft];
  });
  expect(t).toBe(b);
  expect(await stops(page)).toBe(1);
});

test("a Menu trigger in the toolbar: Enter opens it, arrows stay in the menu, Esc returns, arrows go on", async ({ page }) => {
  await page.getByTestId("tb-menu").focus();
  await page.keyboard.press("Enter");
  const menu = page.locator(`${bar} [role="menu"]`);
  await expect(menu).toBeVisible();
  await expect(menu.locator('[role="menuitem"]:focus')).toHaveCount(1);
  await page.keyboard.press("End");
  await expect(menu.locator('[role="menuitem"]').last()).toBeFocused(); // the menu's End, not the toolbar's
  await page.keyboard.press("ArrowRight");
  await expect(menu.locator('[role="menuitem"]').last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByTestId("tb-menu")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("tb-find")).toBeFocused();
  expect(await stops(page)).toBe(1);
});

test("coming back with Tab lands on the control focused last; a mouse click moves the stop too", async ({ page }) => {
  await by(page, "링크").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(by(page, "링크")).toBeFocused();
  // A click moves the stop even where it doesn't focus the button (WebKit, like Safari). Where focus is after the click
  // differs by engine, so Tab comes in from the control before the toolbar.
  await page.getByTestId("tb-save").click();
  await expect(page.getByTestId("saved")).toHaveText("저장 1번");
  await expect(page.getByTestId("tb-save")).toHaveAttribute("tabindex", "0");
  await expect(by(page, "링크")).toHaveAttribute("tabindex", "-1");
  await page.locator('[data-testid="channels-form"] button[type="reset"]').focus();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("tb-save")).toBeFocused();
  // The same for a ToggleGroup item clicked inside the toolbar.
  await by(page, "양쪽 정렬").click();
  await expect(by(page, "양쪽 정렬")).toHaveAttribute("tabindex", "0");
  await page.locator('[data-testid="channels-form"] button[type="reset"]').focus();
  await page.keyboard.press("Tab");
  await expect(by(page, "양쪽 정렬")).toBeFocused();
});

test("RTL: ← moves to the next control (to the left), → to the previous", async ({ page }) => {
  await go(page, "?dir=rtl");
  expect(await page.evaluate(() => document.documentElement.dir)).toBe("rtl");
  const first = by(page, "실행 취소"), second = by(page, "굵게");
  expect((await second.boundingBox())!.x).toBeLessThan((await first.boundingBox())!.x);
  await first.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(second).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(by(page, "기울임")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(second).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("tb-save")).toBeFocused(); // wraps backwards
});

test("vertical toolbar: ↓/↑ move, ←/→ do nothing; separators lie across", async ({ page }) => {
  const v = page.getByTestId("toolbar-vertical");
  await expect(v).toHaveAttribute("aria-orientation", "vertical");
  await expect(v.locator('[role="separator"]')).toHaveAttribute("aria-orientation", "horizontal");
  const sep = (await v.locator('[role="separator"]').boundingBox())!;
  expect(sep.width).toBeGreaterThan(sep.height);
  await v.locator('[aria-label="펜"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(v.locator('[aria-label="펜"]')).toBeFocused();
  for (const label of ["지우개", "도형", "실행 취소"]) {
    await page.keyboard.press("ArrowDown");
    await expect(v.locator(`[aria-label="${label}"]`)).toBeFocused();
  }
  await page.keyboard.press("ArrowUp");
  await expect(v.locator('[aria-label="도형"]')).toBeFocused();
});

test("the horizontal toolbar's separators stand upright between groups", async ({ page }) => {
  const seps = page.locator(`${bar} > [role="separator"]`);
  await expect(seps).toHaveCount(3);
  for (const s of await seps.all()) {
    await expect(s).toHaveAttribute("aria-orientation", "vertical");
    const b = (await s.boundingBox())!;
    expect(b.height).toBeGreaterThan(b.width);
  }
});

test("no axe violations with the toolbar in use @chromium", async ({ page }) => {
  await by(page, "굵게").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await settled(page);
  const r = await new AxeBuilder({ page }).include(bar).include('[data-testid="toolbar-vertical"]').analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
