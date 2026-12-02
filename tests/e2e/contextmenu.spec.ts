import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

const fileMenu = (page: Page) => page.getByTestId("file-menu");
const boardMenu = (page: Page) => page.getByTestId("board-menu");
const isOpen = (page: Page, id: string) => page.getByTestId(id).evaluate((el) => el.matches(":popover-open"));

test.beforeEach(async ({ page }) => {
  await page.goto("/#contextmenu");
  await page.evaluate(() => document.fonts.ready);
});

test("a right-click opens it at the pointer and it stays open after the button is let go", async ({ page }) => {
  const row = (await page.getByTestId("file-1").boundingBox())!;
  const x = row.x + 60, y = row.y + 20;
  await page.mouse.move(x, y);
  await page.mouse.down({ button: "right" });
  await page.waitForTimeout(80);
  await page.mouse.up({ button: "right" });
  await page.waitForTimeout(450); // the time is what is tested: still open a while after the release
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
  await settled(page);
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
  await settled(page);
  m = (await boardMenu(page).boundingBox())!;
  expect(Math.abs(m.x + m.width - x)).toBeLessThanOrEqual(1); // its right edge at the pointer
  expect(m.y + m.height).toBeLessThanOrEqual(y2);
  expect(await boardMenu(page).evaluate((el) => el.style.transformOrigin)).toMatch(/^right bottom/);
});

test("inside a transformed, filtered or paint-contained ancestor it still opens at the pointer @cross", async ({ page }) => {
  // The anchor is an ordinary fixed box (the menu is in the top layer): such an ancestor becomes its containing block,
  // so set from clientX/clientY it landed offset (and scaled) with it, and the menu followed it there.
  const holder = page.getByTestId("board").locator("xpath=..");
  for (const style of [
    { transform: "translate(30px, 20px) scale(0.8)", transformOrigin: "0 0", filter: "", contain: "" },
    { transform: "", transformOrigin: "", filter: "saturate(1)", contain: "" },
    { transform: "", transformOrigin: "", filter: "", contain: "paint" },
  ]) {
    await holder.evaluate((el, s) => Object.assign(el.style, s), style);
    const board = (await page.getByTestId("board").boundingBox())!;
    const x = Math.round(board.x + 60), y = Math.round(board.y + 40);
    await page.mouse.click(x, y, { button: "right" });
    await settled(page);
    expect(await isOpen(page, "board-menu")).toBe(true);
    const m = (await boardMenu(page).boundingBox())!;
    expect(Math.abs(m.x - x), JSON.stringify(style)).toBeLessThanOrEqual(1);
    expect(m.y - y, JSON.stringify(style)).toBeGreaterThanOrEqual(0);
    expect(m.y - y, JSON.stringify(style)).toBeLessThanOrEqual(6);
    await page.keyboard.press("Escape");
    await expect.poll(() => isOpen(page, "board-menu")).toBe(false);
    await settled(page);
  }
});

test("a second right-click while open moves it; a click outside closes it", async ({ page }) => {
  const board = (await page.getByTestId("board").boundingBox())!;
  await page.mouse.click(board.x + 40, board.y + 30, { button: "right" });
  await settled(page);
  await page.mouse.click(board.x + 400, board.y + 60, { button: "right" });
  await settled(page);
  expect(await isOpen(page, "board-menu")).toBe(true);
  const m = (await boardMenu(page).boundingBox())!;
  expect(Math.round(m.x)).toBe(Math.round(board.x + 400));
  await page.mouse.click(board.x + 600, board.y + 200);
  await settled(page);
  expect(await isOpen(page, "board-menu")).toBe(false);
});

test("Shift+F10 opens it under the focused element with the keyboard ring; Escape returns focus @cross", async ({ page }) => {
  await page.getByTestId("files").locator("li").first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("file-1")).toBeFocused();
  await page.keyboard.press("Shift+F10");
  await settled(page);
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
  await settled(page);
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
  await settled(page);
  await page.getByRole("menuitemradio", { name: "격자" }).click();
  await expect(page.getByTestId("log")).toHaveText("보기 → 격자");
  await expect.poll(() => isOpen(page, "board-menu")).toBe(false); // the pick blinks, then the menu leaves
  await page.mouse.click(board.x + 40, board.y + 40, { button: "right" });
  await settled(page);
  await expect(page.getByRole("menuitemradio", { name: "격자" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("menuitemradio", { name: "격자" })).toBeFocused(); // opens on the checked one
});

test("the entrance fades and grows in, never blinking on a quick reopen @cross", async ({ page }) => {
  const board = (await page.getByTestId("board").boundingBox())!;
  const sel = "[data-testid=board-menu]";
  const read = () => boardMenu(page).evaluate((el) => ({ d: getComputedStyle(el).display, o: +getComputedStyle(el).opacity, s: getComputedStyle(el).scale }));
  await stretch(page);
  await page.mouse.click(board.x + 40, board.y + 40, { button: "right" });
  expect(await seek(page, 0.3, sel)).toBeGreaterThan(0);
  const at = await read();
  // The reopen mid-entrance: it carries on from where it is, never back to hidden or transparent.
  await page.mouse.click(board.x + 80, board.y + 50, { button: "right" });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const after = await read();
  expect(after.d, JSON.stringify({ at, after })).not.toBe("none");
  expect(after.o, JSON.stringify({ at, after })).toBeGreaterThanOrEqual(at.o - 0.02);
  const s = await scrub(page, sel, 12, read);
  await release(page);
  const mid = s.filter((x) => x.o > 0.02 && x.o < 0.98);
  expect(mid.length, JSON.stringify(s)).toBeGreaterThan(2);
  expect(mid.some((x) => parseFloat(x.s) < 0.995), JSON.stringify(s)).toBe(true);
  for (let i = 1; i < s.length; i++) expect(s[i].o, JSON.stringify(s)).toBeGreaterThanOrEqual(s[i - 1].o - 0.02);
  await settled(page);
  expect(await isOpen(page, "board-menu")).toBe(true);
});

test("reduced motion: a fade with no growth", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const board = (await page.getByTestId("board").boundingBox())!;
  await page.mouse.click(board.x + 40, board.y + 40, { button: "right" });
  await settled(page);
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
  await page.waitForTimeout(450); // the time is what is tested: still open a while after the release
  expect(await isOpen(page, "file-menu")).toBe(true);
  await expect(fileMenu(page).locator(".menu-label")).toHaveText("고객 인터뷰 메모.docx");
  // A finger that moves scrolls instead.
  await page.keyboard.press("Escape");
  await settled(page);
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
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// Checkbox items and submenus in a context menu, and RTL (the row at the end of the page).
const at = async (page: Page, testId: string) => {
  await page.getByTestId(testId).scrollIntoViewIfNeeded();
  return (await page.getByTestId(testId).boundingBox())!;
};

test("checkbox items keep it open; a submenu opens beside its row on hover; a pick in it closes everything", async ({ page }) => {
  const area = await at(page, "event");
  await page.mouse.click(area.x + 60, area.y + 20, { button: "right" });
  await expect.poll(() => isOpen(page, "event-menu")).toBe(true);
  await settled(page);
  const pin = page.getByRole("menuitemcheckbox", { name: "맨 위에 고정" });
  await expect(pin).toHaveAttribute("aria-checked", "false");
  await pin.click();
  await expect(pin).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("event")).toContainText("고정");
  await settled(page);
  expect(await isOpen(page, "event-menu")).toBe(true);
  const r = (await page.getByTestId("event-share").boundingBox())!;
  await page.mouse.move(r.x + 30, r.y + r.height / 2);
  await expect.poll(() => isOpen(page, "event-share-sub")).toBe(true);
  await settled(page);
  const menu = (await page.getByTestId("event-menu").boundingBox())!, sub = (await page.getByTestId("event-share-sub").boundingBox())!;
  expect(sub.x).toBeGreaterThanOrEqual(menu.x + menu.width - 2);
  await page.getByRole("menuitem", { name: "캘린더 초대 보내기" }).click();
  await expect(page.getByTestId("log")).toHaveText("일정 공유 → 캘린더 초대 보내기");
  await expect.poll(() => isOpen(page, "event-menu")).toBe(false);
  expect(await isOpen(page, "event-share-sub")).toBe(false);
});

test("from the keyboard: ArrowRight into the submenu, Escape back to its row, Escape again back to the area @cross", async ({ page }) => {
  await at(page, "event");
  await page.getByTestId("event").focus();
  await page.keyboard.press("Shift+F10");
  await expect.poll(() => isOpen(page, "event-menu")).toBe(true);
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("event-share")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "event-share-sub")).toBe(true);
  await expect(page.getByRole("menuitem", { name: "링크 복사" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "event-share-sub")).toBe(false);
  expect(await isOpen(page, "event-menu")).toBe(true);
  await expect(page.getByTestId("event-share")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "event-menu")).toBe(false);
  await expect(page.getByTestId("event")).toBeFocused();
});

test("RTL: it opens to the left of the pointer, and its submenu to the left of its row", async ({ page }) => {
  const area = await at(page, "rtl-area");
  const x = area.x + area.width / 2, y = area.y + 20;
  await page.mouse.click(x, y, { button: "right" });
  await expect.poll(() => isOpen(page, "rtl-ctx-menu")).toBe(true);
  await settled(page);
  const m = (await page.getByTestId("rtl-ctx-menu").boundingBox())!;
  expect(Math.abs(m.x + m.width - x)).toBeLessThanOrEqual(1); // its right edge at the pointer
  expect(await page.getByTestId("rtl-ctx-menu").evaluate((el) => el.style.transformOrigin)).toMatch(/^right /);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("rtl-ctx-trigger")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => isOpen(page, "rtl-ctx-sub")).toBe(true);
  await settled(page);
  const s = (await page.getByTestId("rtl-ctx-sub").boundingBox())!;
  expect(s.x + s.width).toBeLessThanOrEqual(m.x + 2);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "rtl-ctx-sub")).toBe(false);
  await expect(page.getByTestId("rtl-ctx-trigger")).toBeFocused();
});
