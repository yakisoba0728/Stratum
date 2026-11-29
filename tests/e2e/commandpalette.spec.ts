import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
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
  // The first key turns on the keyboard's wash (a colour transition on the highlight); let it land before the glide is
  // frozen and walked. Seeking that colour-mix() transition, paused, stalls WebKit's frames.
  await page.keyboard.press("ArrowDown");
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

// The second palette: pages, async results and a custom filter (no ⌘K: opened by its button).
const nested = (page: Page) => page.getByRole("dialog", { name: "작업 팔레트" });
const nestedSearch = (page: Page) => nested(page).getByRole("combobox");
const nestedNames = (page: Page) => nested(page).getByRole("option").locator(".command-palette-text > span:first-child");
const crumbs = (page: Page) => nested(page).locator(".command-palette-crumb");
const openNested = async (page: Page) => {
  await page.getByTestId("open-nested").click();
  await expect(nested(page)).toBeVisible();
  await expect(nestedSearch(page)).toBeFocused();
};

test("pages: an item with a chevron opens its own list behind a breadcrumb; Backspace and Escape go back; a leaf runs", async ({ page }) => {
  await openNested(page);
  await expect(nested(page).getByRole("option", { name: "담당자 지정" }).locator(".command-palette-more")).toHaveCount(1);
  await page.keyboard.type("담당");
  await page.keyboard.press("Enter");
  await expect(crumbs(page)).toHaveText(["담당자 지정"]);
  await expect(nestedSearch(page)).toHaveValue("");
  await expect(nestedNames(page)).toHaveText(["디자인 팀", "개발 팀", "마케팅 팀"]);
  await expect(nested(page).getByRole("button", { name: "뒤로" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(crumbs(page)).toHaveText(["담당자 지정", "개발 팀"]);
  await expect(nestedNames(page)).toHaveText(["이준", "최민", "한결"]);
  // The path sits before the search, on one row with it.
  const [c, s] = [(await crumbs(page).last().boundingBox())!, (await nestedSearch(page).boundingBox())!];
  expect(c.x + c.width).toBeLessThanOrEqual(s.x + 1);
  expect(Math.abs(c.y + c.height / 2 - (s.y + s.height / 2))).toBeLessThan(2);
  await page.keyboard.press("Backspace");
  await expect(crumbs(page)).toHaveText(["담당자 지정"]);
  // Back on the item that opened the page just left.
  await expect.poll(() => nestedSearch(page).evaluate((el) => document.getElementById(el.getAttribute("aria-activedescendant") ?? "")?.dataset.id)).toBe("t:개발");
  await page.keyboard.press("Escape");
  await expect(crumbs(page)).toHaveCount(0);
  await expect(nested(page)).toBeVisible();
  // A leaf two pages down runs and closes; reopening starts at the top.
  await nested(page).getByRole("option", { name: "담당자 지정" }).click();
  await nested(page).getByRole("option", { name: "마케팅 팀" }).click();
  await nested(page).getByRole("option", { name: "정다은" }).click();
  await expect(nested(page)).toBeHidden();
  await expect(page.getByTestId("nested-log")).toHaveText("담당자: 정다은");
  await expect(page.getByTestId("open-nested")).toBeFocused();
  await openNested(page);
  await expect(crumbs(page)).toHaveCount(0);
});

test("entering a page slides the new list in from the end; going back, from the start", async ({ page }) => {
  await openNested(page);
  await settled(page);
  const x = () => nested(page).locator(".command-palette-list").evaluate((el) => parseFloat(getComputedStyle(el).translate) || 0);
  const o = () => nested(page).locator(".command-palette-list").evaluate((el) => Number(getComputedStyle(el).opacity));
  await stretch(page);
  await nested(page).getByRole("option", { name: "우선순위 바꾸기" }).click();
  const into = await scrub(page, "dialog.command-palette .command-palette-list", 8, async () => ({ x: await x(), o: await o() }));
  await release(page);
  expect(into.some((f) => f.x > 1 && f.o < 1), JSON.stringify(into)).toBe(true);
  for (const f of into) expect(f.x).toBeGreaterThanOrEqual(-0.5);
  // A first key turns on the keyboard's wash; let that colour transition land before the next walk (seeking it,
  // paused, stalls WebKit's frames), so only the page change moves.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await settled(page);
  await stretch(page);
  await page.keyboard.press("Backspace");
  const out = await scrub(page, "dialog.command-palette .command-palette-list", 8, x);
  await release(page);
  expect(out.some((v) => v < -1), JSON.stringify(out)).toBe(true);
  for (const v of out) expect(v).toBeLessThanOrEqual(0.5);
});

test("async: the loading row shows while the server works, then its files follow the matching commands; a files page lists only them", async ({ page }) => {
  await openNested(page);
  // The loading row and aria-busy, read together in the frame the row appears (the pretend server answers in under half
  // a second: a later separate read can land after it).
  const busy = page.waitForFunction(() => {
    const d = document.querySelector("dialog[open]");
    return d?.querySelector(".command-palette-loading") ? d.querySelector("[role=listbox]")!.getAttribute("aria-busy") ?? "none" : false;
  }, undefined, { polling: "raf" });
  await page.keyboard.type("보고");
  expect(await (await busy).jsonValue()).toBe("true");
  await expect(nested(page).locator(".command-palette-loading")).toBeHidden({ timeout: 5000 });
  await expect(nested(page).getByRole("group", { name: "파일" }).getByRole("option")).toHaveText(["보고서_11월.pdf", "보고서_10월.pdf"]);
  await expect(nested(page).getByRole("status")).toHaveText("명령 2개");
  // The files page: nothing static, the server's whole answer.
  await page.keyboard.press("Escape");
  await page.keyboard.type("파일 찾");
  await page.keyboard.press("Enter");
  await expect(crumbs(page)).toHaveText(["파일 찾기"]);
  await expect(nestedNames(page)).toHaveCount(7, { timeout: 5000 });
  await page.keyboard.type("docx");
  await expect(nestedNames(page)).toHaveText(["회의록_주간.docx", "계약서_초안.docx"], { timeout: 5000 });
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(nested(page)).toBeHidden();
  await expect(page.getByTestId("nested-log")).toHaveText("계약서_초안.docx 열기");
});

test("the custom filter lists prefix matches before matches further in", async ({ page }) => {
  await openNested(page);
  await page.keyboard.type("파일");
  // "파일 찾기" starts with it; "새 파일 올리기" only has it as a later word.
  await expect(nestedNames(page).first()).toHaveText("파일 찾기");
  await expect(nestedNames(page).nth(1)).toHaveText("새 파일 올리기");
});

test("no axe violations inside a page with results loading @chromium", async ({ page }) => {
  await openNested(page);
  await nested(page).locator('[role=option][data-id="files"]').click();
  await page.keyboard.type("시안");
  await expect(nested(page).locator(".command-palette-loading")).toBeVisible();
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
  await expect(nested(page).locator(".command-palette-loading")).toBeHidden({ timeout: 5000 });
  expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
});
