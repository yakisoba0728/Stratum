import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const TABLE = "[data-testid=members-table]";
// The slowed-motion tests wait seconds; give busy machines (Firefox especially) room.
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
/** Stretches the motion tokens 4× (the table and bar read them), so mid-flight samples hold on a busy machine. */
const slowMotion = (page: Page) =>
  page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty("--dur-fast", "480ms");
    s.setProperty("--dur", "720ms");
    s.setProperty("--dur-slow", "1280ms");
  });
const settleSlow = (page: Page) => page.waitForTimeout(2200);
type Row = Awaited<ReturnType<typeof snapshot>>[number];
/** Records every member row on every frame from now until `frames()` is called, so mid-flight checks don't race. */
const record = (page: Page) =>
  page.evaluate((sel) => {
    const w = window as unknown as { __frames: unknown[]; __rec: boolean };
    w.__frames = [];
    w.__rec = true;
    const tick = () => {
      if (!w.__rec) return;
      const body = document.querySelector(`${sel} .data-table-body`)!.getBoundingClientRect().top;
      w.__frames.push([...document.querySelectorAll<HTMLElement>(`${sel} .data-table-row`)].map((el) => {
        const r = el.getBoundingClientRect();
        return { name: el.querySelector(".data-table-cell:nth-child(2)")!.textContent!, top: r.top - body, h: r.height, op: +getComputedStyle(el).opacity, leaving: el.hasAttribute("data-leaving"), anims: [] };
      }));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, TABLE);
const frames = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __frames: unknown[]; __rec: boolean };
    w.__rec = false;
    return w.__frames;
  }) as Promise<Row[][]>;
const names = async (page: Page) => (await snapshot(page)).filter((r) => !r.leaving).map((r) => r.name);

test("sorting glides rows from their old place to the new one, and the arrow turns", async ({ page }) => {
  await slowMotion(page);
  const before = await snapshot(page);
  await record(page);
  await page.getByTestId("members-table").getByRole("button", { name: "이름" }).click();
  const mid = await snapshot(page);
  await settleSlow(page);
  const seen = await frames(page);
  const after = await snapshot(page);
  expect(after.map((r) => r.name)).toEqual([...after.map((r) => r.name)].sort((a, b) => a.localeCompare(b, "ko")));
  // The row that travels furthest is somewhere between its old and new position mid-flight.
  const far = after.map((r) => ({ name: r.name, from: before.find((b) => b.name === r.name)!.top, to: r.top })).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))[0];
  expect(Math.abs(far.to - far.from)).toBeGreaterThan(200);
  const between = (t: number) => t > Math.min(far.from, far.to) + 4 && t < Math.max(far.from, far.to) - 4;
  expect(seen.some((f) => between(f.find((r) => r.name === far.name)!.top))).toBe(true);
  // It never jumps: no frame-to-frame step covers more than half the trip.
  const path = seen.map((f) => f.find((r) => r.name === far.name)!.top);
  expect(Math.max(...path.slice(1).map((t, i) => Math.abs(t - path[i]))), JSON.stringify(path.map(Math.round))).toBeLessThan(Math.abs(far.to - far.from) / 2);
  expect(mid.some((r) => r.anims.includes("flip"))).toBe(true);
  const header = page.getByTestId("members-table").getByRole("columnheader", { name: "이름" });
  await expect(header).toHaveAttribute("aria-sort", "ascending");
  await page.getByTestId("members-table").getByRole("button", { name: "이름" }).click();
  await expect(header).toHaveAttribute("aria-sort", "descending");
  await page.waitForTimeout(1600);
  expect(await header.locator("svg").evaluate((el) => getComputedStyle(el).rotate)).toBe("180deg");
});

test("rapid double sort restarts each row from where it is, one animation per row", async ({ page }) => {
  await slowMotion(page);
  const btn = (await page.getByTestId("members-table").getByRole("button", { name: "이름" }).boundingBox())!;
  await page.mouse.click(btn.x + btn.width / 2, btn.y + btn.height / 2);
  await page.waitForTimeout(150);
  await page.mouse.click(btn.x + btn.width / 2, btn.y + btn.height / 2);
  const mid = await snapshot(page);
  for (const r of mid) expect(r.anims.filter((id) => id === "flip").length).toBeLessThanOrEqual(1);
  expect(mid.every((r) => r.anims.length <= 1)).toBe(true);
  await settleSlow(page);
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
  const all = page.getByRole("checkbox", { name: "모두 선택" });
  expect(await all.evaluate((el: HTMLInputElement) => el.indeterminate)).toBe(true);
  await all.click();
  expect(await rows.evaluateAll((els) => els.every((e) => e.getAttribute("aria-selected") === "true"))).toBe(true);
  expect(await all.evaluate((el: HTMLInputElement) => el.checked && !el.indeterminate)).toBe(true);
  await expect(page.getByTestId("members-selbar")).toContainText("24명 선택됨");
  await all.click();
  expect(await rows.evaluateAll((els) => els.some((e) => e.getAttribute("aria-selected") === "true"))).toBe(false);
});

test("the selection bar slides up from the card's bottom edge and the count rolls", async ({ page }) => {
  await slowMotion(page);
  const bar = page.getByTestId("members-selbar");
  const card = (await page.getByTestId("members").boundingBox())!;
  const closedTop = (await bar.boundingBox())!.y;
  expect(closedTop).toBeGreaterThan(card.y + card.height);
  await expect(bar).toHaveAttribute("inert", "");
  await page.locator(`${TABLE} .data-table-row`).nth(0).getByRole("checkbox").click();
  // Sample several frames: under load the first frame can still sit at the start, so look for any in-between one.
  const tops = await bar.evaluate(async (el) => {
    const out: number[] = [];
    for (let i = 0; i < 24; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      out.push(el.getBoundingClientRect().top);
    }
    return out;
  });
  await page.waitForTimeout(1600);
  const open = (await bar.boundingBox())!;
  expect(Math.abs(open.y + open.height - (card.y + card.height))).toBeLessThan(1.5);
  expect(tops.some((t) => t < closedTop - 1 && t > open.y + 1)).toBe(true);
  await expect(bar).toContainText("1명 선택됨");
  await page.locator(`${TABLE} .data-table-row`).nth(1).getByRole("checkbox").click();
  // Mid-roll the old number is still leaving beside the new one.
  expect(await bar.locator(".selection-bar-roll > span").count()).toBe(2);
  await page.waitForTimeout(1600);
  expect(await bar.locator(".selection-bar-roll > span").count()).toBe(1);
  await expect(bar).toContainText("2명 선택됨");
  await page.getByRole("button", { name: "선택 해제" }).click();
  await page.waitForTimeout(1600);
  const after = (await page.getByTestId("members").boundingBox())!;
  expect((await bar.boundingBox())!.y).toBeGreaterThan(after.y + after.height);
  await expect(bar).toHaveAttribute("inert", "");
});

test("deleting folds the rows away; undo brings them back in order", async ({ page }) => {
  await slowMotion(page);
  const original = await names(page);
  const rows = page.locator(`${TABLE} .data-table-row`);
  await rows.nth(1).getByRole("checkbox").click();
  await rows.nth(2).getByRole("checkbox").click();
  await page.waitForTimeout(1600);
  await record(page);
  await page.getByTestId("members-delete").click();
  await settleSlow(page);
  const out = await frames(page);
  const folding = out.filter((f) => f.some((r) => r.leaving));
  expect(folding[0].filter((r) => r.leaving).map((r) => r.name)).toEqual(original.slice(1, 3));
  // Mid-fold: both leavers part-way down to zero, and the row after them between its old and new place (pulled up, not jumped).
  expect(folding.some((f) => {
    const l = f.filter((r) => r.leaving), next = f.find((r) => r.name === original[3])!;
    return l.length === 2 && l.every((r) => r.h > 0.5 && r.h < 47.5) && next.top > 48 + 1 && next.top < 48 * 3 - 1;
  })).toBe(true);
  expect(await names(page)).toEqual(original.filter((_, i) => i !== 1 && i !== 2));
  const undo = page.getByTestId("members-undo");
  await expect(undo).toHaveAttribute("data-open", "");
  await expect(undo).toContainText("팀원 2명을 삭제했습니다.");
  await expect(page.getByTestId("members-restore")).toBeFocused();
  await record(page);
  await page.getByTestId("members-restore").click();
  await settleSlow(page);
  const back = await frames(page);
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

test("search: leaving rows fold, then the empty state fades in; loading shows a skeleton", async ({ page }) => {
  await page.getByTestId("members-search").fill("없는사람");
  const empty = page.locator(`${TABLE} .data-table-empty`);
  await expect(empty).toHaveAttribute("data-state", "open");
  await expect(empty).toContainText("맞는 팀원이 없습니다");
  await page.waitForTimeout(800);
  expect(await page.locator(`${TABLE} .data-table-row`).count()).toBe(0);
  expect(await empty.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await empty.getByRole("button", { name: "검색 지우기" }).click();
  await page.waitForTimeout(800);
  expect(await names(page)).toHaveLength(24);

  await page.getByTestId("members-refresh").click();
  await expect(page.locator(`${TABLE} [role=grid]`)).toHaveAttribute("aria-busy", "true");
  expect(await page.locator(`${TABLE} .data-table-skel`).count()).toBeGreaterThan(0);
  await expect(page.locator(`${TABLE} [role=grid]`)).not.toHaveAttribute("aria-busy", "true");
  await expect(page.locator(`${TABLE} .data-table-row`)).toHaveCount(24);
});

test("rows that arrive as loading ends come in staggered, with no stale rows folding away", async ({ page }) => {
  await slowMotion(page);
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
  expect(start.headShadow).toBe("none");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 240);
  await expect.poll(async () => (await metrics()).scrollY).toBeGreaterThan(100);
  await page.waitForTimeout(300);
  const down = await metrics();
  expect(Math.abs(down.headTop - down.top)).toBeLessThan(1);
  expect(down.headShadow).not.toBe("none");
  await page.mouse.wheel(200, 0);
  await expect.poll(async () => (await metrics()).scrollX).toBeGreaterThan(50);
  await page.waitForTimeout(300);
  const side = await metrics();
  expect(Math.abs(side.pinnedLeft - start.pinnedLeft)).toBeLessThan(1);
  expect(side.pinnedShadow.split("rgb").length).toBeGreaterThan(start.pinnedShadow.split("rgb").length);
  // The check column stays pinned too.
  const check = await table.evaluate((el) => el.querySelector(".data-table-row .data-table-checkcell")!.getBoundingClientRect().left - el.getBoundingClientRect().left);
  expect(Math.abs(check)).toBeLessThan(1);
});

test("reduced motion: no glide or fold, things only fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await slowMotion(page);
  await page.getByTestId("members-table").getByRole("button", { name: "이름" }).click();
  const mid = await snapshot(page);
  expect(mid.some((r) => r.anims.includes("flip"))).toBe(false);
  expect(mid.every((r, i) => Math.abs(r.top - i * 48) < 1)).toBe(true);

  const rows = page.locator(`${TABLE} .data-table-row`);
  await rows.nth(0).getByRole("checkbox").click();
  const bar = page.getByTestId("members-selbar");
  expect(await bar.evaluate((el) => getComputedStyle(el).translate)).toMatch(/^(none|0px( 0px)?)$/);
  await page.getByTestId("members-delete").click();
  const fading = await snapshot(page);
  expect(fading.some((r) => r.anims.includes("fold") || r.anims.includes("flip"))).toBe(false);
  const leavers = fading.filter((x) => x.leaving);
  expect(leavers).toHaveLength(1);
  expect(leavers[0].h).toBeCloseTo(48, 0);
  expect(leavers[0].anims).toEqual(["fade"]);
  expect(leavers[0].op).toBeLessThan(1);
  await settleSlow(page);
  expect(await page.locator(`${TABLE} .data-table-row[data-leaving]`).count()).toBe(0);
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

test("no axe violations: page, open selection bar, empty state, badge page", async ({ page }) => {
  const check = async () => {
    const r = await new AxeBuilder({ page }).include("main").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  };
  await check();
  await page.locator(`${TABLE} .data-table-row`).nth(0).getByRole("checkbox").click();
  await page.getByTestId("files-toggle").click();
  await page.waitForTimeout(600);
  await check();
  await page.getByTestId("members-search").fill("없는사람");
  await page.waitForTimeout(800);
  await check();
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await page.waitForTimeout(400);
  await check();
  await page.evaluate(() => delete document.documentElement.dataset.theme);
  await page.goto("/#badge");
  await check();
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await page.waitForTimeout(400);
  await check();
});
