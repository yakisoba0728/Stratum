import { test, expect, type Page, type Locator, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Other suites share the machine; frames can be sparse, so motion-shape tests run the motion tokens 10× slower
// (every duration comes from them) and sample every frame. Timing at the real speed is checked separately.
test.describe.configure({ timeout: 60_000 });

const ready = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(50);
};
test.beforeEach(async ({ page }) => {
  await page.goto("/#tabs");
  await ready(page);
});

const slowMotion = (page: Page) => page.evaluate(() => {
  const s = document.documentElement.style;
  for (const [k, v] of [["--dur-fast", 120], ["--dur", 180], ["--dur-slow", 320]] as const) s.setProperty(k, `${v * 10}ms`);
});

type Edge = { l: number; r: number };

// Samples what is painted every frame: the underline (::after) or segmented thumb (::before), l from its translate
// and r from l + width.
const sampleEdges = (page: Page, testId: string, ms: number) =>
  page.evaluate(([id, ms]) => new Promise<Edge[]>((done) => {
    const row = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
    const pseudo = row.classList.contains("segmented") ? "::before" : "::after";
    const out: Edge[] = [];
    const t0 = performance.now();
    const tick = () => {
      const cs = getComputedStyle(row, pseudo), l = parseFloat(cs.translate) || 0;
      out.push({ l: Math.round(l * 100) / 100, r: Math.round((l + parseFloat(cs.width)) * 100) / 100 });
      if (performance.now() - t0 < ms) requestAnimationFrame(tick); else done(out);
    };
    requestAnimationFrame(tick);
  }), [testId, ms] as const);

const box = (l: Locator) => l.evaluate((el: HTMLElement) => ({ l: el.offsetLeft, r: el.offsetLeft + el.offsetWidth }));
const settle = (page: Page) => page.waitForTimeout(700);
// The painted underline and the selected tab's box, read together in the next frame.
const nextFrame = (page: Page) => page.getByTestId("page-tabs").evaluate((row) => new Promise<Edge[]>((done) => requestAnimationFrame(() => {
  const cs = getComputedStyle(row, "::after"), t = row.querySelector<HTMLElement>('[aria-selected="true"]')!, l = parseFloat(cs.translate) || 0;
  done([{ l, r: l + parseFloat(cs.width) }, { l: t.offsetLeft, r: t.offsetLeft + t.offsetWidth }]);
})));
// Polls until the indicator sits exactly on `tab` (both measured fresh each time).
const landsOn = (page: Page, testId: string, tab: Locator) =>
  expect.poll(async () => JSON.stringify((await sampleEdges(page, testId, 0))[0]) === JSON.stringify(await box(tab)), { timeout: 8000 }).toBe(true);

test("the underline decelerates into place without overshooting, leading edge first @chromium", async ({ page }) => {
  const list = page.getByTestId("page-tabs");
  // Real speed: ease-out over 288ms.
  expect(await list.evaluate((el) => getComputedStyle(el).transitionDuration)).toContain("0.288s");
  await slowMotion(page);
  const start = await box(list.getByRole("tab", { name: "개요" }));
  const target = await box(list.getByRole("tab", { name: "설정" }));

  const forward = sampleEdges(page, "page-tabs", 1500);
  await list.getByRole("tab", { name: "설정" }).click();
  const f = await forward;
  for (const [i, s] of f.entries()) {
    expect(s.l).toBeLessThanOrEqual(target.l + 0.5);
    expect(s.r).toBeLessThanOrEqual(target.r + 0.5);
    if (i) { expect(s.l).toBeGreaterThanOrEqual(f[i - 1].l - 0.5); expect(s.r).toBeGreaterThanOrEqual(f[i - 1].r - 0.5); }
  }
  expect(f.some((s) => s.l > start.l + 5 && s.l < target.l - 5)).toBe(true); // seen mid-flight
  expect(f.some((s) => s.r > start.r + 5 && s.l === start.l)).toBe(true); // the leading edge set off first
  await landsOn(page, "page-tabs", list.getByRole("tab", { name: "설정" }));

  const back = await box(list.getByRole("tab", { name: "활동" }));
  const backward = sampleEdges(page, "page-tabs", 1500);
  await list.getByRole("tab", { name: "활동" }).click();
  const b = await backward;
  for (const s of b) { expect(s.l).toBeGreaterThanOrEqual(back.l - 0.5); expect(s.r).toBeGreaterThanOrEqual(back.r - 0.5); }
  expect(b.some((s) => s.l < target.l - 5 && s.l > back.l + 5)).toBe(true);
  expect(b.some((s) => s.l < target.l - 5 && s.r === target.r)).toBe(true); // moving back, the left edge leads
  await landsOn(page, "page-tabs", list.getByRole("tab", { name: "활동" }));
});

test("rapid clicks across four tabs never stack animations and end on the last tab @chromium", async ({ page }) => {
  await slowMotion(page); // every switch is still in flight when the next click lands
  const list = page.getByTestId("page-tabs");
  const sampler = page.evaluate(() => new Promise<number>((done) => {
    const frame = document.querySelector('[data-testid="page-frame"]')!;
    let most = 0;
    const t0 = performance.now();
    const tick = () => {
      const per = new Map<Element, number>();
      for (const a of document.getAnimations()) {
        const t = (a.effect as KeyframeEffect | null)?.target;
        if (a.playState === "running" && t && (t === frame || (frame.contains(t) && t.getAttribute("role") === "tabpanel"))) per.set(t, (per.get(t) ?? 0) + 1);
      }
      most = Math.max(most, ...per.values(), 0);
      if (performance.now() - t0 < 2500) requestAnimationFrame(tick); else done(most);
    };
    requestAnimationFrame(tick);
  }));
  for (const name of ["활동", /팀원/, "설정", "개요"]) await list.getByRole("tab", { name }).click({ delay: 0 });
  expect(await sampler).toBe(1);
  await expect(list.getByRole("tab", { name: "개요" })).toHaveAttribute("aria-selected", "true");
  const frame = page.getByTestId("page-frame");
  await expect(frame).not.toHaveAttribute("data-swapping", { timeout: 10_000 });
  await expect(frame.locator('[role="tabpanel"]:visible')).toHaveCount(1);
  await expect(frame.getByRole("tabpanel", { name: "개요" })).toBeVisible();
  await expect(frame.locator("[data-leaving]")).toHaveCount(0);
  await landsOn(page, "page-tabs", list.getByRole("tab", { name: "개요" }));
});

test("the panel frame eases to the new height and the new panel comes in from the travel direction @chromium", async ({ page }) => {
  await slowMotion(page);
  const frame = page.getByTestId("page-frame");
  const h0 = (await frame.boundingBox())!.height;
  const sampler = page.evaluate(() => new Promise<{ h: number; x: number }[]>((done) => {
    const frame = document.querySelector<HTMLElement>('[data-testid="page-frame"]')!;
    const out: { h: number; x: number }[] = [];
    const t0 = performance.now();
    const tick = () => {
      const panel = frame.querySelector<HTMLElement>('[data-state="active"]')!;
      out.push({ h: frame.getBoundingClientRect().height, x: panel.getBoundingClientRect().left - frame.getBoundingClientRect().left });
      if (performance.now() - t0 < 4000) requestAnimationFrame(tick); else done(out);
    };
    requestAnimationFrame(tick);
  }));
  await page.getByTestId("page-tabs").getByRole("tab", { name: "활동" }).click();
  const s = await sampler;
  await expect(frame).not.toHaveAttribute("data-swapping", { timeout: 10_000 });
  const h1 = (await frame.boundingBox())!.height;
  expect(h1).toBeGreaterThan(h0 + 40);
  expect(s.some((x) => x.h > h0 + 5 && x.h < h1 - 5)).toBe(true);
  for (const x of s) expect(x.h).toBeLessThanOrEqual(h1 + 0.5);
  expect(s.some((x) => x.x > 2)).toBe(true); // moving right: the new panel enters from the right
  const panel = frame.getByRole("tabpanel", { name: "활동" });
  await expect.poll(async () => (await panel.boundingBox())!.x - (await frame.boundingBox())!.x, { timeout: 8000 }).toBe(0);
});

test("one hover shade follows the pointer between tabs @chromium", async ({ page }) => {
  await slowMotion(page);
  const list = page.getByTestId("page-tabs");
  const shadeX = () => list.evaluate((el) => parseFloat(getComputedStyle(el, "::before").translate) || 0);
  const a = list.getByRole("tab", { name: "활동" }), c = list.getByRole("tab", { name: "설정" });
  const ab = (await a.boundingBox())!, cb = (await c.boundingBox())!;
  const ax = (await box(a)).l, cx = (await box(c)).l;
  await page.mouse.move(ab.x + ab.width / 2, ab.y + ab.height / 2);
  await expect(list).toHaveAttribute("data-hover", "");
  expect(await shadeX()).toBeCloseTo(ax, 0); // appears where the pointer entered, no slide in from the side
  const samples = page.evaluate(() => new Promise<number[]>((done) => {
    const row = document.querySelector('[data-testid="page-tabs"]')!;
    const out: number[] = [];
    const t0 = performance.now();
    const tick = () => {
      out.push(parseFloat(getComputedStyle(row, "::before").translate) || 0);
      if (performance.now() - t0 < 1200) requestAnimationFrame(tick); else done(out);
    };
    requestAnimationFrame(tick);
  }));
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2, { steps: 4 });
  const xs = await samples;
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

test("the segmented thumb slides with a soft settle and squeezes while held; the chart follows @chromium", async ({ page }) => {
  await slowMotion(page);
  const seg = page.getByTestId("range");
  const month = seg.getByRole("button", { name: "월" });
  const target = await box(month);
  const total = await page.getByTestId("total").textContent();
  const bar = page.getByTestId("chart").locator("i").first();
  const bar0 = (await bar.boundingBox())!.height;
  const sampler = sampleEdges(page, "range", 1500);
  await month.click();
  const s = await sampler;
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
  expect(thumb).toBe("rgb(54, 57, 64)");
});

test("a badge count ticks in when it changes @chromium", async ({ page }) => {
  await slowMotion(page);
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

test("reduced motion: the indicator is placed at once and panels swap without sliding @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await ready(page);
  const list = page.getByTestId("page-tabs");
  await list.getByRole("tab", { name: "설정" }).click();
  // The first frame after the click already has the underline on the tab (read together, in case a font chunk lands).
  const [first, target] = await nextFrame(page);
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
  await list.getByRole("tab", { name: "개요" }).click();
  const [first, target] = await nextFrame(page);
  expect(first).toEqual(target);
});

test("no axe violations on the page @chromium", async ({ page }) => {
  await page.getByTestId("page-tabs").getByRole("tab", { name: /팀원/ }).click();
  await settle(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
