import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

const fileMenu = (page: Page) => page.getByTestId("file-menu");
const boardMenu = (page: Page) => page.getByTestId("board-menu");
const isOpen = (page: Page, id: string) => page.getByTestId(id).evaluate((el) => el.matches(":popover-open"));
const settle = (page: Page) => page.waitForTimeout(450);

test.beforeEach(async ({ page }) => {
  await page.goto("/#contextmenu");
  await page.evaluate(() => document.fonts.ready);
});

const slow = (page: Page) =>
  page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty("--dur-fast", "1200ms");
    s.setProperty("--dur", "1800ms");
    s.setProperty("--dur-slow", "3200ms");
  });

test("a right-click opens it at the pointer and it stays open after the button is let go", async ({ page }) => {
  const row = (await page.getByTestId("file-1").boundingBox())!;
  const x = row.x + 60, y = row.y + 20;
  await page.mouse.move(x, y);
  await page.mouse.down({ button: "right" });
  await page.waitForTimeout(80);
  await page.mouse.up({ button: "right" });
  await settle(page);
  expect(await isOpen(page, "file-menu")).toBe(true);
  const m = (await fileMenu(page).boundingBox())!;
  expect(Math.abs(m.x - x)).toBeLessThanOrEqual(1);
  expect(m.y - y).toBeGreaterThanOrEqual(0);
  expect(m.y - y).toBeLessThanOrEqual(6);
  await expect(page.getByRole("menu", { name: "파일 메뉴" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /열기/ })).toBeFocused();
  // The right-clicked row is the one the menu acts on (the row took focus on press).
  await expect(fileMenu(page).locator(".menu-label")).toHaveText("팀 워크숍 사진.zip");
  // Menu's keys: arrows (wrapping, skipping the label), Enter. Typeahead is covered by the unit tests.
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: /이름 바꾸기/ })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("menuitem", { name: /삭제/ })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("menuitem", { name: /공유/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("log")).toHaveText("공유 → 팀 워크숍 사진.zip");
  expect(await isOpen(page, "file-menu")).toBe(false);
  await expect(page.getByTestId("file-1")).toBeFocused();
});

test("it grows out of the pointer's corner; near the right and bottom edges it opens to the left and above", async ({ page }) => {
  const board = (await page.getByTestId("board").boundingBox())!;
  await page.mouse.click(board.x + 40, board.y + 40, { button: "right" });
  await settle(page);
  let m = (await boardMenu(page).boundingBox())!;
  expect(Math.round(m.x)).toBe(Math.round(board.x + 40));
  expect(await boardMenu(page).evaluate((el) => el.style.transformOrigin)).toMatch(/^left top/);
  await page.keyboard.press("Escape");

  const vw = page.viewportSize()!.width;
  const x = Math.min(board.x + board.width - 10, vw - 40);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const b2 = (await page.getByTestId("board").boundingBox())!;
  const y2 = Math.min(b2.y + b2.height - 10, page.viewportSize()!.height - 20);
  await page.mouse.click(x, y2, { button: "right" });
  await settle(page);
  m = (await boardMenu(page).boundingBox())!;
  expect(Math.abs(m.x + m.width - x)).toBeLessThanOrEqual(1); // its right edge at the pointer
  expect(m.y + m.height).toBeLessThanOrEqual(y2);
  expect(await boardMenu(page).evaluate((el) => el.style.transformOrigin)).toMatch(/^right bottom/);
});

test("a second right-click while open moves it; a click outside closes it", async ({ page }) => {
  const board = (await page.getByTestId("board").boundingBox())!;
  await page.mouse.click(board.x + 40, board.y + 30, { button: "right" });
  await settle(page);
  await page.mouse.click(board.x + 400, board.y + 60, { button: "right" });
  await settle(page);
  expect(await isOpen(page, "board-menu")).toBe(true);
  const m = (await boardMenu(page).boundingBox())!;
  expect(Math.round(m.x)).toBe(Math.round(board.x + 400));
  await page.mouse.click(board.x + 600, board.y + 200);
  await settle(page);
  expect(await isOpen(page, "board-menu")).toBe(false);
});

test("Shift+F10 opens it under the focused element with the keyboard ring; Escape returns focus @cross", async ({ page }) => {
  await page.getByTestId("files").locator("li").first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("file-1")).toBeFocused();
  await page.keyboard.press("Shift+F10");
  await settle(page);
  expect(await isOpen(page, "file-menu")).toBe(true);
  const row = (await page.getByTestId("file-1").boundingBox())!;
  const m = (await fileMenu(page).boundingBox())!;
  expect(Math.round(m.x)).toBe(Math.round(row.x));
  expect(m.y).toBeGreaterThanOrEqual(row.y + row.height - 1);
  await expect(page.getByRole("menuitem", { name: /열기/ })).toBeFocused();
  await expect(fileMenu(page).locator(".menu-hl")).toHaveAttribute("data-kbd", "");
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: /삭제/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await settle(page);
  expect(await isOpen(page, "file-menu")).toBe(false);
  await expect(page.getByTestId("file-1")).toBeFocused();
  // Arrow keys on the area are the area's again (the menu's trigger keys don't stay on it).
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("file-2")).toBeFocused();
  expect(await isOpen(page, "file-menu")).toBe(false);
});

test("radio items in a context menu", async ({ page }) => {
  const board = (await page.getByTestId("board").boundingBox())!;
  await page.mouse.click(board.x + 40, board.y + 40, { button: "right" });
  await settle(page);
  await page.getByRole("menuitemradio", { name: "격자" }).click();
  await expect(page.getByTestId("log")).toHaveText("보기 → 격자");
  await expect.poll(() => isOpen(page, "board-menu")).toBe(false); // the pick blinks, then the menu leaves
  await page.mouse.click(board.x + 40, board.y + 40, { button: "right" });
  await settle(page);
  await expect(page.getByRole("menuitemradio", { name: "격자" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("menuitemradio", { name: "격자" })).toBeFocused(); // opens on the checked one
});

test("the entrance fades and grows in, never blinking on a quick reopen @cross", async ({ page }) => {
  const board = (await page.getByTestId("board").boundingBox())!;
  await slow(page);
  await page.evaluate(() => {
    const w = window as unknown as { __s: { o: number; s: string }[]; __stop: boolean };
    w.__s = [];
    w.__stop = false;
    const el = document.querySelector<HTMLElement>('[data-testid="board-menu"]')!;
    const tick = () => {
      const cs = getComputedStyle(el);
      if (cs.display !== "none") w.__s.push({ o: +cs.opacity, s: cs.scale });
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.mouse.click(board.x + 40, board.y + 40, { button: "right" });
  await page.waitForTimeout(500);
  await page.mouse.click(board.x + 80, board.y + 50, { button: "right" });
  await page.waitForTimeout(500);
  const s = await page.evaluate(() => {
    const w = window as unknown as { __s: { o: number; s: string }[]; __stop: boolean };
    w.__stop = true;
    return w.__s;
  });
  await page.evaluate(() => document.documentElement.removeAttribute("style"));
  const mid = s.filter((x) => x.o > 0.02 && x.o < 0.98);
  expect(mid.length).toBeGreaterThan(2);
  expect(mid.some((x) => parseFloat(x.s) < 0.995)).toBe(true);
  for (let i = 1; i < s.length; i++) expect(s[i].o).toBeGreaterThanOrEqual(s[i - 1].o - 0.02);
});

test("reduced motion: a fade with no growth", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const board = (await page.getByTestId("board").boundingBox())!;
  await page.mouse.click(board.x + 40, board.y + 40, { button: "right" });
  await settle(page);
  const cs = await boardMenu(page).evaluate((el) => ({ scale: getComputedStyle(el).scale, translate: getComputedStyle(el).translate }));
  expect(["none", "1"]).toContain(cs.scale);
  expect(["none", "0px", "0px 0px"]).toContain(cs.translate);
});

test("a touch long press opens it and the release leaves it open (Chromium touch) @cross", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "touch input via CDP is Chromium-only");
  const cdp = await page.context().newCDPSession(page);
  const row = (await page.getByTestId("file-2").boundingBox())!;
  const p = { x: row.x + 50, y: row.y + 20 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [p] });
  await page.waitForTimeout(250);
  expect(await isOpen(page, "file-menu")).toBe(false);
  await page.waitForTimeout(450);
  expect(await isOpen(page, "file-menu")).toBe(true);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
  expect(await isOpen(page, "file-menu")).toBe(true);
  await expect(fileMenu(page).locator(".menu-label")).toHaveText("고객 인터뷰 메모.docx");
  // A finger that moves scrolls instead.
  await page.keyboard.press("Escape");
  await settle(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [p] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: p.x, y: p.y + 40 }] });
  await page.waitForTimeout(700);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  expect(await isOpen(page, "file-menu")).toBe(false);
});

test("no axe violations, closed and open @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const row = (await page.getByTestId("file-0").boundingBox())!;
  await page.mouse.click(row.x + 40, row.y + 20, { button: "right" });
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
