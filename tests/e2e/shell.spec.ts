import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Other suites share the machine; frames can be sparse, so motion-shape tests run the motion tokens 10× slower
// (every duration, CSS and WAAPI, comes from them) and sample every frame.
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

const slowMotion = (page: Page) => page.evaluate(() => {
  const s = document.documentElement.style;
  for (const [k, v] of [["--dur-fast", 120], ["--dur", 180], ["--dur-slow", 320]] as const) s.setProperty(k, `${v * 10}ms`);
});
const nav = (page: Page) => page.getByRole("navigation", { name: "주 메뉴" });
const link = (page: Page, name: string | RegExp) => nav(page).getByRole("link", { name });
// The outgoing copy of a changing header is aria-hidden, so the role query sees only the live title.
const title = (page: Page) => page.getByRole("heading", { level: 1 });

type Edge = { t: number; b: number; o: number };
// The painted highlight (t from its translate, b = t + height) every frame for `ms`.
const sampleHighlight = (page: Page, ms: number) =>
  page.evaluate((ms) => new Promise<Edge[]>((done) => {
    const ind = document.querySelector<HTMLElement>(".nav-list > .nav-ind")!;
    const out: Edge[] = [];
    const t0 = performance.now();
    const tick = () => {
      const cs = getComputedStyle(ind), t = parseFloat(cs.translate.split(" ")[1] ?? "0") || 0;
      out.push({ t: Math.round(t * 100) / 100, b: Math.round((t + parseFloat(cs.height)) * 100) / 100, o: Number(cs.opacity) });
      if (performance.now() - t0 < ms) requestAnimationFrame(tick); else done(out);
    };
    requestAnimationFrame(tick);
  }), ms);
// An item's box in the list's scroll coordinates (the highlight's space).
const itemBox = (page: Page, name: string | RegExp) => link(page, name).evaluate((el) => {
  const list = el.closest(".nav-list")!, top = el.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
  return { t: Math.round(top * 100) / 100, b: Math.round((top + el.getBoundingClientRect().height) * 100) / 100 };
});
const landsOn = (page: Page, name: string | RegExp) =>
  expect.poll(async () => {
    const [[s], box] = [await sampleHighlight(page, 0), await itemBox(page, name)];
    return Math.abs(s.t - box.t) < 0.6 && Math.abs(s.b - box.b) < 0.6 && s.o === 1;
  }, { timeout: 10_000 }).toBe(true);

test.describe("desktop", () => {
  test("the current-item highlight slides down and decelerates into place, never overshooting, bottom edge first @chromium", async ({ page }) => {
    await landsOn(page, /웹사이트 개편/);
    // Real speed: ease-out over 320ms.
    expect(await page.locator(".nav-ind").evaluate((el) => getComputedStyle(el).transitionDuration)).toContain("0.32s");
    await slowMotion(page);
    const start = await itemBox(page, /웹사이트 개편/), target = await itemBox(page, /알림/);
    const samples = sampleHighlight(page, 4500);
    await link(page, /알림/).click();
    const s = await samples;
    for (const [i, x] of s.entries()) {
      expect(x.t).toBeLessThanOrEqual(target.t + 0.5);
      expect(x.b).toBeLessThanOrEqual(target.b + 0.5);
      if (i) { expect(x.t).toBeGreaterThanOrEqual(s[i - 1].t - 0.5); expect(x.b).toBeGreaterThanOrEqual(s[i - 1].b - 0.5); }
    }
    expect(s.some((x) => x.t > start.t + 10 && x.t < target.t - 10)).toBe(true); // seen mid-flight
    expect(s.some((x) => x.b > start.b + 2 && x.t === start.t)).toBe(true); // the leading (bottom) edge set off first
    await landsOn(page, /알림/);
    await expect(link(page, /알림/)).toHaveAttribute("aria-current", "page");
    await expect(title(page)).toHaveText("알림");

    // And back up: never above the target either.
    const up = await itemBox(page, "홈");
    const back = sampleHighlight(page, 4500);
    await link(page, "홈").click();
    for (const x of await back) { expect(x.t).toBeGreaterThanOrEqual(up.t - 0.5); expect(x.b).toBeGreaterThanOrEqual(up.b - 0.5); }
    await landsOn(page, "홈");
  });

  test("rapid clicks settle on the last item, with one current item and one highlight @chromium", async ({ page }) => {
    await slowMotion(page);
    for (const name of [/알림/, "홈", /팀원/, "설정", /모바일 앱/]) await link(page, name).click({ delay: 0 });
    await expect(nav(page).locator('.nav-list [aria-current="page"]')).toHaveCount(1);
    await expect(link(page, /모바일 앱/)).toHaveAttribute("aria-current", "page");
    await expect(title(page)).toHaveText("모바일 앱");
    await landsOn(page, /모바일 앱/);
    await expect(page.locator(".page-header-ghost")).toHaveCount(0, { timeout: 10_000 });
  });

  test("a folding group eases its height and the highlight tracks the item that moves @chromium", async ({ page }) => {
    await link(page, "일정").click();
    await landsOn(page, "일정");
    await slowMotion(page);
    const group = nav(page).getByRole("button", { name: "프로젝트" });
    const h0 = await page.locator(".nav-sub").evaluate((el) => el.getBoundingClientRect().height);
    const sampler = page.evaluate(() => new Promise<{ ind: number; item: number; h: number; rot: string }[]>((done) => {
      const ind = document.querySelector<HTMLElement>(".nav-list > .nav-ind")!, list = ind.parentElement!;
      const item = list.querySelector<HTMLElement>('[aria-current="page"]')!, box = list.querySelector<HTMLElement>(".nav-sub")!;
      const chev = list.querySelector<SVGElement>("[data-parent] .nav-chev")!;
      const out: { ind: number; item: number; h: number; rot: string }[] = [];
      const t0 = performance.now();
      const tick = () => {
        out.push({ ind: parseFloat(getComputedStyle(ind).translate.split(" ")[1] ?? "0"), item: item.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop, h: box.getBoundingClientRect().height, rot: getComputedStyle(chev).rotate });
        if (performance.now() - t0 < 4500) requestAnimationFrame(tick); else done(out);
      };
      requestAnimationFrame(tick);
    }));
    await group.click();
    const s = await sampler;
    await expect(group).toHaveAttribute("aria-expanded", "false");
    expect(s.some((x) => x.h > 5 && x.h < h0 - 5)).toBe(true); // the height eased
    // Glued to its item the whole way (WebKit may run the CSS edge a frame apart from the WAAPI height: ≤ one frame's travel).
    for (const x of s) expect(Math.abs(x.ind - x.item)).toBeLessThan(5);
    expect(s.some((x) => x.rot !== "none" && x.rot !== "-90deg")).toBe(true); // the chevron turned, not snapped
    await landsOn(page, "일정");
    await expect(link(page, /웹사이트 개편/)).toBeHidden();

    // Folding the group that holds the current item: the highlight moves onto the group header.
    await group.click();
    await link(page, /브랜드/).click();
    await landsOn(page, /브랜드/);
    await group.click();
    await expect.poll(async () => {
      const [[x], b] = [await sampleHighlight(page, 0), await group.evaluate((el) => el.getBoundingClientRect().top - el.closest(".nav-list")!.getBoundingClientRect().top)];
      return Math.abs(x.t - b) < 0.6;
    }, { timeout: 10_000 }).toBe(true);
  });

  test("folding one group leaves another whose items changed meanwhile alone @chromium", async ({ page }) => {
    await slowMotion(page);
    const sub = page.locator(".nav-sub");
    // A late-arriving entry (as if loaded after mount).
    await sub.evaluate((el) => { const extra = document.createElement("div"); extra.style.height = "40px"; el.append(extra); });
    const h = await sub.evaluate((el) => el.getBoundingClientRect().height);
    const sampler = page.evaluate(() => new Promise<number[]>((done) => {
      const el = document.querySelector(".nav-sub")!, out: number[] = [], t0 = performance.now();
      const tick = () => { out.push(el.getBoundingClientRect().height); if (performance.now() - t0 < 1500) requestAnimationFrame(tick); else done(out); };
      requestAnimationFrame(tick);
    }));
    await nav(page).getByRole("button", { name: "팀" }).click();
    for (const x of await sampler) expect(x).toBeCloseTo(h, 1);
  });

  test("the hover shade glides between items @chromium", async ({ page }) => {
    await slowMotion(page);
    const a = (await link(page, "홈").boundingBox())!, c = (await link(page, "일정").boundingBox())!;
    await page.mouse.move(a.x + 40, a.y + a.height / 2);
    const hy = () => page.locator(".nav-hov").evaluate((el) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
    const y0 = await hy();
    const samples = page.evaluate(() => new Promise<number[]>((done) => {
      const el = document.querySelector(".nav-hov")!, out: number[] = [], t0 = performance.now();
      const tick = () => { out.push(parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0")); if (performance.now() - t0 < 2000) requestAnimationFrame(tick); else done(out); };
      requestAnimationFrame(tick);
    }));
    await page.mouse.move(c.x + 40, c.y + c.height / 2, { steps: 3 });
    const ys = await samples;
    const y1 = await itemBox(page, "일정");
    expect(ys.some((y) => y > y0 + 10 && y < y1.t - 10)).toBe(true);
    for (const y of ys) expect(y).toBeLessThanOrEqual(y1.t + 0.5);
  });

  test("rail: icons keep their centres while the column narrows, labels fade, rail items get tooltips @chromium", async ({ page }) => {
    await slowMotion(page);
    const icon = link(page, "홈").locator("svg");
    const x0 = await icon.evaluate((el) => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2);
    const w0 = await page.locator(".shell-sidebar").evaluate((el) => el.getBoundingClientRect().width);
    const sampler = page.evaluate(() => new Promise<{ x: number; w: number; o: number }[]>((done) => {
      const svg = [...document.querySelectorAll(".nav-list .nav-item")].find((el) => el.textContent === "홈")!.querySelector("svg")!;
      const side = document.querySelector(".shell-sidebar")!, label = svg.parentElement!.querySelector(".nav-label")!;
      const out: { x: number; w: number; o: number }[] = [], t0 = performance.now();
      const tick = () => {
        const r = svg.getBoundingClientRect();
        out.push({ x: r.left + r.width / 2, w: side.getBoundingClientRect().width, o: Number(getComputedStyle(label).opacity) });
        if (performance.now() - t0 < 4000) requestAnimationFrame(tick); else done(out);
      };
      requestAnimationFrame(tick);
    }));
    await nav(page).getByRole("button", { name: "사이드바 접기" }).click();
    const s = await sampler;
    for (const x of s) expect(Math.abs(x.x - x0)).toBeLessThan(0.5);
    expect(s.some((x) => x.w < w0 - 20 && x.w > 70)).toBe(true); // seen mid-collapse
    expect(s.some((x) => x.o > 0.05 && x.o < 0.95)).toBe(true); // the label faded
    await expect.poll(() => page.locator(".shell-sidebar").evaluate((el) => el.getBoundingClientRect().width), { timeout: 10_000 }).toBe(64);
    // The nested list folds away; the highlight sits on its header.
    await expect(link(page, /웹사이트 개편/)).toBeHidden();
    await expect(page.getByTestId("shell")).toHaveAttribute("data-rail", "");

    await page.evaluate(() => document.documentElement.style.cssText = "");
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

  test("a page change cross-fades the title and the rows come in one after another @chromium", async ({ page }) => {
    await slowMotion(page);
    const sampler = page.evaluate(() => new Promise<{ ghost: number; first: number; late: number }[]>((done) => {
      const out: { ghost: number; first: number; late: number }[] = [], t0 = performance.now();
      const tick = () => {
        const rows = document.querySelectorAll<HTMLElement>("[data-stagger] > *");
        out.push({ ghost: document.querySelectorAll(".page-header-ghost").length, first: Number(getComputedStyle(rows[0]).opacity), late: Number(getComputedStyle(rows[6]).opacity) });
        if (performance.now() - t0 < 2500) requestAnimationFrame(tick); else done(out);
      };
      requestAnimationFrame(tick);
    }));
    await link(page, /팀원/).click();
    const s = await sampler;
    expect(s.some((x) => x.ghost === 1)).toBe(true);
    expect(Math.max(...s.map((x) => x.ghost))).toBe(1);
    expect(s.some((x) => x.first > x.late + 0.1)).toBe(true); // staggered
    await expect(page.locator(".page-header-ghost")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator(".page-header-ghost[aria-hidden]")).toHaveCount(0);
  });

  test("a position: fixed element in the page content stays put on screen while the page enters @chromium", async ({ page }) => {
    await page.evaluate(() => {
      const probe = Object.assign(document.createElement("div"), { id: "fixed-probe" });
      probe.style.cssText = "position: fixed; right: 24px; bottom: 24px; width: 40px; height: 40px";
      document.querySelector(".page-content")!.append(probe);
    });
    await slowMotion(page);
    const sampler = page.evaluate(() => new Promise<{ x: number; y: number; o: number; on: boolean }[]>((done) => {
      const out: { x: number; y: number; o: number; on: boolean }[] = [], t0 = performance.now();
      const tick = () => {
        const probe = document.getElementById("fixed-probe")!, r = probe.getBoundingClientRect();
        out.push({ x: r.left, y: r.top, o: Number(getComputedStyle(document.querySelector(".page-content")!).opacity), on: probe.isConnected });
        if (performance.now() - t0 < 2500) requestAnimationFrame(tick); else done(out);
      };
      requestAnimationFrame(tick);
    }));
    await link(page, /팀원/).click();
    const s = await sampler;
    const vp = page.viewportSize()!;
    expect(s.every((f) => f.on)).toBe(true);
    // The entrance really ran (the content faded through mid values)…
    expect(s.filter((f) => f.o > 0.05 && f.o < 0.95).length).toBeGreaterThan(3);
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
  test("the highlight lands at once, the rail snaps, the drawer only fades @chromium", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await ready(page);
    await page.keyboard.press("ControlOrMeta+\\");
    expect(await page.locator(".shell-sidebar").evaluate((el) => new Promise((done) => requestAnimationFrame(() => done(el.getBoundingClientRect().width))))).toBe(64);
    await page.keyboard.press("ControlOrMeta+\\");
    await link(page, /알림/).click();
    const [[first], box] = [await sampleHighlight(page, 0), await itemBox(page, /알림/)];
    expect(Math.abs(first.t - box.t)).toBeLessThan(0.6);
    // Reduced motion leaves 0.01ms transitions (base.css); under load WebKit can still report those as running, so only
    // count animations long enough to be seen.
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getTiming().duration) > 1 && ((a.effect as KeyframeEffect).target as Element)?.closest?.("[data-testid=shell]")).length);
    expect(running).toBe(0);
    await page.setViewportSize({ width: 800, height: 700 });
    await page.getByRole("button", { name: "메뉴 열기" }).click();
    expect(await page.locator(".shell-sidebar").evaluate((el) => getComputedStyle(el).translate)).toMatch(/^(none|0px)/);
    await expect(link(page, /알림/)).toBeFocused();
  });
});
