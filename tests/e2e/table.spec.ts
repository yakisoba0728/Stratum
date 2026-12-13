import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

const TABLE = "[data-testid=members-table]";
const SELBAR = "[data-testid=members-selbar]";
// Motion is read without the clock: stretch() the tokens, act, then seek()/scrub() the frozen animations.
test.describe.configure({ timeout: 60_000 });

test.beforeEach(async ({ page }) => {
  await page.goto("/#table");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(`${TABLE} .data-table-row`).first()).toBeVisible();
});

/** Every rendered member row (leaving ones included): name, top relative to the body, height, opacity, running ids. */
const snapshot = (page: Page) =>
  page.evaluate(async (sel) => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const body = document.querySelector(`${sel} .data-table-body`)!.getBoundingClientRect().top;
    return [...document.querySelectorAll<HTMLElement>(`${sel} .data-table-row`)].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        name: el.querySelector(".data-table-cell:nth-child(2)")!.textContent!,
        top: r.top - body,
        h: r.height,
        op: +getComputedStyle(el).opacity,
        leaving: el.hasAttribute("data-leaving"),
        anims: el.getAnimations().map((a) => a.id).filter(Boolean),
      };
    });
  }, TABLE);
const names = async (page: Page) => (await snapshot(page)).filter((r) => !r.leaving).map((r) => r.name);

test("sorting glides rows from their old place to the new one, and the arrow turns", async ({ page }) => {
  const before = await snapshot(page);
  await stretch(page);
  await page.getByTestId("members-table").getByRole("button", { name: "이름" }).click();
  const mid = await snapshot(page);
  const seen = await scrub(page, TABLE, 32, () => snapshot(page));
  await release(page);
  const after = await snapshot(page);
  expect(after.map((r) => r.name)).toEqual([...after.map((r) => r.name)].sort((a, b) => a.localeCompare(b, "ko")));
  // The row that travels furthest is somewhere between its old and new position mid-flight.
  const far = after.map((r) => ({ name: r.name, from: before.find((b) => b.name === r.name)!.top, to: r.top })).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))[0];
  expect(Math.abs(far.to - far.from)).toBeGreaterThan(200);
  const between = (t: number) => t > Math.min(far.from, far.to) + 4 && t < Math.max(far.from, far.to) - 4;
  expect(seen.some((f) => between(f.find((r) => r.name === far.name)!.top))).toBe(true);
  // It never jumps: it sets off from its old place, and no step (1/32 of the run; ease-out's first is 0.14 of the trip)
  // covers a quarter of the trip.
  const path = seen.map((f) => f.find((r) => r.name === far.name)!.top);
  expect(Math.abs(path[0] - far.from), JSON.stringify(path.map(Math.round))).toBeLessThan(1);
  expect(Math.max(...path.slice(1).map((t, i) => Math.abs(t - path[i]))), JSON.stringify(path.map(Math.round))).toBeLessThan(Math.abs(far.to - far.from) / 4);
  expect(mid.some((r) => r.anims.includes("flip"))).toBe(true);
  const header = page.getByTestId("members-table").getByRole("columnheader", { name: "이름" });
  await expect(header).toHaveAttribute("aria-sort", "ascending");
  await page.getByTestId("members-table").getByRole("button", { name: "이름" }).click();
  await expect(header).toHaveAttribute("aria-sort", "descending");
  await settled(page);
  expect(await header.locator("svg").evaluate((el) => getComputedStyle(el).rotate)).toBe("180deg");
});

test("rapid double sort restarts each row from where it is, one animation per row", async ({ page }) => {
  await stretch(page);
  const btn = (await page.getByTestId("members-table").getByRole("button", { name: "이름" }).boundingBox())!;
  await page.mouse.click(btn.x + btn.width / 2, btn.y + btn.height / 2);
  expect(await seek(page, 0.3, TABLE)).toBeGreaterThan(0); // the first glide part-way
  const was = await snapshot(page);
  await page.mouse.click(btn.x + btn.width / 2, btn.y + btn.height / 2);
  const mid = await snapshot(page);
  for (const r of mid) expect(r.anims.filter((id) => id === "flip").length).toBeLessThanOrEqual(1);
  expect(mid.every((r) => r.anims.length <= 1)).toBe(true);
  // The new glides start where the frozen ones left each row.
  await seek(page, 0, TABLE);
  for (const r of await snapshot(page)) expect(Math.abs(r.top - was.find((w) => w.name === r.name)!.top), r.name).toBeLessThan(1);
  await release(page);
  const after = await snapshot(page);
  expect(after.map((r) => r.name)).toEqual([...after.map((r) => r.name)].sort((a, b) => b.localeCompare(a, "ko")));
  expect(after.every((r, i) => Math.abs(r.top - i * after[0].h) < 1)).toBe(true);
});

test("shift-click selects a range; select-all is tri-state", async ({ page }) => {
  const rows = page.locator(`${TABLE} .data-table-row`);
  await rows.nth(1).getByRole("checkbox").click();
  await rows.nth(4).getByRole("checkbox").click({ modifiers: ["Shift"] });
  const selected = await rows.evaluateAll((els) => els.map((e) => e.getAttribute("aria-selected")));
  expect(selected.slice(0, 6)).toEqual(["false", "true", "true", "true", "true", "false"]);
  const all = page.locator(TABLE).getByRole("checkbox", { name: "모두 선택" });
  expect(await all.evaluate((el: HTMLInputElement) => el.indeterminate)).toBe(true);
  await all.click();
  expect(await rows.evaluateAll((els) => els.every((e) => e.getAttribute("aria-selected") === "true"))).toBe(true);
  expect(await all.evaluate((el: HTMLInputElement) => el.checked && !el.indeterminate)).toBe(true);
  await expect(page.getByTestId("members-selbar")).toContainText("24명 선택됨");
  await all.click();
  expect(await rows.evaluateAll((els) => els.some((e) => e.getAttribute("aria-selected") === "true"))).toBe(false);
});

test("the selection bar slides up from the card's bottom edge and the count rolls", async ({ page }) => {
  const bar = page.getByTestId("members-selbar");
  const card = (await page.getByTestId("members").boundingBox())!;
  const closedTop = (await bar.boundingBox())!.y;
  expect(closedTop).toBeGreaterThan(card.y + card.height);
  await expect(bar).toHaveAttribute("inert", "");
  await stretch(page);
  await page.locator(`${TABLE} .data-table-row`).nth(0).getByRole("checkbox").click();
  const tops = await scrub(page, SELBAR, 12, () => bar.evaluate((el) => el.getBoundingClientRect().top));
  await release(page);
  const open = (await bar.boundingBox())!;
  expect(Math.abs(open.y + open.height - (card.y + card.height))).toBeLessThan(1.5);
  expect(tops.some((t) => t < closedTop - 1 && t > open.y + 1)).toBe(true);
  await expect(bar).toContainText("1명 선택됨");
  await stretch(page);
  await page.locator(`${TABLE} .data-table-row`).nth(1).getByRole("checkbox").click();
  // Mid-roll the old number is still leaving beside the new one.
  expect(await bar.locator(".selection-bar-roll > span").count()).toBe(2);
  await seek(page, 1, SELBAR);
  await release(page);
  await expect(bar.locator(".selection-bar-roll > span")).toHaveCount(1);
  await expect(bar).toContainText("2명 선택됨");
  await page.getByRole("button", { name: "선택 해제" }).click();
  await settled(page);
  const after = (await page.getByTestId("members").boundingBox())!;
  expect((await bar.boundingBox())!.y).toBeGreaterThan(after.y + after.height);
  await expect(bar).toHaveAttribute("inert", "");
});

test("the selection bar keeps the space a unit starts with (English \" selected\" after the count)", async ({ page }) => {
  // The count is a flex row, so the unit after the rolling number is an anonymous flex item: a leading space in it was
  // dropped and LocaleProvider's English " selected" read "3selected" on screen (its accessible text kept the space).
  const bar = page.getByTestId("members-selbar");
  await page.locator(`${TABLE} .data-table-row`).nth(0).getByRole("checkbox").click();
  await expect(bar).toContainText("1명 선택됨");
  await settled(page);
  const gap = (unit: string) =>
    bar.evaluate((el, unit) => {
      const count = el.querySelector(".selection-bar-count")!;
      const text = [...count.childNodes].find((n) => n.nodeType === Node.TEXT_NODE)!;
      text.textContent = unit;
      const roll = count.querySelector(".selection-bar-roll")!.getBoundingClientRect();
      const letters = document.createRange(); // the unit's letters, without the space
      letters.setStart(text, unit.length - unit.trimStart().length);
      letters.setEnd(text, unit.length);
      return letters.getBoundingClientRect().left - roll.right;
    }, unit);
  // Korean: the unit sits right after the number.
  expect(Math.abs(await gap("명 선택됨"))).toBeLessThan(1);
  // English: a space's width between them.
  expect(await gap(" selected")).toBeGreaterThan(2);
});

// @chromium: it reads the fold mid-flight; on the table page, now heavy with five demos, software-painted WebKit in CI
// stalls a frame wait for a minute (CONVENTIONS: motion read mid-flight is Chromium-only in the all-engines run).
test("deleting folds the rows away; undo brings them back in order @chromium", async ({ page }) => {
  const original = await names(page);
  const rows = page.locator(`${TABLE} .data-table-row`);
  await rows.nth(1).getByRole("checkbox").click();
  await rows.nth(2).getByRole("checkbox").click();
  await settled(page);
  // The demo's undo bar closes on a real 6 s timer, which a slow WebKit runner can spend before the restore click
  // below; hold that one timer (the fold itself is read without the clock) so the test does not race it.
  await page.evaluate(() => {
    const set = window.setTimeout;
    window.setTimeout = ((fn: TimerHandler, ms?: number, ...rest: unknown[]) => set(fn, ms === 6000 ? 600_000 : ms, ...rest)) as typeof window.setTimeout;
  });
  await stretch(page);
  await page.getByTestId("members-delete").click();
  const out = await scrub(page, TABLE, 16, () => snapshot(page));
  await seek(page, 1, "[data-testid=members-undo]"); // the undo bar's stretched rise too, so it holds still for the click
  await release(page);
  const folding = out.filter((f) => f.some((r) => r.leaving));
  expect(folding[0].filter((r) => r.leaving).map((r) => r.name)).toEqual(original.slice(1, 3));
  // Mid-fold: both leavers part-way down to zero, and the row after them between its old and new place (pulled up, not jumped).
  // (The leavers stay while the fold is held still: the table's fallback for a fold that never ends waits for a paused one.)
  const seen = JSON.stringify(out.map((f) => [f.filter((r) => r.leaving).map((r) => Math.round(r.h)), Math.round(f.find((r) => r.name === original[3])?.top ?? -1)]));
  expect(folding.some((f) => {
    const l = f.filter((r) => r.leaving), next = f.find((r) => r.name === original[3])!;
    return l.length === 2 && l.every((r) => r.h > 0.5 && r.h < 47.5) && next.top > 48 + 1 && next.top < 48 * 3 - 1;
  }), seen).toBe(true);
  expect(await names(page)).toEqual(original.filter((_, i) => i !== 1 && i !== 2));
  const undo = page.getByTestId("members-undo");
  await expect(undo).toHaveAttribute("data-open", "");
  await expect(undo).toContainText("팀원 2명을 삭제했습니다.");
  await expect(page.getByTestId("members-restore")).toBeFocused();
  await stretch(page);
  await page.getByTestId("members-restore").click();
  const back = await scrub(page, TABLE, 16, () => snapshot(page));
  await release(page);
  await settled(page);
  // Returning rows unfold from nothing: first seen short, later part-way, finally full.
  const arriving = back.map((f) => f.filter((r) => original.slice(1, 3).includes(r.name))).filter((a) => a.length === 2);
  expect(arriving[0].every((r) => r.h < 24)).toBe(true);
  expect(arriving.some((a) => a.every((r) => r.h > 0.5 && r.h < 47.5))).toBe(true);
  expect(await names(page)).toEqual(original);
  expect((await snapshot(page)).every((r) => Math.abs(r.h - 48) < 0.5 && r.op === 1)).toBe(true);
});

test("arrow keys move the current row, Space selects, Enter opens", async ({ page }) => {
  const rows = page.locator(`${TABLE} .data-table-row`);
  await rows.nth(0).locator(".data-table-cell").nth(3).click();
  await expect(rows.nth(0)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(2)).toBeFocused();
  await expect(rows.nth(2)).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Space");
  await expect(rows.nth(2)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  const name = await rows.nth(2).locator(".data-table-cell").nth(1).textContent();
  await expect(page.getByTestId("members-opened")).toHaveText(`‘${name}’ 님의 프로필을 엽니다.`);
});

// @cross: each engine drops focus out of a node turning inert in its own way (and WebKit doesn't focus clicked buttons).
test("focus survives rows leaving: the next row takes it, and a closing selection bar hands it back to the table @cross", async ({ page }) => {
  const original = await names(page);
  const rows = page.locator(`${TABLE} .data-table-row`);
  const focusedName = () => page.evaluate(() => document.activeElement?.closest(".data-table-row")?.querySelector(".data-table-cell:nth-child(2)")?.textContent ?? document.activeElement?.tagName);
  await rows.nth(1).locator(".data-table-cell").nth(3).click();
  await page.keyboard.press("Space");
  await page.keyboard.press("Delete"); // the playground deletes the selection; the focused row folds away
  await settled(page);
  expect(await names(page)).toEqual(original.filter((_, i) => i !== 1));
  expect(await focusedName()).toBe(original[2]);
  await expect(rows.nth(1)).toHaveAttribute("aria-current", "true");
  // Arrow keys carry on from there, not from the first row.
  await page.keyboard.press("ArrowDown");
  expect(await focusedName()).toBe(original[3]);
  // The bar's clear button empties the selection under itself: focus goes back to the current row, not to <body>.
  await page.keyboard.press("Space");
  await page.getByTestId("members-selbar").getByRole("button", { name: "선택 해제" }).click();
  await settled(page);
  await expect(page.getByTestId("members-selbar")).toHaveAttribute("inert", "");
  expect(await focusedName()).toBe(original[3]);
});

test("search: leaving rows fold, then the empty state fades in; loading shows a skeleton", async ({ page }) => {
  await page.getByTestId("members-search").fill("없는사람");
  const empty = page.locator(`${TABLE} .data-table-empty`);
  await expect(empty).toHaveAttribute("data-state", "open");
  await expect(empty).toContainText("맞는 팀원이 없습니다");
  await settled(page);
  expect(await page.locator(`${TABLE} .data-table-row`).count()).toBe(0);
  expect(await empty.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await empty.getByRole("button", { name: "검색 지우기" }).click();
  await settled(page);
  expect(await names(page)).toHaveLength(24);

  await page.getByTestId("members-refresh").click();
  await expect(page.locator(`${TABLE} [role=grid]`)).toHaveAttribute("aria-busy", "true");
  expect(await page.locator(`${TABLE} .data-table-skel`).count()).toBeGreaterThan(0);
  await expect(page.locator(`${TABLE} [role=grid]`)).not.toHaveAttribute("aria-busy", "true");
  await expect(page.locator(`${TABLE} .data-table-row`)).toHaveCount(24);
});

test("rows that arrive as loading ends come in staggered, with no stale rows folding away", async ({ page }) => {
  await stretch(page);
  const t = page.getByTestId("files-table");
  await page.getByTestId("files-refresh").click();
  await expect(t.locator(".data-table-row .data-table-cell").first()).toHaveText("디자인 시안_12월.fig", { timeout: 10_000 });
  const rows = await t.evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>(".data-table-row")].map((r) => ({
      name: r.firstElementChild!.textContent, leaving: r.hasAttribute("data-leaving"), h: r.getBoundingClientRect().height,
      anims: r.getAnimations().map((a) => a.id).filter(Boolean),
    })),
  );
  expect(rows.map((r) => r.name)).toEqual(["디자인 시안_12월.fig", "회의록-11월.docx", "로고_최종_v3.png", "예산.xlsx", "출시 영상.mp4"]);
  expect(rows.some((r) => r.leaving)).toBe(false);
  expect(rows.every((r) => Math.abs(r.h - 48) < 0.5 && !r.anims.includes("fold"))).toBe(true);
  expect(rows.filter((r) => r.anims.includes("fade")).length).toBeGreaterThan(1);
});

test("sticky header and pinned column stay put while scrolling, with edge shadows", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const table = page.getByTestId("members-table");
  await table.scrollIntoViewIfNeeded();
  const box = (await table.boundingBox())!;
  const metrics = () =>
    table.evaluate((el) => {
      const head = el.querySelector(".data-table-head")!.getBoundingClientRect();
      const pinned = el.querySelector(".data-table-row .data-table-edge")!;
      return {
        top: el.getBoundingClientRect().top, left: el.getBoundingClientRect().left, headTop: head.top,
        pinnedLeft: pinned.getBoundingClientRect().left, pinnedShadow: getComputedStyle(pinned).boxShadow,
        headShadow: getComputedStyle(el.querySelector(".data-table-head")!).boxShadow,
        scrollX: el.scrollLeft, scrollY: el.scrollTop, overflowX: el.scrollWidth > el.clientWidth,
        rowH: el.querySelector(".data-table-row")!.getBoundingClientRect().height,
      };
    });
  const start = await metrics();
  expect(start.overflowX).toBe(true);
  expect(start.rowH).toBeGreaterThanOrEqual(44);
  // At rest the header has only its own hairline (an inset line under it, like every row); the drop shadow comes with
  // scrolling.
  expect(start.headShadow).toContain("0px -1px 0px 0px inset");
  expect(start.headShadow).not.toContain("6px 10px -8px");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 240);
  await expect.poll(async () => (await metrics()).scrollY).toBeGreaterThan(100);
  await settled(page);
  const down = await metrics();
  expect(Math.abs(down.headTop - down.top)).toBeLessThan(1);
  expect(down.headShadow).toContain("0px 6px 10px -8px");
  await page.mouse.wheel(200, 0);
  await expect.poll(async () => (await metrics()).scrollX).toBeGreaterThan(50);
  await settled(page);
  const side = await metrics();
  expect(Math.abs(side.pinnedLeft - start.pinnedLeft)).toBeLessThan(1);
  expect(side.pinnedShadow.split("rgb").length).toBeGreaterThan(start.pinnedShadow.split("rgb").length);
  // The check column stays pinned too.
  const check = await table.evaluate((el) => el.querySelector(".data-table-row .data-table-checkcell")!.getBoundingClientRect().left - el.getBoundingClientRect().left);
  expect(Math.abs(check)).toBeLessThan(1);
});

test("reduced motion: no glide or fold, things only fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page);
  await page.getByTestId("members-table").getByRole("button", { name: "이름" }).click();
  const mid = await snapshot(page);
  expect(mid.some((r) => r.anims.includes("flip"))).toBe(false);
  expect(mid.every((r, i) => Math.abs(r.top - i * 48) < 1)).toBe(true);

  const rows = page.locator(`${TABLE} .data-table-row`);
  await rows.nth(0).getByRole("checkbox").click();
  const bar = page.getByTestId("members-selbar");
  expect(await bar.evaluate((el) => getComputedStyle(el).translate)).toMatch(/^(none|0px( 0px)?)$/);
  await page.getByTestId("members-delete").click();
  await seek(page, 0.5, TABLE);
  const fading = await snapshot(page);
  expect(fading.some((r) => r.anims.includes("fold") || r.anims.includes("flip"))).toBe(false);
  const leavers = fading.filter((x) => x.leaving);
  expect(leavers).toHaveLength(1);
  expect(leavers[0].h).toBeCloseTo(48, 0);
  expect(leavers[0].anims).toEqual(["fade"]);
  expect(leavers[0].op).toBeLessThan(1);
  await release(page);
  await expect(page.locator(`${TABLE} .data-table-row[data-leaving]`)).toHaveCount(0);
});

test("payments: row click and Enter open a row; amounts align right", async ({ page }) => {
  const t = page.getByTestId("payments-table");
  const rows = t.locator(".data-table-row");
  await rows.nth(1).click();
  await expect(page.getByTestId("payments-opened")).toHaveText("INV-2026-1173 결제를 열었습니다.");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("payments-opened")).toHaveText("INV-2026-1166 결제를 열었습니다.");
  const [cell, text] = await rows.nth(0).locator(".data-table-end").evaluate((el) => [el.getBoundingClientRect().right, el.firstElementChild!.getBoundingClientRect().right]);
  expect(cell - text).toBeCloseTo(16, 0);
});

test("no axe violations: page, open selection bar, empty state, badge page @chromium", async ({ page }) => {
  // Five axe passes over a page that now also holds the 48-row cell-navigation demo: past the default 60 s on CI.
  test.slow();
  const check = async () => {
    const r = await new AxeBuilder({ page }).include("main").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  };
  await check();
  await page.locator(`${TABLE} .data-table-row`).nth(0).getByRole("checkbox").click();
  await page.getByTestId("files-toggle").click();
  await settled(page);
  await check();
  await page.getByTestId("members-search").fill("없는사람");
  await settled(page);
  await check();
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await settled(page);
  await check();
  await page.evaluate(() => delete document.documentElement.dataset.theme);
  await page.goto("/#badge");
  await check();
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await settled(page);
  await check();
});

// ---- keyboardNavigation="cell" (the 할 일 demo) ------------------------------------------------------------------------
// The demo has no timers of its own (archiving is immediate, no undo countdown), so nothing needs holding.
const GRID = "[data-testid=grid-table]";

/** The focused cell in the demo grid: row (0 = header) and column, the focused tag, its row's title, and the Tab stops. */
const gridFocus = (page: Page) =>
  page.evaluate((sel) => {
    const g = document.querySelector(`${sel} [role=grid]`)!;
    const cell = document.activeElement?.closest(".data-table-cell"), row = cell?.parentElement;
    const inGrid = !!cell && g.contains(cell);
    return {
      inGrid,
      r: inGrid ? [...g.querySelectorAll("[role=row]:not([data-leaving])")].indexOf(row!) : -1,
      c: inGrid ? [...row!.children].indexOf(cell!) : -1,
      tag: document.activeElement?.tagName,
      title: inGrid ? row!.children[1].textContent : null,
      stops: g.querySelectorAll("[tabindex='0']").length,
    };
  }, GRID);
/** Rects of the focused cell, the scroller's client box, the header, the pinned edge cell of the same row and the bar. */
const gridBoxes = (page: Page) =>
  page.evaluate((sel) => {
    const sc = document.querySelector<HTMLElement>(sel)!, b = sc.getBoundingClientRect();
    const cell = document.activeElement!.closest(".data-table-cell")!;
    const r = cell.getBoundingClientRect(), edge = cell.parentElement!.querySelector(".data-table-edge")!.getBoundingClientRect();
    const head = sc.querySelector(".data-table-head")!.getBoundingClientRect(), bar = document.querySelector("[data-testid=grid-selbar]")!.getBoundingClientRect();
    const left = b.left + sc.clientLeft;
    return {
      cell: { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, edge: { left: edge.left, right: edge.right },
      box: { left, right: left + sc.clientWidth, top: b.top + sc.clientTop, bottom: b.top + sc.clientTop + sc.clientHeight },
      headBottom: head.bottom, barTop: bar.top, scrollLeft: sc.scrollLeft, scrolledX: sc.hasAttribute("data-scrolled-x"),
    };
  }, GRID);
/** Tabs into the demo grid from the button before it (the one after it is disabled until something is archived). */
const enterGrid = async (page: Page) => {
  await page.getByTestId("grid").scrollIntoViewIfNeeded(); // all of the card in the window, so a page is the table's
  await page.getByTestId("grid-rtl").focus();
  await page.keyboard.press("Tab");
};

test("cell navigation: one Tab stop; arrows, Home/End, Ctrl+Home/End and PageUp/PageDown move between cells", async ({ page }) => {
  // The grid is one Tab stop both ways: nothing between it and the button before it (not the scroller either, which
  // Firefox would otherwise put in the Tab order), and the next Tab leaves it.
  await enterGrid(page);
  expect(await gridFocus(page)).toMatchObject({ inGrid: true, r: 1, c: 0, stops: 1 });
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByTestId("grid-rtl")).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await gridFocus(page)).toMatchObject({ inGrid: true, r: 1, c: 0 });
  await page.keyboard.press("Tab");
  expect(await page.evaluate((sel) => !!document.activeElement?.closest(sel), GRID)).toBe(false);
  await enterGrid(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(await gridFocus(page)).toMatchObject({ r: 3, c: 1, stops: 1 });
  await page.keyboard.press("End");
  expect(await gridFocus(page)).toMatchObject({ r: 3, c: 6, tag: "DIV" }); // two buttons: the cell holds focus
  await page.keyboard.press("Home");
  expect(await gridFocus(page)).toMatchObject({ r: 3, c: 0 });
  await page.keyboard.press("Control+End");
  expect(await gridFocus(page)).toMatchObject({ r: 48, c: 6 });
  // The last row scrolled into view, above the scroller's bottom.
  await expect.poll(async () => { const b = await gridBoxes(page); return b.cell.bottom <= b.box.bottom + 1 && b.cell.top >= b.headBottom - 1; }).toBe(true);
  await page.keyboard.press("Control+Home");
  expect(await gridFocus(page)).toMatchObject({ r: 0, c: 0 });
  // A page is the rows in view under the header: the one PageDown lands on is in view, and the next page is beyond it.
  await page.keyboard.press("PageDown");
  const first = await gridFocus(page);
  expect(first.r).toBeGreaterThan(3);
  await expect.poll(async () => { const b = await gridBoxes(page); return b.cell.bottom <= b.box.bottom + 1 && b.cell.top >= b.headBottom - 1; }).toBe(true);
  await page.keyboard.press("PageDown");
  const second = await gridFocus(page);
  expect(second.r - first.r).toBe(first.r);
  await page.keyboard.press("PageUp");
  expect((await gridFocus(page)).r).toBe(first.r);
  expect((await gridFocus(page)).stops).toBe(1);
});

test("cell navigation: Enter or Space on a header sorts; Space selects, Shift+↓ extends; a link takes focus, buttons are entered", async ({ page }) => {
  await enterGrid(page);
  const header = page.locator(`${GRID} [role=columnheader]`).nth(1);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  expect(await gridFocus(page)).toMatchObject({ r: 0, c: 1 });
  await page.keyboard.press("Enter");
  await expect(header).toHaveAttribute("aria-sort", "ascending");
  await page.keyboard.press("Space");
  await expect(header).toHaveAttribute("aria-sort", "descending");
  expect(await gridFocus(page)).toMatchObject({ r: 0, c: 1 }); // still on the header
  await settled(page);

  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  const rows = page.locator(`${GRID} .data-table-row`);
  expect((await rows.evaluateAll((els) => els.map((e) => e.getAttribute("aria-selected")))).slice(0, 4)).toEqual(["true", "true", "true", "false"]);
  await expect(page.getByTestId("grid-selbar")).toContainText("3개 선택됨");
  await page.keyboard.press("Shift+ArrowUp");
  expect((await rows.evaluateAll((els) => els.map((e) => e.getAttribute("aria-selected")))).slice(0, 4)).toEqual(["true", "true", "false", "false"]);

  // 첨부: its only widget, a link, takes focus; Enter is the link's.
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  expect(await gridFocus(page)).toMatchObject({ r: 2, c: 5, tag: "A", stops: 1 });
  const file = await page.evaluate(() => document.activeElement!.textContent);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("grid-status")).toHaveText(`${file} 파일을 엽니다.`);
  // 작업: two buttons. Enter goes in, Tab cycles them, Escape comes back out.
  await page.keyboard.press("ArrowRight");
  expect(await gridFocus(page)).toMatchObject({ c: 6, tag: "DIV" });
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => document.activeElement!.textContent)).toBe("수정");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement!.textContent)).toBe("보관");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement!.textContent)).toBe("수정");
  await page.keyboard.press("Enter");
  const { title } = await gridFocus(page);
  await expect(page.getByTestId("grid-status")).toHaveText(`‘${title}’을 수정합니다.`);
  await page.keyboard.press("Escape");
  expect(await gridFocus(page)).toMatchObject({ r: 2, c: 6, tag: "DIV", stops: 1 });
  // Enter on a plain cell acts on the row.
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("grid-status")).toHaveText(`‘${title}’ 상세를 엽니다.`);
});

test("cell navigation: focus stays on its cell through a sort and falls to the nearest row when its row is archived", async ({ page }) => {
  await enterGrid(page);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const before = await gridFocus(page);
  expect(before).toMatchObject({ r: 3, c: 2 });
  // Sort from outside the grid (a click() doesn't move focus): the focused row is re-inserted elsewhere.
  await page.evaluate((sel) => document.querySelector<HTMLButtonElement>(`${sel} [role=columnheader]:nth-child(3) button`)!.click(), GRID);
  await settled(page);
  const sorted = await gridFocus(page);
  expect(sorted).toMatchObject({ inGrid: true, c: 2, title: before.title, stops: 1 });
  expect(sorted.r).not.toBe(3);
  // Archive the focused row (Space, then Delete): the next row takes focus in the same column.
  const titles = await page.locator(`${GRID} .data-table-row`).evaluateAll((els) => els.map((e) => e.children[1].textContent));
  await page.keyboard.press("Space");
  await page.keyboard.press("Delete");
  await settled(page);
  expect(await gridFocus(page)).toMatchObject({ inGrid: true, r: sorted.r, c: 2, title: titles[sorted.r], stops: 1 });
  // The last row hands focus to the one before it; a button that archives its own row hands it on too.
  await page.keyboard.press("Control+End");
  const last = await gridFocus(page);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement!.textContent)).toBe("보관");
  await page.keyboard.press("Enter");
  await settled(page);
  expect(await gridFocus(page)).toMatchObject({ inGrid: true, r: last.r - 1, c: 6, tag: "DIV" });
  await expect(page.getByTestId("grid-status")).toHaveText(`‘${last.title}’을 보관했습니다.`);
});

test("cell navigation: the focused cell scrolls clear of the pinned column and the selection bar", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 844 }); // one column of playground, the table scrolling sideways
  await enterGrid(page);
  await page.keyboard.press("Space"); // the selection bar comes up
  await page.keyboard.press("End");
  let b = await gridBoxes(page);
  expect(b.scrollLeft).toBeGreaterThan(0);
  expect(b.cell.right).toBeLessThanOrEqual(b.box.right + 1);
  // Back toward the start: each cell comes out from under the pinned 제목 column.
  for (const c of [5, 4, 3, 2]) {
    await page.keyboard.press("ArrowLeft");
    b = await gridBoxes(page);
    expect((await gridFocus(page)).c).toBe(c);
    expect(b.cell.left, `column ${c}`).toBeGreaterThanOrEqual(b.edge.right - 1);
    expect(b.cell.right, `column ${c}`).toBeLessThanOrEqual(b.box.right + 1);
  }
  await settled(page);
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowDown");
  await expect.poll(async () => { const x = await gridBoxes(page); return x.cell.bottom <= Math.min(x.box.bottom, x.barTop) + 1; }).toBe(true);
});

test("cell navigation right to left: pins to the right, mirrors arrows and the pinned edge's shadow", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 844 }); // one column of playground, the table scrolling sideways
  await page.locator(GRID).scrollIntoViewIfNeeded();
  await page.getByTestId("grid-rtl").click();
  await enterGrid(page);
  await page.keyboard.press("ArrowLeft"); // the next column, to the left
  expect(await gridFocus(page)).toMatchObject({ r: 1, c: 1 });
  let b = await gridBoxes(page);
  // The check column is the rightmost; 제목 is pinned beside it.
  const check = await page.locator(`${GRID} .data-table-row`).first().locator(".data-table-checkcell").boundingBox();
  expect(Math.abs(check!.x + check!.width - b.box.right)).toBeLessThan(1);
  expect(b.cell.right).toBeLessThanOrEqual(check!.x + 1);
  await page.keyboard.press("End");
  b = await gridBoxes(page);
  expect(b.scrollLeft).toBeLessThan(0);
  await expect.poll(async () => (await gridBoxes(page)).scrolledX).toBe(true); // set from the scroll event
  expect(b.cell.left).toBeGreaterThanOrEqual(b.box.left - 1);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  b = await gridBoxes(page);
  expect((await gridFocus(page)).c).toBe(4);
  expect(b.cell.right).toBeLessThanOrEqual(b.edge.left + 1); // clear of the pinned column, on its left
  await settled(page);
  const shadow = await page.locator(`${GRID} .data-table-row .data-table-edge`).first().evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).toMatch(/(^|\s)-8px 0px 12px -8px/);
  expect(shadow).toMatch(/(^|\s)1px 0px 0px 0px inset/); // the hairline on its left side
});

test("no axe violations in cell navigation: focused cell, a cell's widgets, selection bar, right to left, dark @chromium", async ({ page }) => {
  const check = async () => {
    const r = await new AxeBuilder({ page }).include("[data-testid=grid]").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  };
  await page.locator(GRID).scrollIntoViewIfNeeded();
  await check();
  await enterGrid(page);
  await page.keyboard.press("Space");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await settled(page);
  await check();
  await page.keyboard.press("Escape");
  await page.getByTestId("grid-rtl").click();
  await settled(page);
  await check();
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await settled(page);
  await check();
});

// ---- A row-action Menu in a cell (the 공유 항목 demo) -------------------------------------------------------------------
const SHARES = "[data-testid=shares-table]";
const menuOpen = (page: Page, id: string) => page.locator(`[data-testid=share-menu-${id}]`).evaluate((el) => el.matches(":popover-open"));

test("cell navigation with a row Menu: its button is the cell's stop; Escape closes the open menu back to it @cross", async ({ page }) => {
  await page.getByTestId("shares").scrollIntoViewIfNeeded();
  await page.locator(`${SHARES} [role=grid] [tabindex='0']`).focus(); // the grid's one Tab stop: the first row's first cell
  await page.keyboard.press("End");
  // The menu's rows sit in the cell but aren't its widgets: the cell's one button takes focus straight away.
  const trigger = page.locator("[data-testid=share-more-s1]");
  await expect(trigger).toBeFocused();
  expect(await page.locator(`${SHARES} [role=grid] [tabindex='0']`).count()).toBe(1);

  await page.keyboard.press("Enter");
  await expect.poll(() => menuOpen(page, "s1")).toBe(true);
  const items = page.locator("[data-testid=share-menu-s1] [role=menuitem]");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowDown"); // the menu's keys, not the grid's
  await expect(items.nth(1)).toBeFocused();
  // Escape is the menu's: the browser closes it (the grid doesn't cancel the key) and focus goes back to the button.
  await page.keyboard.press("Escape");
  await expect.poll(() => menuOpen(page, "s1")).toBe(false);
  await expect(trigger).toBeFocused();

  // Picking a row closes the menu back to the button too; the arrows then move on between cells.
  await page.keyboard.press("Enter");
  await expect.poll(() => menuOpen(page, "s1")).toBe(true);
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("shares-status")).toHaveText("‘3분기 예산안’ 링크를 복사했습니다.");
  await expect.poll(() => menuOpen(page, "s1")).toBe(false);
  await expect(trigger).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(() => {
    const cell = document.activeElement!, row = cell.parentElement!;
    return { col: [...row.children].indexOf(cell), title: row.children[0].textContent };
  })).toEqual({ col: 2, title: "3분기 예산안" });
});

// ---- Server sorting, the columns menu and column resizing (the 청구서 demo) ------------------------------------------
const INV = "[data-testid=invoices-table]";
const handle = (page: Page, name: string) => page.locator(`${INV} [role=separator][aria-label="${name} 열 너비"]`);
/** The width of a handle's column in every row, the header first. */
const columnWidths = (page: Page, name: string) =>
  handle(page, name).evaluate((sep) => {
    const head = sep.parentElement!, i = [...head.parentElement!.children].indexOf(head);
    const rows = [head.parentElement!, ...head.closest(".data-table-grid")!.querySelectorAll(".data-table-row")];
    return rows.map((r) => r.children[i].getBoundingClientRect().width);
  });
const amounts = (page: Page) =>
  page.locator(`${INV} .data-table-row`).evaluateAll((rows) => rows.map((r) => Number(r.querySelector(".data-table-end")!.textContent!.replace(/[^\d]/g, ""))));
const showInvoices = async (page: Page) => {
  await page.getByTestId("invoices").scrollIntoViewIfNeeded();
  await expect(page.locator(`${INV} .data-table-row`)).toHaveCount(8);
};
const MENU_BUTTON = "[data-testid=invoices] .data-table-toolbar [aria-haspopup=menu]";

test("manual sort: a header click asks the 'server', and each page shows its rows in the order they came", async ({ page }) => {
  await showInvoices(page);
  await page.locator(`${INV} .data-table-sort`, { hasText: "금액" }).click();
  await expect(page.getByTestId("invoices-asked")).toHaveText("서버 요청: 금액 오름차순 · 1/4쪽");
  await expect(page.locator(`${INV} [role=columnheader][aria-sort=ascending]`)).toHaveText("금액");
  await settled(page);
  const first = await amounts(page);
  expect(first).toEqual([...first].sort((a, b) => a - b));
  // Sorted across every page, not within this one: the next page carries on where this one stopped.
  await page.getByTestId("invoices-pages").locator("button", { hasText: /^2$/ }).click();
  await expect(page.getByTestId("invoices-asked")).toHaveText("서버 요청: 금액 오름차순 · 2/4쪽");
  await settled(page);
  const second = await amounts(page);
  expect(Math.min(...second)).toBeGreaterThanOrEqual(Math.max(...first));
  // Descending comes back from the server largest first, and the table shows it as it came.
  await page.locator(`${INV} .data-table-sort`, { hasText: "금액" }).click();
  await expect(page.getByTestId("invoices-asked")).toHaveText("서버 요청: 금액 내림차순 · 1/4쪽");
  await settled(page);
  const down = await amounts(page);
  expect(down).toEqual([...down].sort((a, b) => b - a));
  expect(Math.min(...down)).toBeGreaterThanOrEqual(Math.max(...second));
});

test("columns menu: a checkbox row per column; toggling shows and hides columns and keeps the menu open", async ({ page }) => {
  await showInvoices(page);
  const headers = () => page.locator(`${INV} [role=columnheader]`).allTextContents();
  expect(await headers()).toEqual(["청구 번호", "고객", "금액", "상태", "청구일"]);
  const trigger = page.locator(MENU_BUTTON);
  await trigger.click();
  const menu = page.getByTestId("invoices-columns-menu");
  await expect(menu).toBeVisible();
  const row = (name: string) => menu.locator("[role=menuitemcheckbox]", { hasText: name });
  await expect(row("요금제")).toHaveAttribute("aria-checked", "false");
  await expect(row("청구 번호")).toBeDisabled(); // hideable: false
  await row("요금제").click();
  await expect(row("요금제")).toHaveAttribute("aria-checked", "true");
  expect(await headers()).toEqual(["청구 번호", "고객", "요금제", "금액", "상태", "청구일"]);
  await row("상태").click();
  expect(await headers()).toEqual(["청구 번호", "고객", "요금제", "금액", "청구일"]);
  await expect(menu).toBeVisible();
  // Every row follows the header: the same cells, at the same left edges.
  const lefts = await page.locator(`${INV} .data-table-head, ${INV} .data-table-row`).evaluateAll((rows) =>
    rows.map((r) => [...r.children].map((c) => Math.round(c.getBoundingClientRect().left)).join(",")));
  expect(new Set(lefts).size).toBe(1);
  // Escape closes it back to its button.
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("resizing by pointer: the edge follows the pointer, every row keeps the width, one commit at the end, limits hold @cross", async ({ page }) => {
  await showInvoices(page);
  const sep = handle(page, "고객");
  const [w0] = await columnWidths(page, "고객");
  const b = (await sep.boundingBox())!;
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let dx = 10; dx <= 60; dx += 10) await page.mouse.move(x + dx, y);
  // Mid-drag: the table is marked, the width followed, every row's cell matches the header, nothing committed yet.
  await expect(page.locator(INV)).toHaveAttribute("data-resizing", "");
  const mid = await columnWidths(page, "고객");
  expect(Math.abs(mid[0] - (w0 + 60))).toBeLessThan(1.5);
  for (const w of mid) expect(Math.abs(w - mid[0])).toBeLessThan(0.5);
  expect(Number(await sep.getAttribute("aria-valuenow"))).toBe(Math.round(mid[0]));
  await expect(page.getByTestId("invoices-status")).toHaveText("");
  // The handle stays under the pointer.
  const nb = (await sep.boundingBox())!;
  expect(Math.abs(nb.x + nb.width / 2 - (x + 60))).toBeLessThan(2);
  await page.mouse.up();
  await expect(page.locator(INV)).not.toHaveAttribute("data-resizing");
  const done = Math.round(mid[0]);
  await expect(page.getByTestId("invoices-status")).toHaveText(`고객 열을 ${done}px로 맞췄습니다.`);
  await expect(sep).toHaveAttribute("aria-valuenow", String(done));
  // Far to the left (to the window's left edge, further than the column is wide): it stops at its minWidth (120).
  const c = (await sep.boundingBox())!;
  await page.mouse.move(c.x + c.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(1, y, { steps: 4 });
  await page.mouse.up();
  await expect(sep).toHaveAttribute("aria-valuenow", "120");
  expect(Math.abs((await columnWidths(page, "고객"))[0] - 120)).toBeLessThan(0.5);
  // A double-click fits the widest cell (the longest name); 너비 되돌리기 puts the flexible track back.
  await sep.dblclick();
  const widest = await page.locator(`${INV} .data-table-row`).evaluateAll((rows) => Math.max(...rows.map((r) => {
    const cell = r.children[1] as HTMLElement, text = cell.querySelector(".data-table-text") as HTMLElement, cs = getComputedStyle(cell);
    return text.scrollWidth + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  })));
  // The fit measures the header cell too (label, sort mark, handle), so it is at least the widest body cell and
  // nothing in the column is cut: no body text overflows, and neither does the header's label.
  await expect.poll(async () => (await columnWidths(page, "고객"))[0]).toBeGreaterThanOrEqual(widest - 1);
  expect(await page.locator(`${INV} .data-table-row`).evaluateAll((rows) => rows.filter((r) => {
    const t = r.children[1]!.querySelector(".data-table-text") as HTMLElement;
    return t.scrollWidth > t.clientWidth + 1;
  }).length)).toBe(0);
  await page.getByTestId("invoices-reset").click();
  await expect.poll(async () => Math.round((await columnWidths(page, "고객"))[0])).toBe(Math.round(w0));
});

test("resizing by keyboard: Tab reaches the handle; ←/→ by 8px, Shift by 32px, Home/End to the limits; it shows the accent line", async ({ page }) => {
  await showInvoices(page);
  const sep = handle(page, "금액");
  await page.locator(`${INV} .data-table-sort`, { hasText: "금액" }).focus();
  await page.keyboard.press("Tab"); // after the sort button, its handle
  await expect(sep).toBeFocused();
  await settled(page);
  expect(await sep.evaluate((el) => getComputedStyle(el, "::after").opacity)).toBe("1");
  const width = async () => Math.round((await columnWidths(page, "금액"))[0]);
  expect(await width()).toBe(128);
  await page.keyboard.press("ArrowRight");
  expect(await width()).toBe(136);
  await page.keyboard.press("Shift+ArrowRight");
  expect(await width()).toBe(168);
  await page.keyboard.press("ArrowLeft");
  expect(await width()).toBe(160);
  await expect(page.getByTestId("invoices-status")).toHaveText("금액 열을 160px로 맞췄습니다.");
  await page.keyboard.press("Home");
  expect(await width()).toBe(96);
  await expect(sep).toHaveAttribute("aria-valuenow", "96");
  await page.keyboard.press("End");
  expect(await width()).toBe(960);
  await expect(sep).toHaveAttribute("aria-valuetext", "960px");
  for (const w of await columnWidths(page, "금액")) expect(Math.abs(w - 960)).toBeLessThan(0.5);
});

test("resizing a pinned column: the pin keeps its place while scrolling sideways, and the columns after it follow", async ({ page }) => {
  await showInvoices(page);
  await handle(page, "청구 번호").focus();
  await page.keyboard.press("End"); // 240px, its maxWidth
  await handle(page, "고객").focus();
  await page.keyboard.press("End"); // wide enough to scroll sideways
  const boxes = () => page.locator(INV).evaluate((root) => {
    const s = root.getBoundingClientRect();
    const row = root.querySelector(".data-table-row")!, head = root.querySelector(".data-table-head")!;
    const r = (el: Element) => el.getBoundingClientRect();
    return { left: s.left + root.clientLeft, pin: r(row.children[0]), headPin: r(head.children[0]), next: r(row.children[1]), scrolled: root.scrollLeft };
  });
  let b = await boxes();
  expect(Math.round(b.pin.width)).toBe(240);
  expect(Math.abs(b.next.left - b.pin.right)).toBeLessThan(0.5);
  await page.locator(INV).evaluate((el) => el.scrollBy({ left: 160 }));
  await settled(page);
  b = await boxes();
  expect(b.scrolled).toBe(160);
  // The pinned cells stay at the scroller's leading edge (body and header); the rest slides under them.
  expect(Math.abs(b.pin.left - b.left)).toBeLessThan(0.5);
  expect(Math.abs(b.headPin.left - b.left)).toBeLessThan(0.5);
  expect(Math.abs(b.next.left - (b.left + 240 - 160))).toBeLessThan(0.5);
});

test("resizing right to left: the handle is on the cell's left edge; dragging left and ← widen", async ({ page }) => {
  await showInvoices(page);
  await page.getByTestId("invoices-rtl").click();
  const sep = handle(page, "고객");
  const geo = await sep.evaluate((el) => ({ sep: el.getBoundingClientRect().left, cell: el.parentElement!.getBoundingClientRect().left }));
  expect(Math.abs(geo.sep - geo.cell)).toBeLessThan(1);
  const [w0] = await columnWidths(page, "고객");
  const b = (await sep.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 - 40, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  const [w1] = await columnWidths(page, "고객");
  expect(Math.abs(w1 - (w0 + 40))).toBeLessThan(1.5);
  await sep.focus();
  await page.keyboard.press("ArrowLeft");
  expect(Math.round((await columnWidths(page, "고객"))[0])).toBe(Math.round(w1) + 8);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  expect(Math.round((await columnWidths(page, "고객"))[0])).toBe(Math.round(w1) - 8);
});

test("resizing in cell navigation: Enter on a sortable header sorts, F2 enters its handle, arrows resize, Escape goes back", async ({ page }) => {
  await showInvoices(page);
  await page.getByTestId("invoices-cells").click();
  const grid = page.locator(`${INV} [role=grid]`);
  await grid.locator("[tabindex='0']").focus(); // the first row's first cell
  await page.keyboard.press("ArrowUp"); // the header: 청구 번호
  await page.keyboard.press("ArrowRight"); // 고객
  const head = page.locator(`${INV} [role=columnheader]`, { hasText: "고객" });
  await expect(head).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("invoices-asked")).toHaveText("서버 요청: 고객 오름차순 · 1/4쪽");
  await expect(head).toBeFocused();
  const sep = handle(page, "고객");
  await page.keyboard.press("F2");
  await expect(sep).toBeFocused();
  const [w0] = await columnWidths(page, "고객");
  await page.keyboard.press("ArrowRight");
  await expect(sep).toBeFocused(); // the arrow resized; focus stayed
  expect(Math.round((await columnWidths(page, "고객"))[0])).toBe(Math.round(w0) + 8);
  await page.keyboard.press("Escape");
  await expect(head).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(`${INV} [role=columnheader]`, { hasText: "금액" })).toBeFocused();
  expect(await grid.locator("[tabindex='0']").count()).toBe(1); // still one Tab stop
});

test("no axe violations: resizable headers, a focused handle, the columns menu open, right to left @chromium", async ({ page }) => {
  const check = async () => {
    const r = await new AxeBuilder({ page }).include("[data-testid=invoices]").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  };
  await showInvoices(page);
  await check();
  await page.locator(`${INV} .data-table-resizer`).first().focus();
  await page.keyboard.press("ArrowRight");
  await check();
  await page.locator(MENU_BUTTON).click();
  await settled(page);
  await check();
  await page.keyboard.press("Escape");
  await page.getByTestId("invoices-rtl").click();
  await page.getByTestId("invoices-cells").click();
  await settled(page);
  await check();
});
