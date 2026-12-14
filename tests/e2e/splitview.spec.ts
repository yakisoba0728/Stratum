import { test, expect, type Page, settled, seek, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

const INBOX = "[data-testid=inbox]";
const TEAM = "[data-testid=team]";
test.describe.configure({ timeout: 60_000 });

test.beforeEach(async ({ page }) => {
  await page.goto("/#splitview");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(`${INBOX} [role=option]`).first()).toBeVisible();
});

const row = (page: Page, i: number, root = INBOX) => page.locator(`${root} [role=option]`).nth(i);
const state = (page: Page, root = INBOX) => page.locator(root).getAttribute("data-state");
const pane = (page: Page, root = INBOX) => page.locator(`${root} .splitview-pane`);
const handle = (page: Page) => page.locator(INBOX).getByRole("separator", { name: "상세 칸 너비" });
const width = (page: Page, sel: string) => page.locator(sel).evaluate((el) => el.getBoundingClientRect().width);

type Frame = { t: number; list: number; slot: number; x: number; op: number };
/** Records the list width, the slot width and the slot's left edge on every frame until `frames()` is called. */
const record = (page: Page, root = INBOX) =>
  page.evaluate((root) => {
    const w = window as unknown as { __f: Frame[]; __rec: boolean };
    w.__f = [];
    w.__rec = true;
    const list = document.querySelector(`${root} .splitview-list`)!, slot = document.querySelector(`${root} .splitview-slot`)!;
    const tick = (t: number) => {
      if (!w.__rec) return;
      const s = slot.getBoundingClientRect();
      const head = document.querySelector(`${root} .splitview-header`);
      w.__f.push({ t, list: list.getBoundingClientRect().width, slot: s.width, x: s.left, op: head ? +getComputedStyle(head).opacity : -1 });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, root);
const frames = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __f: Frame[]; __rec: boolean };
    w.__rec = false;
    return w.__f;
  }) as Promise<Frame[]>;
/** The same, at the moment scrub() has frozen; t is the slot's own clock (everything frozen shares it). */
const frame = (page: Page, root = INBOX) =>
  page.evaluate((root): Frame => {
    const list = document.querySelector(`${root} .splitview-list`)!, slot = document.querySelector(`${root} .splitview-slot`)!;
    const s = slot.getBoundingClientRect(), head = document.querySelector(`${root} .splitview-header`);
    return { t: Number(slot.getAnimations()[0]?.currentTime ?? 0), list: list.getBoundingClientRect().width, slot: s.width, x: s.left, op: head ? +getComputedStyle(head).opacity : -1 };
  }, root);
const maxStep = (v: number[]) => Math.max(0, ...v.slice(1).map((x, i) => Math.abs(x - v[i])));
/** Time from the first change to the frame that reaches the final value. */
const travelTime = (f: Frame[]) => {
  const start = f.findIndex((x) => Math.abs(x.list - f[0].list) > 0.5);
  const end = f.findIndex((x) => Math.abs(x.list - f.at(-1)!.list) < 0.5);
  return f[end].t - f[Math.max(0, start - 1)].t;
};

test("opens from the right edge while the list narrows on every frame; closing is faster; focus goes in and back", async ({ page }) => {
  const full = await width(page, `${INBOX} .splitview-list`);
  await stretch(page);
  await row(page, 2).click();
  // 40 steps: --ease-emph covers ~45% of the trip in its first 5%, and the half-trip bound below must see that.
  const open = await scrub(page, INBOX, 40, () => frame(page));
  await release(page);
  await expect(pane(page)).toBeFocused();
  const paneW = await width(page, `${INBOX} .splitview-slot`);
  expect(paneW).toBeGreaterThan(380);
  const lists = open.map((f) => f.list);
  expect(lists[0]).toBeCloseTo(full, 0);
  expect(lists.at(-1)!).toBeCloseTo(full - paneW, 0);
  // Continuous: many in-between widths, never wider again, no step of a third of the trip.
  expect(lists.filter((w) => w < full - 8 && w > full - paneW + 8).length).toBeGreaterThan(5);
  expect(lists.every((w, i) => i === 0 || w <= lists[i - 1] + 0.5)).toBe(true);
  expect(maxStep(lists), JSON.stringify(lists.map(Math.round))).toBeLessThan(paneW / 2);
  // The pane slides with the edge at its full width (its content never squeezes).
  expect(await width(page, `${INBOX} .splitview-pane`)).toBeCloseTo(paneW, 0);
  await expect(pane(page)).toHaveAccessibleName("팀원 초대 링크가 만료됐어요");

  await stretch(page);
  await page.keyboard.press("Escape");
  // Mid-exit the pane keeps its content and width (the app has already cleared its item). Checked first: the content
  // unmounts on a real-time timer.
  expect(await seek(page, 0.25, INBOX)).toBeGreaterThan(0);
  expect(await state(page)).toBe("closed");
  await expect(page.locator(`${INBOX} .splitview-title`)).toHaveText("팀원 초대 링크가 만료됐어요");
  expect(await width(page, `${INBOX} .splitview-pane`)).toBeCloseTo(paneW, 0);
  const close = await scrub(page, INBOX, 20, () => frame(page));
  await release(page);
  const back = close.map((f) => f.list);
  expect(back.at(-1)!).toBeCloseTo(full, 0);
  expect(back.every((w, i) => i === 0 || w >= back[i - 1] - 0.5)).toBe(true);
  expect(back.filter((w) => w < full - 8 && w > full - paneW + 8).length).toBeGreaterThan(3);
  expect(maxStep(back), JSON.stringify(back.map(Math.round))).toBeLessThan(paneW / 2);
  expect(travelTime(close)).toBeLessThan(travelTime(open) * 0.8);
  expect(await state(page)).toBe("closed");
  await expect(row(page, 2)).toBeFocused();
});

test("rapid open / close / open turns around from the current width, with no jump @cross", async ({ page }) => {
  const full = await width(page, `${INBOX} .splitview-list`);
  const SLOT = `${INBOX} .splitview-slot`;
  // The mouse, not locator.click: that waits for the row to stop moving, i.e. for the animation to end.
  const r = (await row(page, 4).boundingBox())!;
  const click = () => page.mouse.click(r.x + 40, r.y + r.height / 2);
  const list = () => width(page, `${INBOX} .splitview-list`);
  const headOp = () => page.locator(`${INBOX} .splitview-header`).evaluate((el) => +getComputedStyle(el).opacity);
  const seen: number[] = [];
  // The motion frozen part-way, the next input lands: the new motion starts from that very width (no jump) and heads
  // the other way (`way`: +1 wider, -1 narrower). A reversal runs only as long as the distance already covered, and an
  // ease-in close covers 3% by 0.4, so closes freeze at 0.85 (half the way): the next reopen stays long enough to seek.
  const at = (way: number) => (way > 0 ? 0.85 : 0.4);
  const turn = async (input: () => Promise<unknown>, way: number) => {
    const was = await list();
    await input();
    await seek(page, 0, SLOT);
    const from = await list();
    await seek(page, at(way), SLOT);
    const to = await list();
    seen.push(was, from, to);
    expect(from, "picks up where it was").toBeCloseTo(was, 0);
    expect((to - from) * way, `turned: ${[was, from, to].map(Math.round)}`).toBeGreaterThan(1);
  };

  // A fresh open, closed part-way.
  await stretch(page);
  await click();
  await seek(page, 0.4, SLOT);
  expect(await list()).toBeLessThan(full - 100);
  await turn(() => page.keyboard.press("Escape"), 1);
  await release(page);
  await settled(page);

  // From open: closed, reopened, closed and reopened, each part-way. A reopen mid-exit keeps the content on screen, so
  // the header never fades back in (a fade would show here frozen part-way).
  await click();
  await settled(page);
  await stretch(page);
  await page.keyboard.press("Escape");
  await seek(page, at(1), SLOT);
  for (const [input, way] of [[click, -1], [() => page.keyboard.press("Escape"), 1], [click, -1]] as const) {
    await turn(input, way);
    expect(await headOp()).toBeCloseTo(1, 2);
  }
  await release(page);
  await settled(page);
  expect(await state(page)).toBe("open");
  expect(full - (await list())).toBeGreaterThan(380);
  expect(Math.max(...seen)).toBeLessThanOrEqual(full + 0.5);
});

test("dragging the edge resizes within min / max; double-click eases back to the default", async ({ page }) => {
  await row(page, 0).click();
  await page.waitForTimeout(500);
  const box = (await page.locator(INBOX).boundingBox())!;
  const h = (await handle(page).boundingBox())!;
  const start = Number(await handle(page).getAttribute("aria-valuenow"));
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 - 60, h.y + h.height / 2, { steps: 4 });
  // The edge follows the pointer (no jump to it): 60px left is 60px wider.
  expect(Number(await handle(page).getAttribute("aria-valuenow"))).toBeCloseTo(start + 60, -1);
  await page.mouse.move(box.x + 20, h.y + h.height / 2, { steps: 6 });
  const max = Math.round(box.width - 320);
  await expect(handle(page)).toHaveAttribute("aria-valuenow", String(max));
  await expect(handle(page)).toHaveAttribute("aria-valuemax", String(max));
  expect(await width(page, `${INBOX} .splitview-list`)).toBeCloseTo(320, 0);
  await page.mouse.move(box.x + box.width - 10, h.y + h.height / 2, { steps: 6 });
  await expect(handle(page)).toHaveAttribute("aria-valuenow", "380");
  await page.mouse.up();
  expect(await width(page, `${INBOX} .splitview-slot`)).toBeCloseTo(380, 0);

  await stretch(page);
  const h2 = (await handle(page).boundingBox())!;
  await page.mouse.dblclick(h2.x + h2.width / 2, h2.y + h2.height / 2);
  // 40 steps, as on opening: the same --ease-emph and half-trip bound.
  const f = (await scrub(page, INBOX, 40, () => frame(page))).map((x) => x.slot);
  await release(page);
  await expect(handle(page)).toHaveAttribute("aria-valuenow", String(start));
  expect(f.at(-1)!).toBeCloseTo(start, 0);
  expect(f.filter((w) => w > 388 && w < start - 8).length, JSON.stringify(f.map(Math.round))).toBeGreaterThan(3);
  expect(maxStep(f), JSON.stringify(f.map(Math.round))).toBeLessThan((start - 380) / 2);
});

test("the edge is grabbed over 24px around the same 1px line; a pane opened from the keyboard shows its focus inside", async ({ page }) => {
  await row(page, 0).focus();
  await page.keyboard.press("Enter");
  await expect(pane(page)).toBeFocused();
  const ring = await pane(page).evaluate((el) => {
    const cs = getComputedStyle(el);
    return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), offset: parseFloat(cs.outlineOffset) };
  });
  expect(ring.style).toBe("solid");
  expect(ring.width).toBeGreaterThanOrEqual(2);
  expect(ring.offset).toBeLessThan(0); // inside: the clip would cut an outer ring
  await settled(page);
  const h = (await handle(page).boundingBox())!;
  const slot = await page.locator(`${INBOX} .splitview-slot`).evaluate((el) => el.getBoundingClientRect().left);
  expect(h.width).toBeGreaterThanOrEqual(24);
  expect(slot - h.x).toBeLessThanOrEqual(5); // no further over the list (its scrollbar)
  expect(await handle(page).evaluate((el) => parseFloat(getComputedStyle(el, "::after").width))).toBe(1);
  // Grabbed 16px into the pane, the edge still follows the pointer.
  const start = Number(await handle(page).getAttribute("aria-valuenow"));
  await page.mouse.move(slot + 16, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(slot + 16 - 40, h.y + h.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(Math.abs(Number(await handle(page).getAttribute("aria-valuenow")) - (start + 40))).toBeLessThanOrEqual(1);
});

test("closed, nothing sticks out past the inline end: the handle is no wider than its slot (and its 5px over the list) @cross", async ({ page }) => {
  // Hidden boxes count in the scroll width: the handle's 19px past a closed (0 wide) slot scrolled the page sideways.
  const overflow = () => page.locator(INBOX).evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(await overflow()).toBe(0);
  await row(page, 0).click();
  await expect(page.locator(INBOX)).toHaveAttribute("data-state", "open");
  await settled(page);
  expect((await handle(page).boundingBox())!.width).toBeGreaterThanOrEqual(24);
  await page.keyboard.press("Escape");
  await expect(page.locator(INBOX)).toHaveAttribute("data-state", "closed");
  await settled(page);
  expect(await overflow()).toBe(0);
  // Right to left, the same at the other end.
  await page.locator(INBOX).evaluate((el) => el.setAttribute("dir", "rtl"));
  expect(await overflow()).toBe(0);
});

test("keyboard: the separator is in the tab order; ←/→ step, Shift ×4, Home / End", async ({ page }) => {
  await row(page, 0).click();
  await expect(pane(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(handle(page)).toBeFocused();
  const start = Number(await handle(page).getAttribute("aria-valuenow"));
  await page.keyboard.press("ArrowLeft");
  await expect(handle(page)).toHaveAttribute("aria-valuenow", String(start + 24));
  await page.keyboard.press("Shift+ArrowRight");
  await expect(handle(page)).toHaveAttribute("aria-valuenow", String(start + 24 - 96));
  await expect(handle(page)).toHaveAttribute("aria-valuetext", `${start + 24 - 96}px`);
  // APG: Home → the minimum, End → the maximum.
  await page.keyboard.press("Home");
  await expect(handle(page)).toHaveAttribute("aria-valuenow", "380");
  await page.keyboard.press("End");
  await expect(handle(page)).toHaveAttribute("aria-valuenow", (await handle(page).getAttribute("aria-valuemax"))!);
  await settled(page);
  expect(await width(page, `${INBOX} .splitview-list`)).toBeCloseTo(320, 0);
});

test("J / K and the arrows move, sliding the content in the travel direction; focus returns to the item open at close", async ({ page }) => {
  const titles = `${INBOX} .splitview-titles`;
  const ty = () => page.locator(titles).evaluate((el) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
  await row(page, 1).click();
  await stretch(page);
  await page.keyboard.press("j");
  expect(await seek(page, 0.1, titles)).toBeGreaterThan(0);
  const down = await ty();
  await release(page);
  expect(down).toBeGreaterThan(0);
  await expect(pane(page)).toHaveAccessibleName("팀원 초대 링크가 만료됐어요");
  await expect(row(page, 2)).toHaveAttribute("aria-current", "true");
  await stretch(page);
  await page.locator(INBOX).getByRole("button", { name: "이전 항목" }).click();
  expect(await seek(page, 0.1, titles)).toBeGreaterThan(0);
  const up = await ty();
  await release(page);
  expect(up).toBeLessThan(0);
  await expect(pane(page)).toHaveAccessibleName("비밀번호 재설정 메일이 오지 않아요");
  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await expect(pane(page)).toHaveAccessibleName("영수증 회사명 변경 요청");
  await page.keyboard.press("Escape");
  await expect(row(page, 3)).toBeFocused();
  // After a click on a non-focusable part of the list (focus on <body>) Escape still reaches this instance.
  await row(page, 0).click();
  await page.locator(INBOX).getByRole("heading", { name: "문의" }).click();
  await page.keyboard.press("Escape");
  expect(await state(page)).toBe("closed");
  // Escape belongs to the instance in use: opening the team pane leaves the inbox alone.
  await row(page, 0).click();
  await row(page, 0, TEAM).click();
  await page.keyboard.press("Escape");
  expect(await state(page, TEAM)).toBe("closed");
  expect(await state(page)).toBe("open");
  await expect(row(page, 0, TEAM)).toBeFocused();
});

test("unsaved changes: closing or moving asks in the footer, a repeat shakes, discard goes ahead", async ({ page }) => {
  await row(page, 0).click();
  const title = page.locator(INBOX).getByLabel("제목");
  await title.click();
  await page.keyboard.type(" (중복)");
  await expect(page.locator(`${INBOX} .splitview-status`)).toHaveText("저장하지 않은 변경 1건");
  await expect(page.locator(`${INBOX} .field[data-changed]`)).toHaveCount(1);
  const close = page.locator(INBOX).getByRole("button", { name: "닫기", exact: true });
  await close.click();
  const alert = page.locator(INBOX).getByRole("alert");
  await expect(alert).toHaveText(/버리고 닫을까요/);
  await expect(page.locator(INBOX).getByRole("button", { name: "계속 편집" })).toBeFocused();
  expect(await state(page)).toBe("open");
  await settled(page);
  await close.click();
  await expect(page.locator(`${INBOX} .splitview-footer`)).toHaveClass(/splitview-shake/);
  // A move asks too (the question follows the latest attempt).
  await page.keyboard.press("j");
  await expect(alert).toHaveText(/다른 항목으로/);
  await page.locator(INBOX).getByRole("button", { name: "버리고 이동" }).click();
  await expect(pane(page)).toHaveAccessibleName("비밀번호 재설정 메일이 오지 않아요");
  await expect(row(page, 0)).toContainText("결제가 두 번 청구됐어요");

  // Escape asks, Escape again keeps editing (focus back in the field), then discard closes.
  await page.locator(INBOX).getByLabel("내용").fill("수정");
  await page.keyboard.press("Escape");
  await expect(alert).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(`${INBOX} .splitview-ask`)).toBeHidden();
  await expect(page.locator(INBOX).getByLabel("내용")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.locator(INBOX).getByRole("button", { name: "버리고 닫기" }).click();
  expect(await state(page)).toBe("closed");
  await expect(row(page, 1)).toBeFocused();
});

test("save: busy, then a tick; the list row takes the new value", async ({ page }) => {
  await row(page, 5).click();
  await page.locator(INBOX).getByLabel("제목").fill("요금제 변경 일할 계산");
  const save = page.locator(INBOX).getByRole("button", { name: "저장" });
  await save.click();
  await expect(save).toHaveAttribute("aria-busy", "true");
  await expect(page.locator(`${INBOX} .splitview-status`)).toHaveText("저장하는 중…");
  // Closing is refused while it saves.
  await page.keyboard.press("Escape");
  expect(await state(page)).toBe("open");
  await expect(page.locator(`${INBOX} .splitview-status`)).toHaveText("저장했습니다");
  await expect(save.locator("svg")).toBeVisible();
  await expect(row(page, 5)).toContainText("요금제 변경 일할 계산");
  await expect(pane(page)).toHaveAccessibleName("요금제 변경 일할 계산");
});

test.describe("phone (390×800)", () => {
  test.use({ viewport: { width: 390, height: 800 } });
  const sheet = (page: Page) => page.locator(`${INBOX} .splitview-slot`);
  const swipe = async (page: Page, dx: number, pause = 0) => {
    const t = (await page.locator(`${INBOX} .splitview-title`).boundingBox())!;
    await page.mouse.move(t.x + 10, t.y + t.height / 2);
    await page.mouse.down();
    await page.mouse.move(t.x + 10 + dx, t.y + t.height / 2, { steps: 8 });
    if (pause) await page.waitForTimeout(pause);
    await page.mouse.up();
  };

  test("the pane is a full-screen sheet with a back button; swipe right closes, a short one settles back @cross", async ({ page }) => {
    await row(page, 0).click();
    await settled(page);
    expect(await sheet(page).boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 800 });
    const dlg = page.getByRole("dialog", { name: "결제가 두 번 청구됐어요" });
    await expect(dlg).toBeVisible();
    await expect(dlg).toHaveAttribute("aria-modal", "true");
    await expect(page.locator(INBOX).getByRole("button", { name: "목록으로" })).toBeVisible();
    await expect(page.locator(INBOX).getByRole("button", { name: "닫기", exact: true })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    // Mid-swipe the sheet follows the finger.
    const t = (await page.locator(`${INBOX} .splitview-title`).boundingBox())!;
    await page.mouse.move(t.x + 10, t.y + 10);
    await page.mouse.down();
    await page.mouse.move(t.x + 130, t.y + 10, { steps: 8 });
    expect((await sheet(page).boundingBox())!.x).toBeCloseTo(110, -1);
    await page.waitForTimeout(300);
    await page.mouse.move(t.x + 70, t.y + 10, { steps: 4 });
    await page.waitForTimeout(300);
    await page.mouse.up();
    await settled(page);
    expect(await state(page)).toBe("open");
    expect((await sheet(page).boundingBox())!.x).toBe(0);

    await swipe(page, 240);
    await settled(page);
    expect(await state(page)).toBe("closed");
    await expect(row(page, 0)).toBeFocused();

    await row(page, 1).click();
    await settled(page);
    await page.locator(INBOX).getByRole("button", { name: "목록으로" }).click();
    await settled(page);
    expect(await state(page)).toBe("closed");
  });

  test("with unsaved changes a swipe settles back and asks @cross", async ({ page }) => {
    await row(page, 0).click();
    await settled(page);
    await page.locator(INBOX).getByLabel("제목").fill("바뀐 제목");
    await swipe(page, 260);
    await settled(page);
    expect(await state(page)).toBe("open");
    expect((await sheet(page).boundingBox())!.x).toBe(0);
    await expect(page.locator(INBOX).getByRole("alert")).toHaveText(/버리고 닫을까요/);
  });

  test("reduced motion: the swipe still closes; the sheet doesn't follow the finger @cross", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await row(page, 0).click();
    await settled(page);
    const t = (await page.locator(`${INBOX} .splitview-title`).boundingBox())!;
    await page.mouse.move(t.x + 10, t.y + 10);
    await page.mouse.down();
    await page.mouse.move(t.x + 250, t.y + 10, { steps: 8 });
    expect((await sheet(page).boundingBox())!.x).toBe(0);
    await page.mouse.up();
    await expect.poll(() => state(page)).toBe("closed");
    await expect(row(page, 0)).toBeFocused();
  });
});

test("reduced motion: the list changes width at once, with no frames in between", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const full = await width(page, `${INBOX} .splitview-list`);
  await record(page);
  await row(page, 0).click();
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  const lists = (await frames(page)).map((f) => f.list);
  const end = Math.min(...lists);
  expect(end).toBeLessThan(full - 300);
  expect(lists.filter((w) => w > end + 2 && w < full - 2)).toEqual([]);
  expect(lists.at(-1)!).toBeCloseTo(full, 0);
});

test("no axe violations: closed, open, asking, phone sheet @chromium", async ({ page }) => {
  const check = async () => expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
  await check();
  await row(page, 0).click();
  await settled(page);
  await check();
  // getByRole, not getByLabel: in Firefox (159), after Playwright's getByLabel has run, reading an element's
  // `ariaLabelledByElements` (axe does, for the pane's name) crashes the content process (SIGSEGV), even on a static
  // `<section aria-labelledby=t><h2 id=t>…</h2><label for=f>…</label><input id=f></section>`. A Playwright/Gecko bug.
  await page.locator(INBOX).getByRole("textbox", { name: "제목" }).fill("변경");
  await page.keyboard.press("Escape");
  await settled(page);
  await check();
  await page.locator(INBOX).getByRole("button", { name: "버리고 닫기" }).click();
  await page.setViewportSize({ width: 390, height: 800 });
  await row(page, 2, TEAM).click();
  await settled(page);
  await check();
});

test("Escape with a Select's listbox open in the pane closes only the listbox; the next one closes the pane @cross", async ({ page }) => {
  await row(page, 0, TEAM).click();
  await expect(pane(page, TEAM)).toBeFocused();
  const trigger = page.locator(TEAM).getByRole("combobox", { name: "팀" });
  const list = page.locator(`[id="${await trigger.getAttribute("aria-controls")}"]`);
  const listOpen = () => list.evaluate((el) => el.matches(":popover-open"));
  await trigger.click();
  await expect.poll(listOpen).toBe(true);
  // Focus stays on the trigger (aria-activedescendant), so the key's target is outside the listbox.
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(listOpen).toBe(false);
  expect(await state(page, TEAM)).toBe("open");
  await expect(trigger).toBeFocused();
  // J / K while it is open are the listbox's typeahead, not a move.
  await page.keyboard.press("ArrowDown");
  await expect.poll(listOpen).toBe(true);
  await page.keyboard.press("j");
  expect(await state(page, TEAM)).toBe("open");
  await expect(page.locator(TEAM).locator(".splitview-title")).toHaveText("김하늘");
  await page.keyboard.press("Escape");
  await expect.poll(listOpen).toBe(false);
  await page.keyboard.press("Escape");
  await expect.poll(() => state(page, TEAM)).toBe("closed");
  await expect(row(page, 0, TEAM)).toBeFocused();
});

test('sheet="never": inside a small frame on a narrow screen the pane opens beside the list, not as a full-screen sheet', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 800 });
  const FRAMED = "[data-testid=framed]";
  await page.locator(FRAMED).getByRole("button", { name: "시안_v3.fig" }).click();
  await expect(page.locator(FRAMED)).toHaveAttribute("data-state", "open");
  await settled(page);
  const box = (await page.getByTestId("framed-box").boundingBox())!;
  const slot = await page.locator(`${FRAMED} .splitview-slot`).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { pos: getComputedStyle(el).position, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
  });
  expect(slot.pos).not.toBe("fixed");
  expect(slot.right).toBeCloseTo(box.x + box.width, 0);
  expect(slot.left).toBeGreaterThan(box.x + 100);
  expect(slot.bottom).toBeLessThanOrEqual(box.y + box.height + 1);
  await expect(page.locator(`${FRAMED} .splitview-pane`)).not.toHaveAttribute("aria-modal");
  await expect(page.locator(`${FRAMED} .splitview-list`)).not.toHaveAttribute("inert");
  await expect(page.locator(`${FRAMED} .splitview-scrim`)).toBeHidden();
  await expect(page.locator(`${FRAMED} .splitview-handle`)).toBeVisible();
  // The page's own SplitView still turns into a sheet at this width.
  await row(page, 0).click();
  await expect.poll(() => page.locator(`${INBOX} .splitview-slot`).evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
});

test('sheet="never" in a narrow frame: the list keeps 40% (not 320px), the pane gets up to 60% and its minimum gives way', async ({ page }) => {
  const FRAMED = "[data-testid=framed]";
  const sep = page.locator(FRAMED).getByRole("separator");
  const frame = page.getByTestId("framed-box");
  await page.locator(FRAMED).getByRole("button", { name: "시안_v3.fig" }).click();
  await expect(page.locator(FRAMED)).toHaveAttribute("data-state", "open");
  // 620px: the list keeps 40% (248), so the pane may take 372; End goes there.
  await sep.focus();
  await page.keyboard.press("End");
  await expect(sep).toHaveAttribute("aria-valuenow", "372");
  await settled(page);
  expect(await width(page, `${FRAMED} .splitview-list`)).toBeCloseTo(248, 0);
  // 300px: 120 / 180. The pane's 200 minimum gives way, so the list isn't squeezed to 100.
  await frame.evaluate((el) => (el.style.maxWidth = "300px"));
  await expect(sep).toHaveAttribute("aria-valuemax", "180");
  await expect(sep).toHaveAttribute("aria-valuemin", "180");
  await settled(page);
  expect(await width(page, `${FRAMED} .splitview-slot`)).toBeCloseTo(180, 0);
  expect(await width(page, `${FRAMED} .splitview-list`)).toBeCloseTo(120, 0);
  // Wide again: the minimum is back and the stored width (372) returns.
  await frame.evaluate((el) => (el.style.maxWidth = "620px"));
  await expect(sep).toHaveAttribute("aria-valuemin", "200");
  await expect(sep).toHaveAttribute("aria-valuenow", "372");
});
