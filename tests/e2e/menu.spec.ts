import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

test.beforeEach(async ({ page }) => {
  await page.goto("/#menu");
  await page.evaluate(() => document.fonts.ready);
});

const isOpen = (page: Page, testId: string) => page.getByTestId(testId).evaluate((el) => el.matches(":popover-open"));
const opacity = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));

test("a real click opens the menu below, and clicking its trigger again closes it", async ({ page }) => {
  const trigger = page.getByTestId("row-0");
  await trigger.click();
  await expect.poll(() => isOpen(page, "row-menu-0")).toBe(true);
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  // Measure the resting position: the panel rises 6px into place while it opens.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  const t = (await trigger.boundingBox())!;
  const m = (await page.getByTestId("row-menu-0").boundingBox())!;
  expect(m.y).toBeGreaterThan(t.y + t.height - 1);
  expect(await page.getByTestId("row-menu-0").evaluate((el) => el.style.transformOrigin)).toMatch(/^right top( 0px)?$/);
  // align="end": the right edges line up.
  expect(Math.abs(m.x + m.width - (t.x + t.width))).toBeLessThan(2);
  await settled(page);
  await trigger.click();
  await expect.poll(() => isOpen(page, "row-menu-0")).toBe(false);
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

const mid = (o: number) => o > 0.02 && o < 0.98;
// WebKit and Firefox hold a closing panel on a real timer of the stretched --dur (place.ts hold()). Six seek-and-read
// round trips through the exit outlast ×20 (3.6 s) on a loaded runner, and the last reads find it gone: ×100 (18 s).
const HELD = 100;
/** Reads the closing panel at points through its exit (the ease-in fade is still near 1 before halfway). */
async function exit<T>(page: Page, selector: string, read: () => Promise<T>) {
  const out: T[] = [];
  for (const at of [0.5, 0.6, 0.7, 0.8, 0.9, 0.95]) {
    await seek(page, at, selector);
    out.push(await read());
  }
  return out;
}

test("a menu in a narrow transformed row opens at its own width on the first open, right edge on the trigger's @cross", async ({ page }) => {
  // The closed panel is measured on a clone beside it; a transformed row would be that clone's containing block and cap
  // its width at the row's. No minimum width here, so the width is the content's.
  const row = page.getByTestId("row-menu-0").locator("xpath=..");
  await row.evaluate((li) => li.style.setProperty("--menu-w", "0px"));
  const trigger = page.getByTestId("row-0"), menu = page.getByTestId("row-menu-0");
  const open = async () => {
    await trigger.click();
    await expect.poll(() => isOpen(page, "row-menu-0")).toBe(true);
    await settled(page);
    const t = (await trigger.boundingBox())!, m = (await menu.boundingBox())!;
    expect(Math.abs(m.x + m.width - (t.x + t.width))).toBeLessThan(2);
    await page.keyboard.press("Escape");
    await expect.poll(() => isOpen(page, "row-menu-0")).toBe(false);
    await settled(page);
    return m.width;
  };
  const wide = await open();
  await row.evaluate((li) => Object.assign(li.style, { width: "80px", transform: "translateX(0px)" }));
  expect(wide).toBeGreaterThan(80 + 20);
  expect(Math.abs((await open()) - wide)).toBeLessThan(1);
});

test("the panel grows in mid-flight and rows stagger in", async ({ page }) => {
  const panelSel = "[data-testid=row-menu-0]", rowSel = "[data-testid=row-menu-0] [role=menuitem]:last-of-type";
  await stretch(page);
  await page.getByTestId("row-0").click();
  const s = await scrub(page, panelSel, 12, () => Promise.all([opacity(page, panelSel), opacity(page, rowSel)]));
  await release(page);
  expect(s.some(([panel]) => mid(panel)), JSON.stringify(s)).toBe(true);
  expect(s.some(([, row]) => mid(row)), JSON.stringify(s)).toBe(true);
  await settled(page);
  expect(await opacity(page, panelSel)).toBe(1);
  expect(await opacity(page, rowSel)).toBe(1);
});

test("reopening during the close fade doesn't blink the rows @cross", async ({ page }) => {
  const trigger = page.getByTestId("row-1");
  await trigger.click();
  await settled(page);
  const panelSel = "[data-testid=row-menu-1]";
  const before = await opacity(page, `${panelSel} .menu-item:nth-of-type(3)`);
  // Is the panel still on screen, and how opaque are it and a row?
  const read = () => page.locator(panelSel).evaluate((el) =>
    [getComputedStyle(el).display, Number(getComputedStyle(el.querySelector(".menu-item:nth-of-type(3)")!).opacity), Number(getComputedStyle(el).opacity)] as [string, number, number]);
  // Close, frozen early in the fade, then reopen there, with real clicks.
  await stretch(page);
  await trigger.click();
  expect(await seek(page, 0.3, panelSel)).toBeGreaterThan(0);
  await trigger.click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const samples = [await read()];
  if (await seek(page, 0, panelSel)) samples.push(...(await scrub(page, panelSel, 12, read)));
  await release(page);
  await settled(page);
  samples.push(await read());
  expect(await isOpen(page, "row-menu-1")).toBe(true);
  // The panel stays up through the reopen in every engine (WebKit and Firefox: held by the component), the rows never
  // dip, and the panel turns around rather than restarting its entrance from 0.
  for (const [display, row, panel] of samples) {
    expect(display, JSON.stringify(samples)).not.toBe("none");
    expect(row, JSON.stringify(samples)).toBeGreaterThanOrEqual(before - 0.001);
    expect(panel, JSON.stringify(samples)).toBeGreaterThan(0.5);
  }
});

test("closing fades the panel out through mid values in every engine; focus is back at once", async ({ page }) => {
  const trigger = page.getByTestId("sort");
  await trigger.click();
  await settled(page);
  await stretch(page, HELD);
  await page.keyboard.press("Escape");
  const frames = await exit(page, "[data-testid=sort-menu]", () =>
    page.getByTestId("sort-menu").evaluate((el) => (getComputedStyle(el).display === "none" ? -1 : Number(getComputedStyle(el).opacity))));
  await expect(trigger).toBeFocused(); // while the panel is still fading
  await release(page);
  expect(frames.filter((o) => o > 0.05 && o < 0.95).length, JSON.stringify(frames)).toBeGreaterThan(3);
  expect(await isOpen(page, "sort-menu")).toBe(false);
});

test("the panel keeps its size and place while it fades out", async ({ page }) => {
  const trigger = page.getByTestId("sort");
  await trigger.click();
  await settled(page);
  const menu = page.getByTestId("sort-menu");
  const read = () => menu.evaluate((el: HTMLElement) => (getComputedStyle(el).display === "none" ? null : [el.offsetWidth, el.offsetHeight, el.offsetLeft, el.offsetTop]));
  const before = await read();
  await stretch(page, HELD);
  await page.keyboard.press("Escape");
  const frames = await exit(page, "[data-testid=sort-menu]", read);
  await release(page);
  for (const f of frames) expect(f).toEqual(before);
  // Gone once the exit is over (WebKit and Firefox: the component's hold ends on a timer of --dur). The hold above runs
  // 18 s, so this is a fresh close at the normal length: reopening turns the held panel around and clears its timer.
  await trigger.click();
  await settled(page);
  await page.keyboard.press("Escape");
  await expect.poll(() => read(), { timeout: 8000 }).toBeNull();
});

test("switching from one menu to another opens the second and closes the first", async ({ page }) => {
  await page.getByTestId("sort").click();
  await expect.poll(() => isOpen(page, "sort-menu")).toBe(true);
  await page.getByTestId("row-0").click();
  await expect.poll(() => isOpen(page, "row-menu-0")).toBe(true);
  expect(await isOpen(page, "sort-menu")).toBe(false);
  await expect(page.getByTestId("sort")).toHaveAttribute("aria-expanded", "false");
  await page.getByTestId("export").click();
  await expect.poll(() => isOpen(page, "export-menu")).toBe(true);
  expect(await isOpen(page, "row-menu-0")).toBe(false);
  // Focus ends up in the menu that is open, not back on an earlier trigger.
  await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[popover]")?.getAttribute("data-testid"))).toBe("export-menu");
});

test("a menu near the bottom edge opens upward from its bottom corner", async ({ page }) => {
  const trigger = page.getByTestId("lang");
  await trigger.click();
  const menu = page.getByTestId("lang-menu");
  await expect.poll(() => isOpen(page, "lang-menu")).toBe(true);
  await settled(page);
  const t = (await trigger.boundingBox())!;
  const m = (await menu.boundingBox())!;
  expect(m.y + m.height).toBeLessThanOrEqual(t.y + 1);
  expect(await menu.getAttribute("data-side")).toBe("top");
  expect(await menu.evaluate((el) => el.style.transformOrigin)).toMatch(/^right bottom( 0px)?$/);
  const vh = page.viewportSize()!.height;
  expect(await menu.evaluate((el) => parseFloat(el.style.maxHeight))).toBeLessThanOrEqual(vh);
});

test("keyboard: arrows open and move, wrap, skip disabled, Escape returns focus @cross", async ({ page }) => {
  const trigger = page.getByTestId("row-2");
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "row-menu-2")).toBe(true);
  const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim());
  await expect.poll(focused).toBe("편집⌘E");
  await expect(page.locator("[data-testid=row-menu-2] .menu-hl")).toHaveAttribute("data-kbd", "");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(await focused()).toBe("공유");
  await page.keyboard.press("ArrowDown"); // 보관 is disabled in this row: skipped
  expect(await focused()).toBe("삭제⌫");
  await page.keyboard.press("ArrowDown"); // wraps
  expect(await focused()).toBe("편집⌘E");
  await page.keyboard.press("End");
  expect(await focused()).toBe("삭제⌫");
  await page.keyboard.press("Home");
  expect(await focused()).toBe("편집⌘E");
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "row-menu-2")).toBe(false);
  await expect(trigger).toBeFocused();
  // ArrowUp opens on the last item.
  await page.keyboard.press("ArrowUp");
  await expect.poll(focused).toBe("삭제⌫");
  await page.keyboard.press("Tab");
  await expect.poll(() => isOpen(page, "row-menu-2")).toBe(false);
});

test("picking blinks the highlight, then closes, returns focus and runs onSelect", async ({ page }) => {
  const trigger = page.getByTestId("row-0");
  await trigger.click();
  await settled(page);
  await stretch(page); // the blink and the close after it take their stretched time
  await page.getByRole("menuitem", { name: "복제" }).click();
  // The blink plays while the menu is still up; only then does it close.
  expect(await page.getByTestId("row-menu-0").evaluate((el) => [el.matches(":popover-open"), el.querySelector(".menu-hl")!.classList.contains("menu-hl-flash")])).toEqual([true, true]);
  await release(page);
  await expect.poll(() => isOpen(page, "row-menu-0"), { timeout: 8000 }).toBe(false);
  await expect(trigger).toBeFocused();
  await expect(page.getByTestId("log")).toHaveText("복제 → 분기 보고서.pdf");
});

test("the highlight glides between rows under the pointer", async ({ page }) => {
  await page.getByTestId("row-0").click();
  await settled(page);
  const a = (await page.getByRole("menuitem", { name: "편집" }).boundingBox())!;
  const b = (await page.getByRole("menuitem", { name: "공유" }).boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + a.height / 2);
  await settled(page);
  const hl = "[data-testid=row-menu-0] .menu-hl";
  const y = () => page.locator(hl).evaluate((el) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
  const from = await y();
  await stretch(page);
  await page.mouse.move(b.x + 20, b.y + b.height / 2);
  const ys = await scrub(page, hl, 12, y);
  await release(page);
  const to = await y();
  expect(to).toBeGreaterThan(from + 40);
  expect(ys.some((y) => y > from + 4 && y < to - 4), JSON.stringify(ys)).toBe(true);
});

test("radio: the tick moves to the pick and the trigger shows it", async ({ page }) => {
  const trigger = page.getByTestId("sort");
  await trigger.click();
  await expect(page.getByRole("menuitemradio", { name: "최근 수정순" })).toHaveAttribute("aria-checked", "true");
  // The group is named by the Label above it.
  await expect(page.locator("[data-testid=sort-menu] [role=group]")).toHaveAccessibleName("정렬 기준");
  await settled(page);
  await page.getByRole("menuitemradio", { name: "이름순" }).click();
  await expect(page.locator("[role=menuitemradio]", { hasText: "이름순" })).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => isOpen(page, "sort-menu")).toBe(false);
  await expect(trigger).toContainText("이름순");
  // Reopening starts on the checked item.
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent?.trim())).toBe("이름순");
});

test("typeahead jumps to the item starting with the typed letters", async ({ page }) => {
  await page.getByTestId("lang").focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "lang-menu")).toBe(true);
  await page.keyboard.press("e");
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent?.trim())).toBe("English");
  await page.keyboard.press("Escape");
  await page.getByTestId("export").focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "export-menu")).toBe(true);
  await page.keyboard.type("pn");
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent?.trim())).toBe("PNG 이미지");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("log")).toHaveText("내보내기 → PNG");
});

test("the trigger chevron turns while open", async ({ page }) => {
  await page.getByTestId("export").click();
  await settled(page);
  expect(await page.locator("[data-testid=export] .menu-chevron").evaluate((el) => getComputedStyle(el).rotate)).toBe("180deg");
});

test("on a phone it is a bottom sheet with 48px rows", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.getByTestId("row-0").click();
  await settled(page);
  const m = (await page.getByTestId("row-menu-0").boundingBox())!;
  expect(Math.round(m.width)).toBe(390);
  expect(Math.round(m.y + m.height)).toBe(760);
  expect(Math.round((await page.getByRole("menuitem", { name: "편집" }).boundingBox())!.height)).toBe(48);
});

test("reduced motion: fades only, no travel or scale, picks close at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page);
  await page.getByTestId("row-0").click();
  await seek(page, 0.2, "[data-testid=row-menu-0]"); // early in the entrance
  const s = await page.getByTestId("row-menu-0").evaluate((el) => ({ scale: getComputedStyle(el).scale, translate: getComputedStyle(el).translate }));
  await release(page);
  expect(s.scale).toMatch(/^(1|none)$/);
  expect(s.translate).toMatch(/^(0px|none|0px 0px)$/);
  await page.getByRole("menuitem", { name: "편집" }).click();
  await expect.poll(() => isOpen(page, "row-menu-0")).toBe(false);
});

test("no axe violations with a menu open @chromium", async ({ page }) => {
  await page.getByTestId("sort").click();
  await settled(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test("defaultOpen (mounted under StrictMode) opens once with the first row current", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.getByTestId("mount-open").click();
  await expect.poll(() => isOpen(page, "default-open")).toBe(true);
  await expect(page.getByRole("menuitem", { name: "모두 읽음으로 표시" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "default-open")).toBe(false);
  // Opened by mounting, not from its trigger: Chromium and Firefox hand focus back to where it was before; WebKit
  // drops it and the trigger takes it. Either way it isn't lost.
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toMatch(/^(mount-open|default-open-trigger)$/);
  expect(errors).toEqual([]);
});

test("reduced motion: the highlight is on the next row in the first frame after the key", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("row-2").focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "row-menu-2")).toBe(true);
  await settled(page);
  const hl = "[data-testid=row-menu-2] .menu-hl";
  const y = () => page.locator(hl).evaluate((el) => getComputedStyle(el).translate);
  const before = await y();
  // Armed before the key: a read sent after it can land frames later and miss a held highlight.
  await page.evaluate((sel) => {
    (window as unknown as { __first: Promise<string> }).__first = new Promise((done) => document.addEventListener("keydown", () => requestAnimationFrame(() =>
      done(getComputedStyle(document.querySelector(sel)!).translate)), { capture: true, once: true }));
  }, hl);
  await page.keyboard.press("ArrowDown");
  const first = await page.evaluate(() => (window as unknown as { __first: Promise<string> }).__first);
  await settled(page);
  expect(await y()).not.toBe(before);
  expect(first).toBe(await y());
});

// Checkbox items and submenus (the demos at the end of the page).
const active = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim());
const box = async (page: Page, testId: string) => (await page.getByTestId(testId).boundingBox())!;
/** Opens 보기 from the keyboard and moves to its 공유 row (rows: 사이드바, 미리 보기, 알림 배지, 공유, 묶어 보기, 새 창에서 열기). */
async function toShare(page: Page) {
  await page.getByTestId("view").focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "view-menu")).toBe(true);
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => active(page)).toBe("공유");
}

test("checkbox items toggle from a click or Enter and the menu stays open; closeOnSelect closes it", async ({ page }) => {
  const trigger = page.getByTestId("view");
  await trigger.click();
  await expect.poll(() => isOpen(page, "view-menu")).toBe(true);
  const sidebar = page.getByRole("menuitemcheckbox", { name: "사이드바" });
  await expect(sidebar).toHaveAttribute("aria-checked", "true");
  await settled(page);
  await sidebar.click();
  await expect(sidebar).toHaveAttribute("aria-checked", "false");
  await expect(page.getByTestId("view-state")).toContainText("사이드바 끔");
  await settled(page);
  expect(await isOpen(page, "view-menu")).toBe(true);
  await expect(sidebar).toBeFocused();
  // Enter on the next row checks it; its tick comes in and the menu stays.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const preview = page.getByRole("menuitemcheckbox", { name: "미리 보기" });
  await expect(preview).toHaveAttribute("aria-checked", "true");
  await settled(page);
  expect(await preview.locator(".menu-check").evaluate((el) => +getComputedStyle(el).opacity)).toBe(1);
  expect(await sidebar.locator(".menu-check").evaluate((el) => +getComputedStyle(el).opacity)).toBe(0);
  expect(await isOpen(page, "view-menu")).toBe(true);
  await page.getByRole("menuitemcheckbox", { name: "알림 배지" }).click();
  await expect(page.getByTestId("log")).toHaveText("알림 배지 → 끔");
  await expect.poll(() => isOpen(page, "view-menu")).toBe(false);
  await expect(trigger).toBeFocused();
});

test("a submenu opens beside its row from the keyboard; ArrowLeft and Escape close it back to its row @cross", async ({ page }) => {
  await toShare(page);
  const row = page.getByTestId("share-trigger");
  await expect(row).toHaveAttribute("aria-haspopup", "menu");
  await expect(row).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "share-sub")).toBe(true);
  expect(await isOpen(page, "view-menu")).toBe(true);
  await expect(row).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => active(page)).toBe("링크 복사");
  // The submenu's own highlight (the one in its submenu, 팀에 보내기, is another).
  await expect(page.locator("[data-testid=share-sub] > .menu-inner > .menu-hl")).toHaveAttribute("data-kbd", "");
  // Beside the menu toward the inline end (right), its first row level with the row that opened it.
  await settled(page);
  const menu = await box(page, "view-menu"), sub = await box(page, "share-sub"), r = (await row.boundingBox())!;
  expect(sub.x).toBeGreaterThanOrEqual(menu.x + menu.width - 2);
  expect(Math.abs((await page.getByRole("menuitem", { name: "링크 복사" }).boundingBox())!.y - r.y)).toBeLessThan(3);
  expect(await page.getByTestId("share-sub").getAttribute("data-side")).toBe("right");
  // Its keys stay in it: the arrows wrap inside the submenu.
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => active(page)).toBe("팀에 보내기");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => isOpen(page, "share-sub")).toBe(false);
  expect(await isOpen(page, "view-menu")).toBe(true);
  await expect(row).toBeFocused();
  // Enter opens it too; Escape closes only the submenu, then the menu.
  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(page, "share-sub")).toBe(true);
  await expect.poll(() => active(page)).toBe("링크 복사");
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "share-sub")).toBe(false);
  expect(await isOpen(page, "view-menu")).toBe(true);
  await expect(row).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "view-menu")).toBe(false);
  await expect(page.getByTestId("view")).toBeFocused();
});

test("Escape in the menu closes a submenu the pointer opened along with it; a click outside closes the whole tree @cross", async ({ page }) => {
  await page.getByTestId("view").click();
  await settled(page);
  const r = (await page.getByTestId("share-trigger").boundingBox())!;
  await page.mouse.move(r.x + 30, r.y + r.height / 2);
  await expect.poll(() => isOpen(page, "share-sub")).toBe(true);
  await expect(page.getByTestId("share-trigger")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "view-menu")).toBe(false);
  expect(await isOpen(page, "share-sub")).toBe(false);
  await expect(page.getByTestId("view")).toBeFocused();
  // Two levels open, then a click on the page (the side nav's padding).
  await toShare(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "team-sub")).toBe(true);
  await page.mouse.click(5, 5);
  await expect.poll(() => isOpen(page, "view-menu")).toBe(false);
  expect(await isOpen(page, "share-sub")).toBe(false);
  expect(await isOpen(page, "team-sub")).toBe(false);
});

test("hover opens a submenu after a short rest, and a diagonal into it across another row keeps it open", async ({ page }) => {
  await page.getByTestId("view").click();
  await settled(page);
  const r = (await page.getByTestId("share-trigger").boundingBox())!;
  await page.mouse.move(r.x + 40, r.y + r.height / 2);
  await expect.poll(() => isOpen(page, "share-sub")).toBe(true);
  await settled(page);
  expect(await page.getByTestId("share-sub").getAttribute("data-side")).toBe("right");
  // From the row down and right to the submenu's third row, crossing 묶어 보기 below it.
  const team = (await page.getByTestId("team-trigger").boundingBox())!;
  const group = (await page.getByTestId("group-trigger").boundingBox())!;
  expect(team.y).toBeGreaterThan(group.y); // the path really crosses that row
  await page.mouse.move(team.x + 30, team.y + team.height / 2, { steps: 12 });
  expect(await isOpen(page, "share-sub")).toBe(true);
  await expect(page.getByTestId("team-trigger")).toBeFocused();
  await expect(page.getByTestId("share-trigger")).toHaveAttribute("data-current", "");
  // Resting there opens the next level; going back to a plain row of the menu closes them.
  await expect.poll(() => isOpen(page, "team-sub")).toBe(true);
  await settled(page);
  // It goes on the same way, never back over the menu (whose rows the pointer is about to return to).
  const menu = await box(page, "view-menu"), deeper = await box(page, "team-sub");
  expect(deeper.x >= menu.x + menu.width - 2 || deeper.x + deeper.width <= menu.x + 2).toBe(true);
  const plain = (await page.getByRole("menuitem", { name: "새 창에서 열기" }).boundingBox())!;
  await page.mouse.move(r.x + 40, r.y + r.height / 2);
  await page.mouse.move(plain.x + 20, plain.y + plain.height / 2);
  await expect.poll(() => isOpen(page, "share-sub")).toBe(false);
  expect(await isOpen(page, "team-sub")).toBe(false);
  expect(await isOpen(page, "view-menu")).toBe(true);
});

test("a pick two levels down closes everything, returns focus to the trigger and runs onSelect", async ({ page }) => {
  await page.getByTestId("view").click();
  await settled(page);
  await page.getByTestId("share-trigger").click();
  await expect.poll(() => isOpen(page, "share-sub")).toBe(true);
  // A mouse click opens it without pulling focus in; clicking again keeps it open.
  await expect(page.getByTestId("share-trigger")).toBeFocused();
  await page.getByTestId("share-trigger").click();
  expect(await isOpen(page, "share-sub")).toBe(true);
  await page.getByTestId("team-trigger").click();
  await expect.poll(() => isOpen(page, "team-sub")).toBe(true);
  await settled(page);
  await page.getByRole("menuitem", { name: "결제 팀" }).click();
  await expect(page.getByTestId("log")).toHaveText("공유 → 결제 팀");
  await expect.poll(() => isOpen(page, "view-menu")).toBe(false);
  expect(await isOpen(page, "share-sub")).toBe(false);
  expect(await isOpen(page, "team-sub")).toBe(false);
  await expect(page.getByTestId("view")).toBeFocused();
});

test("radio items in a submenu", async ({ page }) => {
  await page.getByTestId("view").click();
  await page.getByTestId("group-trigger").click();
  await expect.poll(() => isOpen(page, "group-sub")).toBe(true);
  await settled(page);
  await page.getByRole("menuitemradio", { name: "담당자별" }).click();
  await expect(page.getByTestId("view-state")).toContainText("담당자별");
  await expect.poll(() => isOpen(page, "view-menu")).toBe(false);
});

test("a submenu with no room at the inline end opens at the inline start", async ({ page }) => {
  await page.getByTestId("edge").click();
  await settled(page);
  await page.getByTestId("edge-trigger").click();
  await expect.poll(() => isOpen(page, "edge-sub")).toBe(true);
  await settled(page);
  const menu = await box(page, "edge-menu"), sub = await box(page, "edge-sub");
  expect(sub.x + sub.width).toBeLessThanOrEqual(menu.x + 2);
  expect(sub.x).toBeGreaterThanOrEqual(0);
  expect(await page.getByTestId("edge-sub").getAttribute("data-side")).toBe("left");
  expect(await page.getByTestId("edge-sub").evaluate((el) => el.style.transformOrigin)).toMatch(/^right top/);
});

test("a submenu slides in sideways from its row while it fades in", async ({ page }) => {
  await toShare(page);
  await settled(page);
  const sel = "[data-testid=share-sub]";
  const read = () => page.locator(sel).evaluate((el) => {
    const [x = "0", y = "0"] = getComputedStyle(el).translate.split(" ");
    return { x: parseFloat(x) || 0, y: parseFloat(y) || 0, o: +getComputedStyle(el).opacity };
  });
  await stretch(page);
  await page.keyboard.press("ArrowRight");
  // Opened to the right of the menu (it has room there), so it comes in from the left, from its row's side.
  expect(await page.getByTestId("share-sub").getAttribute("data-side")).toBe("right");
  const s = await scrub(page, sel, 12, read);
  await release(page);
  expect(s.some((f) => f.x < -0.5 && f.o > 0.02 && f.o < 0.98), JSON.stringify(s)).toBe(true);
  expect(s[0].x, JSON.stringify(s)).toBeLessThan(-1);
  // Sideways only; it lands on the spring, so a slight overshoot past 0 is allowed, never a swing back the other way.
  for (const f of s) expect(Math.abs(f.y), JSON.stringify(s)).toBeLessThan(0.5);
  for (const f of s) expect(f.x, JSON.stringify(s)).toBeLessThan(1);
  await settled(page);
  expect(await read()).toEqual({ x: 0, y: 0, o: 1 });
});

test("RTL: the submenu opens to the left, its arrow points left, and ArrowLeft/ArrowRight are mirrored", async ({ page }) => {
  await page.getByTestId("rtl").focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "rtl-menu")).toBe(true);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("rtl-trigger")).toBeFocused();
  expect(await page.locator("[data-testid=rtl-trigger] .menu-subarrow").evaluate((el) => getComputedStyle(el).scale)).toBe("-1 1");
  await page.keyboard.press("ArrowRight"); // outward in RTL: nothing to close at the menu's own level
  expect(await isOpen(page, "rtl-sub")).toBe(false);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => isOpen(page, "rtl-sub")).toBe(true);
  await expect.poll(() => active(page)).toBe("한국어");
  await settled(page);
  const menu = await box(page, "rtl-menu"), sub = await box(page, "rtl-sub");
  expect(sub.x + sub.width).toBeLessThanOrEqual(menu.x + 2);
  expect(await page.getByTestId("rtl-sub").getAttribute("data-side")).toBe("left");
  await page.keyboard.press("ArrowLeft"); // inward: no deeper submenu here, it stays
  expect(await isOpen(page, "rtl-sub")).toBe(true);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "rtl-sub")).toBe(false);
  await expect(page.getByTestId("rtl-trigger")).toBeFocused();
});

test("on a phone a submenu is a sheet over the menu with a back row", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.getByTestId("view").click();
  await settled(page);
  await page.getByTestId("share-trigger").click();
  await expect.poll(() => isOpen(page, "share-sub")).toBe(true);
  await settled(page);
  const sub = await box(page, "share-sub");
  expect(Math.round(sub.width)).toBe(390);
  expect(Math.round(sub.y + sub.height)).toBe(760);
  const back = page.locator("[data-testid=share-sub] > .menu-inner > .menu-back"); // not the one in 팀에 보내기's sheet
  await expect(back).toHaveText("뒤로");
  expect((await back.boundingBox())!.y).toBeLessThan((await page.getByRole("menuitem", { name: "링크 복사" }).boundingBox())!.y);
  await back.click();
  await expect.poll(() => isOpen(page, "share-sub")).toBe(false);
  expect(await isOpen(page, "view-menu")).toBe(true);
  await expect(page.getByTestId("share-trigger")).toBeFocused();
});

test("no axe violations with a submenu open @chromium", async ({ page }) => {
  await toShare(page);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "share-sub")).toBe(true);
  await settled(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
