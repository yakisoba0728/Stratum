import { test, expect, type Page, type Locator, settled, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Motion shape without the clock: stretch() the tokens, act, then scrub() walks the frozen animations through their run
// and reads each moment. Timing at the real speed is checked separately.
test.describe.configure({ timeout: 60_000 });

const ready = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(50);
};
test.beforeEach(async ({ page }) => {
  await page.goto("/#tabs");
  await ready(page);
});

type Edge = { l: number; r: number };

// What is painted now: the underline (::after) or segmented thumb (::before), l from its translate and r from l + width.
const edges = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((row): Edge => {
    const cs = getComputedStyle(row, row.classList.contains("segmented") ? "::before" : "::after"), l = parseFloat(cs.translate) || 0;
    return { l: Math.round(l * 100) / 100, r: Math.round((l + parseFloat(cs.width)) * 100) / 100 };
  });
const row = (testId: string) => `[data-testid="${testId}"]`;

const box = (l: Locator) => l.evaluate((el: HTMLElement) => ({ l: el.offsetLeft, r: el.offsetLeft + el.offsetWidth }));
const settle = (page: Page) => page.waitForTimeout(700);
// Clicks `tab`, then reads the painted underline and the selected tab's box together in the first frame after the click.
// The reader is armed before the click: a read sent after it can land frames later and miss an underline held back.
const nextFrame = async (page: Page, tab: Locator) => {
  await page.getByTestId("page-tabs").evaluate((row) => {
    (window as unknown as { __first: Promise<Edge[]> }).__first = new Promise((done) => row.addEventListener("click", () => requestAnimationFrame(() => {
      const cs = getComputedStyle(row, "::after"), t = row.querySelector<HTMLElement>('[aria-selected="true"]')!, l = parseFloat(cs.translate) || 0;
      done([{ l, r: l + parseFloat(cs.width) }, { l: t.offsetLeft, r: t.offsetLeft + t.offsetWidth }]);
    }), { capture: true, once: true }));
  });
  await tab.click();
  return page.evaluate(() => (window as unknown as { __first: Promise<Edge[]> }).__first);
};
// Polls until the indicator sits exactly on `tab` (both measured fresh each time).
const landsOn = (page: Page, testId: string, tab: Locator) =>
  expect.poll(async () => JSON.stringify(await edges(page, testId)) === JSON.stringify(await box(tab)), { timeout: 8000 }).toBe(true);

test("the underline decelerates into place without overshooting, leading edge first", async ({ page }) => {
  const list = page.getByTestId("page-tabs");
  // Real speed: ease-out over 288ms.
  expect(await list.evaluate((el) => getComputedStyle(el).transitionDuration)).toContain("0.288s");
  const start = await box(list.getByRole("tab", { name: "개요" }));
  const target = await box(list.getByRole("tab", { name: "설정" }));

  await stretch(page);
  await list.getByRole("tab", { name: "설정" }).click();
  const f = await scrub(page, row("page-tabs"), 16, () => edges(page, "page-tabs"));
  await release(page);
  for (const [i, s] of f.entries()) {
    expect(s.l).toBeLessThanOrEqual(target.l + 0.5);
    expect(s.r).toBeLessThanOrEqual(target.r + 0.5);
    if (i) { expect(s.l).toBeGreaterThanOrEqual(f[i - 1].l - 0.5); expect(s.r).toBeGreaterThanOrEqual(f[i - 1].r - 0.5); }
  }
  expect(f.some((s) => s.l > start.l + 5 && s.l < target.l - 5)).toBe(true); // seen mid-flight
  expect(f.some((s) => s.r > start.r + 5 && s.l === start.l)).toBe(true); // the leading edge set off first
  await landsOn(page, "page-tabs", list.getByRole("tab", { name: "설정" }));

  const back = await box(list.getByRole("tab", { name: "활동" }));
  await stretch(page);
  await list.getByRole("tab", { name: "활동" }).click();
  const b = await scrub(page, row("page-tabs"), 16, () => edges(page, "page-tabs"));
  await release(page);
  for (const s of b) { expect(s.l).toBeGreaterThanOrEqual(back.l - 0.5); expect(s.r).toBeGreaterThanOrEqual(back.r - 0.5); }
  expect(b.some((s) => s.l < target.l - 5 && s.l > back.l + 5)).toBe(true);
  // r is l + width, and the painted width is floored to layout units (1/64px): a held edge reads within that, not exact.
  expect(b.some((s) => s.l < target.l - 5 && Math.abs(s.r - target.r) < 0.05)).toBe(true); // moving back, the left edge leads
  await landsOn(page, "page-tabs", list.getByRole("tab", { name: "활동" }));
});

test("rapid clicks across four tabs never stack animations and end on the last tab", async ({ page }) => {
  await stretch(page); // every switch is still in flight when the next click lands
  const list = page.getByTestId("page-tabs");
  // The most animations running on one element (the frame or a panel), checked after every click.
  const most = () => page.evaluate(() => {
    const frame = document.querySelector('[data-testid="page-frame"]')!, per = new Map<Element, number>();
    for (const a of document.getAnimations()) {
      const t = (a.effect as KeyframeEffect | null)?.target;
      if (a.playState === "running" && t && (t === frame || (frame.contains(t) && t.getAttribute("role") === "tabpanel"))) per.set(t, (per.get(t) ?? 0) + 1);
    }
    return Math.max(0, ...per.values());
  });
  for (const name of ["활동", /팀원/, "설정", "개요"]) {
    await list.getByRole("tab", { name }).click({ delay: 0 });
    expect(await most()).toBeLessThanOrEqual(1);
  }
  await release(page);
  await expect(list.getByRole("tab", { name: "개요" })).toHaveAttribute("aria-selected", "true");
  const frame = page.getByTestId("page-frame");
  await expect(frame).not.toHaveAttribute("data-swapping", { timeout: 10_000 });
  await expect(frame.locator('[role="tabpanel"]:visible')).toHaveCount(1);
  await expect(frame.getByRole("tabpanel", { name: "개요" })).toBeVisible();
  await expect(frame.locator("[data-leaving]")).toHaveCount(0);
  await landsOn(page, "page-tabs", list.getByRole("tab", { name: "개요" }));
});

test("the panel frame eases to the new height and the new panel comes in from the travel direction", async ({ page }) => {
  const frame = page.getByTestId("page-frame");
  const h0 = (await frame.boundingBox())!.height;
  await stretch(page);
  await page.getByTestId("page-tabs").getByRole("tab", { name: "활동" }).click();
  const s = await scrub(page, row("page-frame"), 12, () => frame.evaluate((f) => {
    const panel = f.querySelector<HTMLElement>('[data-state="active"]')!;
    return { h: f.getBoundingClientRect().height, x: panel.getBoundingClientRect().left - f.getBoundingClientRect().left };
  }));
  await release(page);
  await expect(frame).not.toHaveAttribute("data-swapping", { timeout: 10_000 });
  const h1 = (await frame.boundingBox())!.height;
  expect(h1).toBeGreaterThan(h0 + 40);
  expect(s.some((x) => x.h > h0 + 5 && x.h < h1 - 5)).toBe(true);
  for (const x of s) expect(x.h).toBeLessThanOrEqual(h1 + 0.5);
  expect(s.some((x) => x.x > 2)).toBe(true); // moving right: the new panel enters from the right
  const panel = frame.getByRole("tabpanel", { name: "활동" });
  await expect.poll(async () => (await panel.boundingBox())!.x - (await frame.boundingBox())!.x, { timeout: 8000 }).toBe(0);
});

test("one hover shade follows the pointer between tabs", async ({ page }) => {
  await stretch(page);
  const list = page.getByTestId("page-tabs");
  const shadeX = () => list.evaluate((el) => parseFloat(getComputedStyle(el, "::before").translate) || 0);
  const a = list.getByRole("tab", { name: "활동" }), c = list.getByRole("tab", { name: "설정" });
  const ab = (await a.boundingBox())!, cb = (await c.boundingBox())!;
  const ax = (await box(a)).l, cx = (await box(c)).l;
  await page.mouse.move(ab.x + ab.width / 2, ab.y + ab.height / 2);
  await expect(list).toHaveAttribute("data-hover", "");
  expect(await shadeX()).toBeCloseTo(ax, 0); // appears where the pointer entered, no slide in from the side
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2, { steps: 4 });
  const xs = await scrub(page, row("page-tabs"), 12, shadeX);
  await release(page);
  expect(xs.some((x) => x > ax + 5 && x < cx - 5)).toBe(true);
  for (const x of xs) expect(x).toBeLessThanOrEqual(cx + 0.5);
  await expect.poll(shadeX, { timeout: 8000 }).toBeCloseTo(cx, 0);
  await page.mouse.move(cb.x + cb.width / 2, cb.y - 80);
  await expect(list).not.toHaveAttribute("data-hover");
});

test("pressing a tab gives a little and the selected icon takes the accent", async ({ page }) => {
  const t = page.getByTestId("page-tabs").getByRole("tab", { name: "설정" });
  const b = (await t.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await expect.poll(() => t.evaluate((el) => Number(getComputedStyle(el).scale)), { timeout: 8000 }).toBeCloseTo(0.97, 2);
  await page.mouse.up();
  await settled(page);
  const [icon, accent] = await t.evaluate((el) => [getComputedStyle(el.querySelector("svg")!).color, getComputedStyle(el.parentElement!, "::after").backgroundColor]);
  expect(icon).toBe(accent);
});

test("keyboard: arrows, Home and End skip the disabled tab, with a roving tabindex", async ({ page }) => {
  const list = page.getByTestId("page-tabs");
  await list.getByRole("tab", { name: "개요" }).click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(list.getByRole("tab", { name: /팀원/ })).toBeFocused();
  await expect(list.getByRole("tab", { name: /팀원/ })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(list.getByRole("tab", { name: "설정" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(list.getByRole("tab", { name: "개요" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(list.getByRole("tab", { name: "설정" })).toHaveAttribute("aria-selected", "true");
  await expect(list.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
  await expect(page.getByTestId("page-frame").getByRole("tabpanel", { name: "설정" })).toBeVisible();
});

test("an overflowing row fades only its hidden side and keeps the selected tab in view", async ({ page }) => {
  const list = page.getByTestId("overflow-tabs");
  await expect(list).toHaveAttribute("data-fade-right", "");
  await expect(list).not.toHaveAttribute("data-fade-left");
  await list.getByRole("tab", { name: "일반" }).click();
  await page.keyboard.press("End");
  await expect(list.getByRole("tab", { name: "고급" })).toHaveAttribute("aria-selected", "true");
  await expect(list).toHaveAttribute("data-fade-left", "");
  await expect(list).not.toHaveAttribute("data-fade-right");
  const inView = async (name: string) => {
    const [t, r] = [(await list.getByRole("tab", { name }).boundingBox())!, (await list.boundingBox())!];
    return t.x >= r.x - 0.5 && t.x + t.width <= r.x + r.width + 0.5;
  };
  await expect.poll(() => inView("고급")).toBe(true);
  await page.keyboard.press("Home");
  await expect(list).not.toHaveAttribute("data-fade-left");
  await expect.poll(() => list.evaluate((el) => el.scrollLeft)).toBe(0);

  // Click the tab cut off at the right edge, by pointer at its visible sliver: it scrolls in with a neighbour peeking.
  const r = (await list.boundingBox())!;
  await page.mouse.click(r.x + r.width - 6, r.y + r.height / 2);
  const picked = list.locator('[aria-selected="true"]');
  await expect(picked).not.toHaveText("일반");
  await expect.poll(async () => { const b = (await picked.boundingBox())!; return b.x + b.width; }).toBeLessThanOrEqual(r.x + r.width - 24);
  await expect(list).toHaveAttribute("data-fade-left", "");
});

test("the segmented thumb slides with a soft settle and squeezes while held; the chart follows", async ({ page }) => {
  const seg = page.getByTestId("range");
  const month = seg.getByRole("button", { name: "월" });
  const target = await box(month);
  const total = await page.getByTestId("total").textContent();
  const bar = page.getByTestId("chart").locator("i").first();
  const bar0 = (await bar.boundingBox())!.height;
  await stretch(page);
  await month.click();
  const s = await scrub(page, row("range"), 12, () => edges(page, "range"));
  await release(page);
  expect(s.some((x) => x.l > 3 && x.l < target.l - 3)).toBe(true);
  await landsOn(page, "range", month);
  await expect(month).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("total")).not.toHaveText(total!);
  await expect.poll(async () => (await bar.boundingBox())!.height).not.toBe(bar0);

  const day = seg.getByRole("button", { name: "일" });
  const db = (await day.boundingBox())!;
  await page.mouse.move(db.x + db.width / 2, db.y + db.height / 2);
  await page.mouse.down();
  const scale = () => seg.evaluate((el) => Number(getComputedStyle(el, "::before").scale.replace("none", "1")));
  await expect.poll(scale, { timeout: 8000 }).toBeCloseTo(0.96, 2);
  await page.mouse.up();
  await expect.poll(scale, { timeout: 8000 }).toBe(1);
});

test("dark theme thumb uses --color-thumb", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  const [thumb, token] = await page.getByTestId("range").evaluate((el) => {
    const probe = document.createElement("i");
    probe.style.background = "var(--color-thumb)";
    el.append(probe);
    const t = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [getComputedStyle(el, "::before").backgroundColor, t];
  });
  expect(thumb).toBe(token);
  expect(thumb).toBe("rgb(64, 68, 76)");
});

test("a badge count ticks in when it changes", async ({ page }) => {
  await stretch(page);
  const badge = page.getByTestId("page-tabs").locator(".tab-badge > span");
  await expect(badge).toHaveText("12");
  await page.getByTestId("invite").click();
  await expect(badge).toHaveText("13");
  expect(await badge.evaluate((el) => el.getAnimations().length)).toBe(1);
  await expect(page.getByTestId("page-tabs").getByRole("tab", { name: "팀원 13" })).toBeVisible();
});

test("segmented as a tab list with panels, and as a filter group inside a panel", async ({ page }) => {
  const view = page.getByTestId("view-seg");
  await expect(view).toHaveAttribute("role", "tablist");
  await page.getByTestId("filter-seg").getByRole("button", { name: "멘션" }).click();
  await expect(page.getByTestId("notices").locator("li")).toHaveCount(2);
  await view.getByRole("tab", { name: "받은 알림" }).click();
  await page.keyboard.press("ArrowRight");
  await expect(view.getByRole("tab", { name: "일정" })).toBeFocused();
  await expect(page.getByRole("tabpanel", { name: "일정" })).toBeVisible();
  // At 320px the segments share the width and nothing wraps onto a second line.
  const h = await view.getByRole("tab", { name: "받은 알림" }).evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeLessThanOrEqual(28.5);
});

test("reduced motion: the indicator is placed at once and panels swap without sliding", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await ready(page);
  const list = page.getByTestId("page-tabs");
  // The first frame after the click already has the underline on the tab (read together, in case a font chunk lands).
  const [first, target] = await nextFrame(page, list.getByRole("tab", { name: "설정" }));
  expect(first).toEqual(target);
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.id === "tabs-panel" && a.playState === "running").length);
  expect(running).toBe(0);
  await expect(page.getByTestId("page-frame").locator("[data-leaving]")).toHaveCount(0);
  await expect(page.getByTestId("page-frame").getByRole("tabpanel", { name: "설정" })).toBeVisible();
});

test("data-motion=reduce after a normal move: the next move lands at once, with no edge held back", async ({ page }) => {
  const list = page.getByTestId("page-tabs");
  await list.getByRole("tab", { name: "설정" }).click();
  await landsOn(page, "page-tabs", list.getByRole("tab", { name: "설정" }));
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  const [first, target] = await nextFrame(page, list.getByRole("tab", { name: "개요" }));
  expect(first).toEqual(target);
});

test("no axe violations on the page @chromium", async ({ page }) => {
  await page.getByTestId("page-tabs").getByRole("tab", { name: /팀원/ }).click();
  await settle(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

// What the vertical indicator paints now: t from its translate's y, b from t + height.
const vEdges = (page: Page) =>
  page.getByTestId("vertical-tabs").evaluate((row) => {
    const cs = getComputedStyle(row, "::after"), t = parseFloat(cs.translate.split(" ")[1] ?? "0") || 0;
    return { t: Math.round(t * 100) / 100, b: Math.round((t + parseFloat(cs.height)) * 100) / 100 };
  });
const vBox = (l: Locator) => l.evaluate((el: HTMLElement) => ({ t: el.offsetTop, b: el.offsetTop + el.offsetHeight }));

test("vertical: ↑/↓ move down the column and the indicator slides along the start edge without overshooting", async ({ page }) => {
  const list = page.getByTestId("vertical-tabs");
  await expect(list).toHaveAttribute("aria-orientation", "vertical");
  const first = list.getByRole("tab", { name: "프로필" }), billing = list.getByRole("tab", { name: "결제" });
  // The column sits beside the panels, the indicator on its start (left) edge.
  const [lb, fb] = [(await list.boundingBox())!, (await page.getByTestId("vertical-frame").boundingBox())!];
  expect(fb.x).toBeGreaterThan(lb.x + lb.width - 1);
  expect(await list.evaluate((el) => { const cs = getComputedStyle(el, "::after"); return [cs.width, cs.left]; })).toEqual(["2px", "0px"]);
  expect(await vEdges(page)).toEqual(await vBox(first));

  await first.focus();
  await page.keyboard.press("ArrowRight"); // not this axis
  await expect(first).toHaveAttribute("aria-selected", "true");
  const start = await vBox(first), target = await vBox(billing);
  await stretch(page);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(billing).toBeFocused();
  const f = await scrub(page, row("vertical-tabs"), 16, () => vEdges(page));
  await release(page);
  for (const s of f) {
    expect(s.t).toBeLessThanOrEqual(target.t + 0.5);
    expect(s.b).toBeLessThanOrEqual(target.b + 0.5);
    expect(s.t).toBeGreaterThanOrEqual(start.t - 0.5);
  }
  expect(f.some((s) => s.t > start.t + 5 && s.t < target.t - 5)).toBe(true); // seen mid-flight
  await expect.poll(async () => JSON.stringify(await vEdges(page)) === JSON.stringify(await vBox(billing)), { timeout: 8000 }).toBe(true);
  await expect(page.getByTestId("vertical-frame").getByRole("tabpanel", { name: "결제" })).toBeVisible();
  // ↓ skips the disabled tab and wraps; ↑ comes back.
  await page.keyboard.press("ArrowDown");
  await expect(list.getByRole("tab", { name: "보안" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(first).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowUp");
  await expect(list.getByRole("tab", { name: "보안" })).toBeFocused();
});

test("vertical: the new panel comes in from below when moving down", async ({ page }) => {
  const frame = page.getByTestId("vertical-frame");
  await stretch(page);
  await page.getByTestId("vertical-tabs").getByRole("tab", { name: "결제" }).click();
  const ys = await scrub(page, row("vertical-frame"), 10, () => frame.evaluate((f) => {
    const p = f.querySelector<HTMLElement>('[data-state="active"]')!;
    return { y: p.getBoundingClientRect().top - f.getBoundingClientRect().top, x: p.getBoundingClientRect().left - f.getBoundingClientRect().left };
  }));
  await release(page);
  expect(ys.some((s) => s.y > 2)).toBe(true);
  for (const s of ys) expect(Math.abs(s.x)).toBeLessThan(0.5);
});

test("manual activation: arrows move focus only, the indicator and panel stay; Enter and Space open", async ({ page }) => {
  const list = page.getByTestId("manual-tabs");
  const daily = list.getByRole("tab", { name: "일간" });
  await daily.click();
  const before = await edges(page, "manual-tabs");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(list.getByRole("tab", { name: "월간" })).toBeFocused();
  await expect(daily).toHaveAttribute("aria-selected", "true");
  await expect(daily).toHaveAttribute("tabindex", "0");
  await settled(page);
  expect(await edges(page, "manual-tabs")).toEqual(before);
  await expect(page.getByTestId("manual-log")).toHaveText("열림: daily");
  await page.keyboard.press("Enter");
  await expect(list.getByRole("tab", { name: "월간" })).toHaveAttribute("aria-selected", "true");
  await landsOn(page, "manual-tabs", list.getByRole("tab", { name: "월간" }));
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(list.getByRole("tab", { name: "주간" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("manual-log")).toHaveText("열림: daily → monthly → weekly");
});

test("scroll buttons: each shows over its faded edge only, and scrolls the row by most of its width", async ({ page }) => {
  const list = page.getByTestId("scroll-tabs");
  const scroller = page.locator(".tabs-scroller:has([data-testid=scroll-tabs])");
  const left = scroller.locator('.tabs-scroll[data-side="left"]'), right = scroller.locator('.tabs-scroll[data-side="right"]');
  const shown = (b: typeof left) => b.evaluate((el) => getComputedStyle(el).opacity === "1" && getComputedStyle(el).pointerEvents === "auto");
  await expect(list).toHaveAttribute("data-fade-right", "");
  await expect.poll(() => shown(right)).toBe(true);
  expect(await shown(left)).toBe(false);
  // Pointer only: never focused, the focused tab keeps focus.
  await list.getByRole("tab", { name: "전체" }).click();
  const width = await list.evaluate((el) => el.clientWidth);
  await right.click();
  await expect(list.getByRole("tab", { name: "전체" })).toBeFocused();
  await expect.poll(() => list.evaluate((el) => el.scrollLeft)).toBeGreaterThan(width * 0.5);
  await expect(list).toHaveAttribute("data-fade-left", "");
  await expect.poll(() => shown(left)).toBe(true);
  // At the end the right one goes.
  await list.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
  await expect(list).not.toHaveAttribute("data-fade-right");
  await expect.poll(() => shown(right)).toBe(false);
  await left.click();
  await expect.poll(() => list.evaluate((el) => el.scrollWidth - el.clientWidth - el.scrollLeft)).toBeGreaterThan(width * 0.5);
  // The buttons stay out of the accessibility tree.
  await expect(scroller.getByRole("button")).toHaveCount(0);
});

test("link tabs: a nav of links with aria-current; a click moves the route and the indicator; Tab walks the links", async ({ page }) => {
  const nav = page.getByTestId("link-tabs");
  expect(await nav.evaluate((el) => el.tagName)).toBe("NAV");
  await expect(nav.getByRole("tab")).toHaveCount(0);
  const files = nav.getByRole("link", { name: /파일/ });
  await expect(nav.getByRole("link", { name: "개요" })).toHaveAttribute("aria-current", "page");
  await expect(files).toHaveAttribute("href", "/projects/spring/files");
  await files.click();
  await expect(page.getByTestId("route")).toHaveText("/projects/spring/files");
  await expect(files).toHaveAttribute("aria-current", "page");
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  await landsOn(page, "link-tabs", files);
  // Each link is its own Tab stop; the arrows don't move between them.
  await page.keyboard.press("ArrowRight");
  await expect(files).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(nav.getByRole("link", { name: "일정" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("route")).toHaveText("/projects/spring/schedule");
  await landsOn(page, "link-tabs", nav.getByRole("link", { name: "일정" }));
});
