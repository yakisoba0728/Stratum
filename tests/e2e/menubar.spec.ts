import { test, expect, type Page, settled, stretch, seek, release } from "./fixtures";
import AxeBuilder from "./axe";

// Menubar (playground/pages/menubar.tsx): APG menubar over Stratum's Menu — one Tab stop, ←/→ between the buttons, ↓
// opening a menu, ←/→ inside an open menu moving to the next menu (a submenu first), the pointer switching menus while
// one is open, picks returning focus to the bar, RTL and the axe check.

test.beforeEach(async ({ page }) => {
  await page.goto("/#menubar");
  await page.evaluate(() => document.fonts.ready);
});

const button = (page: Page, name: string) => page.locator(`[data-testid="editor"] .menubar-trigger`, { hasText: name });
const panel = (page: Page, testid: string) => page.locator(`[data-testid="${testid}"]`);
const isOpen = (page: Page, testid: string) => panel(page, testid).evaluate((el) => el.matches(":popover-open"));
const focusedText = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");

test("one Tab stop; ←/→ move between the buttons past a disabled one, wrapping; Home/End; nothing opens", async ({ page }) => {
  await page.locator("h1").click();
  await page.keyboard.press("Tab");
  await expect(button(page, "파일")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(button(page, "편집")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight"); // 공유 is disabled
  await expect(button(page, "도움말")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(button(page, "파일")).toBeFocused();
  await page.keyboard.press("End");
  await expect(button(page, "도움말")).toBeFocused();
  expect(await isOpen(page, "menu-help")).toBe(false);
  // Tab leaves the bar in one step, and comes back to the button used last.
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("editor").locator(":focus")).toHaveCount(0);
  await page.keyboard.press("Shift+Tab");
  await expect(button(page, "도움말")).toBeFocused();
});

test("↓ opens a menu on its first row with the keyboard ring; ←/→ inside move to the menu beside it, open; Esc returns to the bar", async ({ page }) => {
  await button(page, "편집").focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "menu-edit")).toBe(true);
  expect(await focusedText(page)).toContain("실행 취소");
  await expect(panel(page, "menu-edit").locator(".menu-hl")).toHaveAttribute("data-kbd", "");
  await expect(button(page, "편집")).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "menu-view")).toBe(true);
  expect(await isOpen(page, "menu-edit")).toBe(false);
  // As any Menu, 보기 starts on its checked radio (확대 100%), not its first row.
  expect(await focusedText(page)).toBe("100%");
  await expect(panel(page, "menu-view").locator(".menu-hl")).toHaveAttribute("data-kbd", "");
  await page.keyboard.press("ArrowRight"); // past the disabled 공유
  await expect.poll(() => isOpen(page, "menu-help")).toBe(true);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => isOpen(page, "menu-view")).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "menu-view")).toBe(false);
  await expect(button(page, "보기")).toBeFocused();
});

test("a submenu's row opens on → and ← closes it first; → in the submenu goes on to the next menu", async ({ page }) => {
  await button(page, "파일").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(await focusedText(page)).toContain("최근 파일");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "menu-recent")).toBe(true);
  expect(await focusedText(page)).toContain("분기 보고서.pdf");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => isOpen(page, "menu-recent")).toBe(false);
  expect(await isOpen(page, "menu-file")).toBe(true);
  expect(await focusedText(page)).toContain("최근 파일");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "menu-edit")).toBe(true);
  expect(await isOpen(page, "menu-file")).toBe(false);
  expect(await isOpen(page, "menu-recent")).toBe(false);
});

test("with a menu open, the pointer on another button opens it at once: the new one eases in, the old one goes @cross", async ({ page }) => {
  await button(page, "파일").click();
  await expect.poll(() => isOpen(page, "menu-file")).toBe(true);
  await settled(page);
  await stretch(page);
  await button(page, "편집").hover();
  await expect.poll(() => isOpen(page, "menu-edit")).toBe(true);
  expect(await isOpen(page, "menu-file")).toBe(false);
  expect(await seek(page, 0.5, '[data-testid="menu-edit"]')).toBeGreaterThan(0);
  const mid = Number(await panel(page, "menu-edit").evaluate((el) => getComputedStyle(el).opacity));
  await release(page);
  expect(mid).toBeGreaterThan(0.05);
  expect(mid).toBeLessThan(1);
  await expect(button(page, "편집")).toHaveAttribute("aria-expanded", "true");
  await expect(button(page, "파일")).toHaveAttribute("aria-expanded", "false");
  // Back again, then a disabled button keeps the open one.
  await button(page, "파일").hover();
  await expect.poll(() => isOpen(page, "menu-file")).toBe(true);
  await page.locator('[data-testid="editor"] .menubar-trigger:disabled').hover({ force: true });
  expect(await isOpen(page, "menu-file")).toBe(true);
  // Closed (a click outside), resting on a button opens nothing.
  await page.locator("h1").click();
  await expect.poll(() => isOpen(page, "menu-file")).toBe(false);
  await button(page, "편집").hover();
  await page.waitForTimeout(200); // nothing must happen: a fixed wait is the test here
  expect(await isOpen(page, "menu-edit")).toBe(false);
});

test("a pick runs, closes the menu and puts focus back on its button; the bar keeps its stop there", async ({ page }) => {
  await button(page, "편집").click();
  await panel(page, "menu-edit").getByRole("menuitem", { name: /복사/ }).click();
  await expect(page.getByTestId("menubar-log")).toHaveText("복사");
  await expect.poll(() => isOpen(page, "menu-edit")).toBe(false);
  await expect(button(page, "편집")).toBeFocused();
  await expect(button(page, "편집")).toHaveAttribute("tabindex", "0");
  // A radio row that keeps the menu open.
  await button(page, "보기").click();
  await panel(page, "menu-view").getByRole("menuitemradio", { name: "125%" }).click();
  await expect(page.getByTestId("menubar-zoom")).toHaveText("125%");
  expect(await isOpen(page, "menu-view")).toBe(true);
});

test("right to left: ← moves to the next button and, inside a menu, to the next menu", async ({ page }) => {
  await page.goto("/?dir=rtl#menubar");
  await button(page, "파일").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(button(page, "편집")).toBeFocused();
  const [file, edit] = await Promise.all([button(page, "파일").boundingBox(), button(page, "편집").boundingBox()]);
  expect(edit!.x).toBeLessThan(file!.x);
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "menu-edit")).toBe(true);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => isOpen(page, "menu-view")).toBe(true);
});

test("reduced motion: switching menus fades only, nothing travels", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await button(page, "파일").click();
  await settled(page);
  await stretch(page);
  await button(page, "편집").hover();
  await expect.poll(() => isOpen(page, "menu-edit")).toBe(true);
  await seek(page, 0.5, '[data-testid="menu-edit"]');
  const s = await panel(page, "menu-edit").evaluate((el) => ({ translate: getComputedStyle(el).translate, scale: getComputedStyle(el).scale }));
  await release(page);
  expect(["none", "0px", "0px 0px"]).toContain(s.translate);
  expect(["none", "1"]).toContain(s.scale);
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.locator('[data-testid="editor"] .menubar-trigger').first().click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await settled(page);
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
