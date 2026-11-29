import { test, expect, type Page, settled, seek, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Motion shape without the clock: stretch() the tokens (CSS and WAAPI both read them), act, then scrub() walks the frozen
// animations through their run and reads each moment.
test.describe.configure({ timeout: 60_000 });

const ready = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(100);
};
test.beforeEach(async ({ page }) => {
  await page.goto("/#shell");
  await ready(page);
});

// WebKit follows the macOS default: Tab skips links, Option+Tab reaches them.
let TAB = "Tab";
test.beforeEach(({ browserName }) => void (TAB = browserName === "webkit" ? "Alt+Tab" : "Tab"));

const SHELL = '[data-testid="shell"]', IND = ".nav-list > .nav-ind";
const nav = (page: Page) => page.getByRole("navigation", { name: "주 메뉴" });
const link = (page: Page, name: string | RegExp) => nav(page).getByRole("link", { name });
// The outgoing copy of a changing header is aria-hidden, so the role query sees only the live title.
const title = (page: Page) => page.getByRole("heading", { level: 1 });

type Edge = { t: number; b: number; o: number };
// The painted highlight now: t from its translate, b = t + height.
const highlight = (page: Page) => page.locator(IND).evaluate((ind): Edge => {
  const cs = getComputedStyle(ind), t = parseFloat(cs.translate.split(" ")[1] ?? "0") || 0;
  return { t: Math.round(t * 100) / 100, b: Math.round((t + parseFloat(cs.height)) * 100) / 100, o: Number(cs.opacity) };
});
// An item's box in the list's scroll coordinates (the highlight's space).
const itemBox = (page: Page, name: string | RegExp) => link(page, name).evaluate((el) => {
  const list = el.closest(".nav-list")!, top = el.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
  return { t: Math.round(top * 100) / 100, b: Math.round((top + el.getBoundingClientRect().height) * 100) / 100 };
});
const landsOn = (page: Page, name: string | RegExp) =>
  expect.poll(async () => {
    const [s, box] = [await highlight(page), await itemBox(page, name)];
    return Math.abs(s.t - box.t) < 0.6 && Math.abs(s.b - box.b) < 0.6 && s.o === 1;
  }, { timeout: 10_000 }).toBe(true);

test.describe("desktop", () => {
  test("the current-item highlight slides down and decelerates into place, never overshooting, bottom edge first", async ({ page }) => {
    await landsOn(page, /웹사이트 개편/);
    // Real speed: ease-out over 320ms.
    expect(await page.locator(".nav-ind").evaluate((el) => getComputedStyle(el).transitionDuration)).toContain("0.32s");
    const start = await itemBox(page, /웹사이트 개편/), target = await itemBox(page, /알림/);
    await stretch(page);
    await link(page, /알림/).click();
    // 16 steps: one lands inside the trailing edge's lag (40ms of 360ms).
    const s = await scrub(page, IND, 16, () => highlight(page));
    await release(page);
    for (const [i, x] of s.entries()) {
      expect(x.t).toBeLessThanOrEqual(target.t + 0.5);
      expect(x.b).toBeLessThanOrEqual(target.b + 0.5);
      if (i) { expect(x.t).toBeGreaterThanOrEqual(s[i - 1].t - 0.5); expect(x.b).toBeGreaterThanOrEqual(s[i - 1].b - 0.5); }
    }
    expect(s.some((x) => x.t > start.t + 10 && x.t < target.t - 10), JSON.stringify(s)).toBe(true); // seen mid-flight
    expect(s.some((x) => x.b > start.b + 2 && x.t === start.t), JSON.stringify(s)).toBe(true); // the leading (bottom) edge set off first
    await landsOn(page, /알림/);
    await expect(link(page, /알림/)).toHaveAttribute("aria-current", "page");
    await expect(title(page)).toHaveText("알림");

    // And back up: never above the target either.
    const up = await itemBox(page, "홈");
    await stretch(page);
    await link(page, "홈").click();
    const back = await scrub(page, IND, 16, () => highlight(page));
    await release(page);
    expect(back.some((x) => x.t < target.t - 10 && x.t > up.t + 10), JSON.stringify(back)).toBe(true);
    for (const x of back) { expect(x.t).toBeGreaterThanOrEqual(up.t - 0.5); expect(x.b).toBeGreaterThanOrEqual(up.b - 0.5); }
    await landsOn(page, "홈");
  });

  test("rapid clicks settle on the last item, with one current item and one highlight", async ({ page }) => {
    await stretch(page); // every switch is still in flight when the next click lands
    for (const name of [/알림/, "홈", /팀원/, "설정", /모바일 앱/]) await link(page, name).click({ delay: 0 });
    expect(await seek(page, 1, SHELL)).toBeGreaterThan(0);
    await release(page);
    await expect(nav(page).locator('.nav-list [aria-current="page"]')).toHaveCount(1);
    await expect(link(page, /모바일 앱/)).toHaveAttribute("aria-current", "page");
    await expect(title(page)).toHaveText("모바일 앱");
    await landsOn(page, /모바일 앱/);
    await expect(page.locator(".page-header-ghost")).toHaveCount(0, { timeout: 10_000 });
  });

  test("a folding group eases its height and the highlight tracks the item that moves", async ({ page }) => {
    await link(page, "일정").click();
    await landsOn(page, "일정");
    const group = nav(page).getByRole("button", { name: "프로젝트" });
    const h0 = await page.locator(".nav-sub").evaluate((el) => el.getBoundingClientRect().height);
    await stretch(page);
    await group.click();
    const s = await scrub(page, ".nav-list", 16, () => page.locator(".nav-list").evaluate((list) => {
      const ind = list.querySelector<HTMLElement>(":scope > .nav-ind")!, item = list.querySelector<HTMLElement>('[aria-current="page"]')!;
      const box = list.querySelector<HTMLElement>(".nav-sub")!, chev = list.querySelector<SVGElement>("[data-parent] .nav-chev")!;
      return { ind: parseFloat(getComputedStyle(ind).translate.split(" ")[1] ?? "0"), item: item.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop, h: box.getBoundingClientRect().height, rot: getComputedStyle(chev).rotate };
    }));
    await release(page);
    await expect(group).toHaveAttribute("aria-expanded", "false");
    expect(s.some((x) => x.h > 5 && x.h < h0 - 5), JSON.stringify(s)).toBe(true); // the height eased
    // Glued to its item the whole way (the CSS edge and the WAAPI height share one clock here).
    for (const x of s) expect(Math.abs(x.ind - x.item), JSON.stringify(s)).toBeLessThan(5);
    expect(s.some((x) => x.rot !== "none" && x.rot !== "-90deg"), JSON.stringify(s)).toBe(true); // the chevron turned, not snapped
    await landsOn(page, "일정");
    await expect(link(page, /웹사이트 개편/)).toBeHidden();

    // Folding the group that holds the current item: the highlight moves onto the group header.
    await group.click();
    await link(page, /브랜드/).click();
    await landsOn(page, /브랜드/);
    await group.click();
    await expect.poll(async () => {
      const [x, b] = [await highlight(page), await group.evaluate((el) => el.getBoundingClientRect().top - el.closest(".nav-list")!.getBoundingClientRect().top)];
      return Math.abs(x.t - b) < 0.6;
    }, { timeout: 10_000 }).toBe(true);
  });

  test("folding one group leaves another whose items changed meanwhile alone", async ({ page }) => {
    const sub = page.locator(".nav-sub");
    // A late-arriving entry (as if loaded after mount).
    await sub.evaluate((el) => { const extra = document.createElement("div"); extra.style.height = "40px"; el.append(extra); });
    const h = await sub.evaluate((el) => el.getBoundingClientRect().height);
    await stretch(page);
    await nav(page).getByRole("button", { name: "팀" }).click();
    // Through the whole fold of 팀, the other group's height never moves.
    const hs = await scrub(page, ".nav-list", 12, () => sub.evaluate((el) => el.getBoundingClientRect().height));
    await release(page);
    for (const x of hs) expect(x).toBeCloseTo(h, 1);
  });

  test("the hover shade glides between items", async ({ page }) => {
    const a = (await link(page, "홈").boundingBox())!, c = (await link(page, "일정").boundingBox())!;
    // The first hover at real speed: the shade only glides once it has faded in (it jumps while still near 0).
    await page.mouse.move(a.x + 40, a.y + a.height / 2);
    await settled(page);
    const hy = () => page.locator(".nav-hov").evaluate((el) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
    const y0 = await hy();
    await stretch(page);
    await page.mouse.move(c.x + 40, c.y + c.height / 2, { steps: 3 });
    const ys = await scrub(page, ".nav-list > .nav-hov", 12, hy);
    await release(page);
    const y1 = await itemBox(page, "일정");
    expect(ys.some((y) => y > y0 + 10 && y < y1.t - 10), JSON.stringify(ys)).toBe(true);
    for (const y of ys) expect(y).toBeLessThanOrEqual(y1.t + 0.5);
  });

  test("rail: icons keep their centres while the column narrows, labels fade, rail items get tooltips", async ({ page }) => {
    const icon = link(page, "홈").locator("svg");
    const x0 = await icon.evaluate((el) => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2);
    const w0 = await page.locator(".shell-sidebar").evaluate((el) => el.getBoundingClientRect().width);
    await stretch(page);
    await nav(page).getByRole("button", { name: "사이드바 접기" }).click();
    const s = await scrub(page, SHELL, 16, () => page.evaluate(() => {
      const svg = [...document.querySelectorAll(".nav-list .nav-item")].find((el) => el.textContent === "홈")!.querySelector("svg")!;
      const side = document.querySelector(".shell-sidebar")!, label = svg.parentElement!.querySelector(".nav-label")!, r = svg.getBoundingClientRect();
      return { x: r.left + r.width / 2, w: side.getBoundingClientRect().width, o: Number(getComputedStyle(label).opacity) };
    }));
    await release(page);
    for (const x of s) expect(Math.abs(x.x - x0), JSON.stringify(s)).toBeLessThan(0.5);
    expect(s.some((x) => x.w < w0 - 20 && x.w > 70), JSON.stringify(s)).toBe(true); // seen mid-collapse
    expect(s.some((x) => x.o > 0.05 && x.o < 0.95), JSON.stringify(s)).toBe(true); // the label faded
    await expect.poll(() => page.locator(".shell-sidebar").evaluate((el) => el.getBoundingClientRect().width), { timeout: 10_000 }).toBe(64);
    // The nested list folds away; the highlight sits on its header.
    await expect(link(page, /웹사이트 개편/)).toBeHidden();
    await expect(page.getByTestId("shell")).toHaveAttribute("data-rail", "");

    const b = (await link(page, "일정").boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    const tip = page.locator("#st-tooltip");
    await expect(tip).toHaveText("일정", { timeout: 3000 });
    const t = (await tip.boundingBox())!;
    expect(t.x).toBeGreaterThan(b.x + b.width); // to the right of the rail
    // The group header gets one too.
    const g = (await nav(page).getByRole("button", { name: "프로젝트" }).boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await expect(tip).toHaveText("프로젝트", { timeout: 3000 });
    // The rail header goes to the entry you were in.
    await nav(page).getByRole("button", { name: "프로젝트" }).click();
    await expect(title(page)).toHaveText("웹사이트 개편");
  });

  test("no tooltips outside the rail; ⌘\\ toggles the rail and focus stays on the focused item", async ({ page }) => {
    const b = (await link(page, "일정").boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await settled(page);
    expect(await page.evaluate(() => !!document.getElementById("st-tooltip")?.matches(":popover-open"))).toBe(false);
    await link(page, "일정").focus();
    await page.keyboard.press("ControlOrMeta+\\");
    await expect(page.getByTestId("shell")).toHaveAttribute("data-rail", "");
    await expect(link(page, "일정")).toBeFocused();
    await page.keyboard.press("ControlOrMeta+\\");
    await expect(page.getByTestId("shell")).not.toHaveAttribute("data-rail");
    await expect(link(page, "일정")).toBeFocused();
    // Typing in a field: the key is the field's.
    await nav(page).locator("input[type=search]").focus();
    await page.keyboard.press("ControlOrMeta+\\");
    await expect(page.getByTestId("shell")).not.toHaveAttribute("data-rail");
  });

  test("in the rail, tabbing into the search opens the sidebar so what you type shows", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+\\");
    await expect(page.getByTestId("shell")).toHaveAttribute("data-rail", "");
    await nav(page).locator(".nav-brand").focus();
    await page.keyboard.press(TAB);
    await expect(nav(page).locator("input[type=search]")).toBeFocused();
    await expect(page.getByTestId("shell")).not.toHaveAttribute("data-rail");
    await page.keyboard.type("결제");
    await expect(nav(page).locator("input[type=search]")).toHaveValue("결제");
    await expect.poll(() => nav(page).locator("input[type=search]").evaluate((el) => Number(getComputedStyle(el).opacity)), { timeout: 10_000 }).toBe(1);
  });

  test("focus under the sticky page header scrolls out from under it; focus in the header doesn't scroll the page", async ({ page }) => {
    const main = page.locator(".shell-main");
    // A control at the top of the content, and room to scroll it under the header.
    await page.evaluate(() => {
      const content = document.querySelector(".page-content")!;
      const probe = document.createElement("button");
      probe.textContent = "시험";
      probe.setAttribute("data-testid", "probe");
      content.prepend(probe);
      const room = document.createElement("div");
      room.style.height = "2000px";
      content.append(room);
    });
    // The probe sits fully behind the header.
    await main.evaluate((m) => {
      const p = m.querySelector("[data-testid=probe]")!.getBoundingClientRect(), h = m.querySelector(".page-header")!.getBoundingClientRect();
      m.scrollTop += p.bottom - (h.bottom - 4);
    });
    const tab = page.locator(".page-tabs [role=tab][tabindex='0']");
    const s0 = await main.evaluate((m) => m.scrollTop);
    expect(s0).toBeGreaterThan(0);
    await tab.focus();
    expect(await main.evaluate((m) => m.scrollTop)).toBe(s0);
    await page.keyboard.press(TAB);
    await expect(page.getByTestId("probe")).toBeFocused();
    const shown = await page.evaluate(() => ({
      probe: document.querySelector("[data-testid=probe]")!.getBoundingClientRect().top,
      head: document.querySelector(".page-header")!.getBoundingClientRect().bottom,
    }));
    expect(shown.probe).toBeGreaterThanOrEqual(shown.head - 0.5);
    // Back into the header from the keyboard: the page stays where it is.
    const s1 = await main.evaluate((m) => m.scrollTop);
    await page.keyboard.press(`Shift+${TAB}`);
    await expect(tab).toBeFocused();
    expect(await main.evaluate((m) => m.scrollTop)).toBe(s1);
  });

  test("print: the whole page in one flow, without the sidebar", async ({ page }) => {
    await page.emulateMedia({ media: "print" });
    const r = await page.evaluate(() => {
      const css = (sel: string) => getComputedStyle(document.querySelector(sel)!);
      const m = document.querySelector(".shell-main")!;
      return { shell: css(".shell").display, side: css(".shell-sidebar").display, overflow: css(".shell-main").overflowY, fits: m.scrollHeight <= m.clientHeight + 1, head: css(".page-header").position };
    });
    expect(r).toEqual({ shell: "block", side: "none", overflow: "visible", fits: true, head: "static" });
  });

  test("keyboard: one tab stop in the list, ↑/↓ move, Enter opens", async ({ page }) => {
    await expect(nav(page).locator('.nav-list [tabindex="0"]')).toHaveCount(1);
    await expect(nav(page).locator('.nav-list [tabindex="0"]')).toHaveAttribute("aria-current", "page");
    await link(page, /웹사이트 개편/).focus();
    await page.keyboard.press("ArrowDown");
    await expect(link(page, /모바일 앱/)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(nav(page).getByRole("button", { name: "프로젝트" })).toBeFocused();
    await page.keyboard.press("End");
    await expect(link(page, "설정")).toBeFocused();
    await expect(nav(page).locator('.nav-list [tabindex="0"]')).toHaveCount(1);
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("설정");
    await expect(link(page, "설정")).toHaveAttribute("aria-current", "page");
  });

  test("search: ⌘K focuses it, typing dims what doesn't match, Enter opens the first match", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+k");
    const box = nav(page).getByRole("searchbox", { name: "메뉴 검색" });
    await expect(box).toBeFocused();
    await page.keyboard.type("결제");
    await expect(link(page, "결제")).not.toHaveAttribute("data-dim");
    await expect(link(page, "홈")).toHaveAttribute("data-dim", "");
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("결제");
    await box.focus();
    await page.keyboard.press("Escape");
    await expect(box).toHaveValue("");
    await expect(link(page, "홈")).not.toHaveAttribute("data-dim");
  });

  test("a page change cross-fades the title and the rows come in one after another", async ({ page }) => {
    await stretch(page);
    await link(page, /팀원/).click();
    const s = await scrub(page, ".shell-main", 16, () => page.evaluate(() => {
      const rows = document.querySelectorAll<HTMLElement>("[data-stagger] > *");
      return { ghost: document.querySelectorAll(".page-header-ghost").length, first: Number(getComputedStyle(rows[0]).opacity), late: Number(getComputedStyle(rows[6]).opacity) };
    }));
    await release(page);
    expect(s.some((x) => x.ghost === 1), JSON.stringify(s)).toBe(true);
    expect(Math.max(...s.map((x) => x.ghost))).toBe(1);
    expect(s.some((x) => x.first > x.late + 0.1), JSON.stringify(s)).toBe(true); // staggered
    await expect(page.locator(".page-header-ghost")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator(".page-header-ghost[aria-hidden]")).toHaveCount(0);
  });

  test("a position: fixed element in the page content stays put on screen while the page enters", async ({ page }) => {
    await page.evaluate(() => {
      const probe = Object.assign(document.createElement("div"), { id: "fixed-probe" });
      probe.style.cssText = "position: fixed; right: 24px; bottom: 24px; width: 40px; height: 40px";
      document.querySelector(".page-content")!.append(probe);
    });
    await stretch(page);
    await link(page, /팀원/).click();
    // 30 steps: the content is mid-fade for about a quarter of the run (the rows' stagger is the rest).
    const s = await scrub(page, ".page-content", 30, () => page.evaluate(() => {
      const probe = document.getElementById("fixed-probe")!, r = probe.getBoundingClientRect();
      return { x: r.left, y: r.top, o: Number(getComputedStyle(document.querySelector(".page-content")!).opacity), on: probe.isConnected };
    }));
    await release(page);
    const vp = page.viewportSize()!;
    expect(s.every((f) => f.on)).toBe(true);
    // The entrance really ran (the content faded through mid values)…
    expect(s.filter((f) => f.o > 0.05 && f.o < 0.95).length, JSON.stringify(s)).toBeGreaterThan(3);
    // …and on every frame the probe sat at its viewport coordinates.
    for (const f of s) expect([f.x, f.y]).toEqual([vp.width - 24 - 40, vp.height - 24 - 40]);
  });

  test("no axe violations, expanded and in the rail @chromium", async ({ page }) => {
    const axe = async () => (await new AxeBuilder({ page }).include('[data-testid="shell"]').analyze()).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target).join(", ")}`);
    await landsOn(page, /웹사이트 개편/); // settled: axe reads colours mid-fade as they are
    expect(await axe()).toEqual([]);
    await page.keyboard.press("ControlOrMeta+\\");
    await expect.poll(() => page.locator(".shell-sidebar").evaluate((el) => el.getBoundingClientRect().width)).toBe(64);
    await page.waitForTimeout(400);
    expect(await axe()).toEqual([]);
  });
});

test.describe("drawer (≤900px)", () => {
  test.use({ viewport: { width: 800, height: 700 } });
  const menu = (page: Page) => page.getByRole("button", { name: "메뉴 열기" });
  const sidebarX = (page: Page) => page.locator(".shell-sidebar").evaluate((el) => el.getBoundingClientRect().left);

  test("opens over a backdrop, traps focus, Escape closes and focus returns to the menu button @cross", async ({ page }) => {
    // Off-canvas and inert while closed.
    expect(await page.locator(".shell-sidebar").evaluate((el: HTMLElement) => el.inert)).toBe(true);
    await menu(page).click();
    await expect(menu(page)).toHaveAttribute("aria-expanded", "true");
    await expect(link(page, /웹사이트 개편/)).toBeFocused();
    await expect.poll(() => sidebarX(page)).toBe(0);
    // Tab cycles inside the drawer.
    for (let i = 0; i < 6; i++) await page.keyboard.press(TAB);
    expect(await page.evaluate(() => !!document.activeElement?.closest(".shell-sidebar"))).toBe(true);
    await page.keyboard.press("Shift+" + TAB);
    expect(await page.evaluate(() => !!document.activeElement?.closest(".shell-sidebar"))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await expect(menu(page)).toBeFocused();
    expect(await page.locator(".shell-sidebar").evaluate((el: HTMLElement) => el.inert)).toBe(true);

    // The backdrop closes it too; picking an item closes it and navigates.
    await menu(page).click();
    await expect.poll(() => sidebarX(page)).toBe(0);
    await page.mouse.click(780, 400);
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await menu(page).click();
    await link(page, "일정").click();
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await expect(title(page)).toHaveText("일정");
    await expect(menu(page)).toBeFocused();
  });

  test("swipe left: the drawer follows the pointer, a short drag springs back, a long one closes @cross", async ({ page }) => {
    await menu(page).click();
    await expect.poll(() => sidebarX(page)).toBe(0);
    const w = await page.locator(".shell-sidebar").evaluate((el) => el.getBoundingClientRect().width);
    // Slow drags (≈0.25px/ms), so only the distance decides.
    const drag = async (from: number, to: number) => {
      await page.mouse.move(from, 300);
      await page.mouse.down();
      for (let x = from - 10; x >= to; x -= 10) { await page.mouse.move(x, 300); await page.waitForTimeout(40); }
    };
    await drag(200, 150);
    expect(await sidebarX(page)).toBeCloseTo(-50, 0); // follows
    await page.mouse.up();
    await expect(menu(page)).toHaveAttribute("aria-expanded", "true");
    await expect.poll(() => sidebarX(page)).toBe(0); // sprang back
    await expect(title(page)).toHaveText("웹사이트 개편"); // the drag didn't press an item

    await drag(220, 220 - w / 2);
    await page.mouse.up();
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await expect.poll(() => sidebarX(page)).toBeLessThanOrEqual(-w + 1);
  });

  test("the large title shrinks into the top bar as the page scrolls", async ({ page }) => {
    const main = page.locator(".shell-main");
    const barTitle = page.locator(".shell-bar-title");
    expect(Number(await barTitle.evaluate((el) => getComputedStyle(el).opacity))).toBe(0);
    await main.hover();
    await page.mouse.wheel(0, 30);
    await expect.poll(() => page.locator(".page-title").evaluate((el) => Number(getComputedStyle(el).scale))).toBeLessThan(1);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => barTitle.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
    await expect(barTitle).toHaveText("웹사이트 개편");
  });

  test("the drawer is a named modal dialog; Escape goes first to a popover open inside it, then closes it @cross", async ({ page }) => {
    await menu(page).click();
    const drawer = page.getByRole("dialog", { name: "메뉴" });
    await expect(drawer).toHaveAttribute("aria-modal", "true");
    await expect(link(page, /웹사이트 개편/)).toBeFocused();
    // The focus trap knows every kind of control: a textarea at the end is where Shift+Tab from the first one lands.
    await page.evaluate(() => {
      const t = document.createElement("textarea");
      t.setAttribute("aria-label", "메모");
      document.querySelector(".nav-foot")!.append(t);
      document.querySelector<HTMLElement>(".shell-sidebar a[href]")!.focus();
    });
    await page.keyboard.press("Shift+" + TAB);
    await expect(page.getByRole("textbox", { name: "메모" })).toBeFocused();
    // A menu-like popover (popover="auto") open inside the drawer, with focus left on the page behind it, as a
    // Select's listbox keeps it on its trigger.
    await page.evaluate(() => {
      const p = document.createElement("div");
      p.setAttribute("popover", "auto");
      p.id = "drawer-pop";
      p.textContent = "보기 옵션";
      document.querySelector(".nav-foot")!.append(p);
      p.showPopover();
    });
    const popOpen = () => page.locator("#drawer-pop").evaluate((el) => el.matches(":popover-open"));
    expect(await popOpen()).toBe(true);
    await page.keyboard.press("Escape");
    await expect.poll(popOpen).toBe(false);
    await expect(menu(page)).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await expect(menu(page)).toBeFocused();
  });

  test("no axe violations with the drawer open @chromium", async ({ page }) => {
    await menu(page).click();
    await settled(page);
    const r = await new AxeBuilder({ page }).include('[data-testid="shell"]').analyze();
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
});

test.describe("reduced motion", () => {
  test("the highlight lands at once, the rail snaps, the drawer only fades", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await ready(page);
    await page.keyboard.press("ControlOrMeta+\\");
    expect(await page.locator(".shell-sidebar").evaluate((el) => new Promise((done) => requestAnimationFrame(() => done(el.getBoundingClientRect().width))))).toBe(64);
    await page.keyboard.press("ControlOrMeta+\\");
    await link(page, /알림/).click();
    const [first, box] = [await highlight(page), await itemBox(page, /알림/)];
    expect(Math.abs(first.t - box.t)).toBeLessThan(0.6);
    // Reduced motion leaves 0.01ms animations (base.css); under load WebKit can still report those as running, so only
    // count animations long enough to be seen.
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getTiming().duration) > 1 && ((a.effect as KeyframeEffect).target as Element)?.closest?.("[data-testid=shell]")).length);
    expect(running).toBe(0);
    await page.setViewportSize({ width: 800, height: 700 });
    await page.getByRole("button", { name: "메뉴 열기" }).click();
    expect(await page.locator(".shell-sidebar").evaluate((el) => getComputedStyle(el).translate)).toMatch(/^(none|0px)/);
    await expect(link(page, /알림/)).toBeFocused();
  });
});

test("a long page description wraps on a wide screen instead of being cut", async ({ page }) => {
  const desc = page.locator(".page-desc");
  const one = await desc.evaluate((el) => el.getBoundingClientRect().height);
  await desc.evaluate((el) => (el.textContent = "새 정보 구조와 디자인으로 회사 사이트를 바꿉니다. ".repeat(12)));
  const d = await desc.evaluate((el) => ({ h: el.getBoundingClientRect().height, sw: el.scrollWidth, cw: el.clientWidth }));
  expect(d.sw).toBeLessThanOrEqual(d.cw);
  expect(d.h).toBeGreaterThan(one * 1.5);
});

test("embedded (data-embedded + --shell-height): the shell is that tall, and the phone drawer and backdrop stay inside it", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  const shell = page.locator(SHELL);
  // What `embedded` renders, set on the page's shell; a shell in a 480px frame, pushed down the page.
  await shell.evaluate((el: HTMLElement) => {
    el.setAttribute("data-embedded", "true");
    el.style.setProperty("--shell-height", "480px");
    el.style.marginTop = "120px";
  });
  const frame = (await shell.boundingBox())!;
  expect(frame.height).toBeCloseTo(480, 0);
  await page.getByRole("button", { name: "메뉴 열기" }).click();
  await settled(page);
  const side = (await page.locator(".shell-sidebar").boundingBox())!;
  expect(side.y).toBeCloseTo(frame.y, 0);
  expect(side.height).toBeCloseTo(480, 0);
  expect(side.x).toBeCloseTo(frame.x, 0);
  expect(side.width).toBeLessThanOrEqual(Math.min(280, frame.width * 0.85) + 0.5);
  const scrim = (await page.locator(".shell-scrim").boundingBox())!;
  expect([scrim.x, scrim.y, scrim.width, scrim.height].map(Math.round)).toEqual([frame.x, frame.y, frame.width, frame.height].map(Math.round));
  await page.keyboard.press("Escape");
  await settled(page);
  // Closed, the drawer is clipped to the frame: nothing of it shows to the left of the shell.
  expect(await shell.evaluate((el) => getComputedStyle(el).contain)).toContain("paint");
});
