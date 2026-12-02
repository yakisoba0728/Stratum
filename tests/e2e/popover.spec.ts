import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

// WebKit follows the macOS default: Tab skips buttons, Option+Tab reaches them.
let ALT = "";
test.beforeEach(async ({ page, browserName }) => {
  ALT = browserName === "webkit" ? "Alt+" : "";
  await page.goto("/#popover");
  await page.evaluate(() => document.fonts.ready);
});

const isOpen = (page: Page, testId: string) => page.getByTestId(testId).evaluate((el) => el.matches(":popover-open"));
const tipShown = (page: Page) => page.evaluate(() => !!document.getElementById("st-tooltip")?.matches(":popover-open"));

test("opens below its trigger, end-aligned, with focus on the marked control", async ({ page }) => {
  const trigger = page.getByTestId("view");
  await trigger.click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  await expect(page.getByRole("dialog", { name: "보기 설정" })).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("checkbox", { name: "담당자" })).toBeFocused();
  await settled(page);
  const t = (await trigger.boundingBox())!;
  const p = (await page.getByTestId("view-popover").boundingBox())!;
  expect(p.y).toBeGreaterThan(t.y + t.height - 1);
  expect(Math.abs(p.x + p.width - (t.x + t.width))).toBeLessThan(2);
  // The panel is interactive: a checkbox changes the list behind it.
  await page.getByRole("checkbox", { name: "완료된 작업" }).click();
  await expect(page.getByTestId("tasks")).toContainText("12월 팀 회식 장소 예약");
});

test("a start-aligned popover lines up with its trigger's left edge and focuses itself", async ({ page }) => {
  const trigger = page.getByTestId("help");
  await trigger.click();
  await expect.poll(() => isOpen(page, "help-popover")).toBe(true);
  await expect(page.getByTestId("help-popover")).toBeFocused();
  await settled(page);
  const t = (await trigger.boundingBox())!;
  const p = (await page.getByTestId("help-popover").boundingBox())!;
  expect(Math.abs(p.x - t.x)).toBeLessThan(2);
});

test("light dismiss and Escape close it and hand focus back to the trigger, without popping its tooltip @cross", async ({ page }) => {
  const trigger = page.getByTestId("view");
  await trigger.click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  await page.mouse.click(10, 500);
  await expect.poll(() => isOpen(page, "view-popover")).toBe(false);
  await expect(trigger).toBeFocused();

  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  await expect(page.getByRole("checkbox", { name: "담당자" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "view-popover")).toBe(false);
  await expect(trigger).toBeFocused();
  await page.waitForTimeout(150);
  expect(await tipShown(page)).toBe(false);
});

test("Escape closes a tooltip inside the popover first, and only then the popover @cross", async ({ page }) => {
  const trigger = page.getByTestId("view");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("checkbox", { name: "담당자" })).toBeFocused();
  await page.keyboard.press(`${ALT}Shift+Tab`); // back to the title row's close button
  await expect(page.getByRole("button", { name: "닫기" })).toBeFocused();
  await expect.poll(() => tipShown(page), { timeout: 300 }).toBe(true);
  await expect(page.locator("#st-tooltip")).toContainText("닫기");

  await page.keyboard.press("Escape");
  await expect.poll(() => tipShown(page)).toBe(false);
  await page.waitForTimeout(100);
  expect(await isOpen(page, "view-popover")).toBe(true);

  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "view-popover")).toBe(false);
  await expect(trigger).toBeFocused();
});

test("the panel's height eases when its content grows and shrinks", async ({ page }) => {
  await page.getByTestId("view").click();
  await settled(page);
  const panel = page.getByTestId("view-popover");
  const h = () => panel.evaluate((el: HTMLElement) => el.offsetHeight);
  const h0 = (await panel.boundingBox())!.height;
  await stretch(page);
  await page.getByTestId("more").click();
  await expect(panel).toHaveAttribute("data-sizing", ""); // the height animation has started
  const hs = await scrub(page, "[data-testid=view-popover]", 12, h);
  await release(page);
  const h1 = await h();
  expect(h1).toBeGreaterThan(h0 + 60);
  expect(hs.some((x) => x > h0 + 4 && x < h1 - 4), JSON.stringify(hs)).toBe(true);
  // The new rows fade in as well.
  await expect(page.getByRole("checkbox", { name: "최근 활동" })).toBeVisible();
  await page.getByTestId("more").click();
  await expect.poll(async () => Math.round((await panel.boundingBox())!.height)).toBe(Math.round(h0));
});

test("a width set on a wrapper (--popover-w) counts from the first open: end-aligned, its right edge on the trigger's @cross", async ({ page }) => {
  // Placed before it opens from a clone of the closed panel: measured at the end of the body, the clone lost what the
  // panel inherits and was 300px wide, so the wider panel stuck out past the trigger until a scroll re-placed it.
  await page.getByTestId("view-popover").evaluate((p) => p.parentElement!.style.setProperty("--popover-w", "360px"));
  const trigger = page.getByTestId("view");
  await trigger.click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  await settled(page);
  const t = (await trigger.boundingBox())!;
  const p = (await page.getByTestId("view-popover").boundingBox())!;
  expect(Math.round(p.width)).toBe(360);
  expect(t.x + t.width).toBeGreaterThan(360 + 8); // room on the left: nothing shifts it
  expect(Math.abs(p.x + p.width - (t.x + t.width))).toBeLessThan(2);
});

test("Popover.Close in the footer closes it and focus returns", async ({ page }) => {
  const trigger = page.getByTestId("view");
  await trigger.click();
  await settled(page);
  await page.getByRole("button", { name: "완료" }).click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(false);
  await expect(trigger).toBeFocused();
});

test("clicking the open popover's trigger closes it; another trigger switches", async ({ page }) => {
  await page.getByTestId("view").click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  await settled(page);
  await page.getByTestId("view").click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(false);
  await page.getByTestId("view").click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  await page.getByTestId("help").click();
  await expect.poll(() => isOpen(page, "help-popover")).toBe(true);
  expect(await isOpen(page, "view-popover")).toBe(false);
});

test("on a phone it is a bottom sheet over a backdrop @cross", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.getByTestId("view").click();
  await settled(page);
  const p = (await page.getByTestId("view-popover").boundingBox())!;
  expect(Math.round(p.width)).toBe(390);
  expect(Math.round(p.y + p.height)).toBe(760);
  expect(await page.getByTestId("view-popover").evaluate((el) => getComputedStyle(el, "::backdrop").backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
});

type Exit = { shown: boolean; open: boolean; o: number; y: number; dim: number };
/** Every frame for `ms` (0: one frame): whether the panel is drawn, its opacity and top, and how dark the backdrop is (the real
 * ::backdrop's alpha × opacity, or the full-screen shadow that stands in for it where the panel left the top layer). */
const sampleExit = (page: Page, testId: string, ms: number) =>
  page.evaluate(([id, ms]) => new Promise<Exit[]>((done) => {
    const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!, out: Exit[] = [], t0 = performance.now();
    const alpha = (c: string) => Number(c.match(/[\d.]+/g)?.[3] ?? 1);
    const tick = () => {
      const cs = getComputedStyle(el), bd = getComputedStyle(el, "::backdrop");
      // A shadow whose spread (its last length) covers the screen.
      const wide = cs.boxShadow.split(/,(?![^(]*\))/).filter((x) => parseFloat(x.match(/(-?[\d.]+)px(?!.*px)/)?.[1] ?? "0") > 300);
      const open = el.matches(":popover-open"), real = open || CSS.supports("overlay", "auto") ? alpha(bd.backgroundColor) * Number(bd.opacity) : 0;
      out.push({ shown: cs.display !== "none", open, o: Number(cs.opacity), y: el.getBoundingClientRect().top, dim: Math.max(real, ...wide.map(alpha)) });
      if (performance.now() - t0 < (ms as number)) requestAnimationFrame(tick); else done(out);
    };
    tick();
  }), [testId, ms] as const);

test("closing fades the panel out through mid values in every engine", async ({ page }) => {
  await page.getByTestId("view").click();
  await settled(page);
  await stretch(page);
  await page.keyboard.press("Escape");
  // Points through the exit: the ease-in fade is still near 1 before halfway.
  const f: number[] = [];
  for (const at of [0.5, 0.6, 0.7, 0.8, 0.9, 0.95]) {
    await seek(page, at, "[data-testid=view-popover]");
    f.push(await page.getByTestId("view-popover").evaluate((el) => (getComputedStyle(el).display === "none" ? -1 : Number(getComputedStyle(el).opacity))));
  }
  await release(page);
  expect(f.filter((o) => o > 0.05 && o < 0.95).length, JSON.stringify(f)).toBeGreaterThan(3);
  await expect(page.getByTestId("view")).toBeFocused();
});

test("on a phone the sheet slides down and its backdrop lifts gradually in every engine @cross", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.getByTestId("view").click();
  await settled(page);
  const top = (await page.getByTestId("view-popover").boundingBox())!.y;
  await stretch(page, 60);
  await page.keyboard.press("Escape");
  // Points through the exit: the ease-out backdrop lifts early, the ease-in sheet travels late. Few of them, and the
  // motion stretched further than usual: where the exit is held in JS (WebKit, Firefox) a real-time timer ends it, and a
  // loaded host spent the usual ×20 before the late points.
  const all: Exit[] = [];
  for (const at of [0.1, 0.15, 0.2, 0.25, 0.3, 0.65, 0.7, 0.75, 0.85, 0.95]) {
    await seek(page, at, "[data-testid=view-popover]");
    all.push(...(await sampleExit(page, "view-popover", 0))); // one frame
  }
  await release(page);
  const f = all.filter((x) => x.shown && !x.open);
  expect(f.filter((x) => x.y > top + 20 && x.y < 740).length, JSON.stringify({ top, y: all.map((x) => x.y) })).toBeGreaterThan(3);
  expect(f.filter((x) => x.dim > 0.02 && x.dim < 0.18).length, JSON.stringify(f.map((x) => x.dim))).toBeGreaterThan(3);
});

test("on a phone a sheet reopened mid-exit turns around: it never drops back down, its backdrop never dips @cross", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  const trigger = page.getByTestId("view");
  await trigger.click();
  await settled(page);
  const f = await sampleExit(page, "view-popover", 0);
  await stretch(page);
  await page.keyboard.press("Escape");
  // Reopen from a frozen mid-exit moment (sheet started down, backdrop still fading), not a race with the host's clock.
  expect(await seek(page, 0.4, "[data-testid=view-popover]")).toBeGreaterThan(0);
  f.push(...(await sampleExit(page, "view-popover", 0)));
  await trigger.click(); // the leaving sheet lets the click through
  f.push(...(await scrub(page, "[data-testid=view-popover]", 16, async () => (await sampleExit(page, "view-popover", 0))[0])));
  await release(page);
  const back = f.findIndex((x, i) => i > 0 && x.open && !f[i - 1].open);
  expect(back).toBeGreaterThan(0);
  const low = f[back - 1], trace = JSON.stringify(f.map((x) => [Math.round(x.y), x.dim.toFixed(3)]));
  expect(f.every((x) => x.shown)).toBe(true);
  expect(low.y, "it really was mid-exit").toBeGreaterThan(f[0].y + 2);
  expect(low.dim, "the backdrop was mid-fade").toBeGreaterThan(0.005);
  // From the frame on screen: the sheet only rises again and the backdrop only darkens (the stand-in hands over to the
  // real ::backdrop without a dip).
  expect(f.at(-1)!.y, trace).toBeLessThan(low.y); // it really rose again
  for (let i = back; i < f.length; i++) {
    expect(f[i].y, trace).toBeLessThanOrEqual(f[i - 1].y + 1);
    expect(f[i].dim, trace).toBeGreaterThanOrEqual(f[i - 1].dim - 0.005);
  }
});

test("reduced motion: fades without travel or scale", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page);
  await page.getByTestId("view").click();
  await seek(page, 0.2, "[data-testid=view-popover]"); // early in the entrance
  const s = await page.getByTestId("view-popover").evaluate((el) => getComputedStyle(el).scale);
  await release(page);
  expect(s).toMatch(/^(1|none)$/);
  await page.getByTestId("more").click();
  expect(await page.getByTestId("view-popover").getAttribute("data-sizing")).toBeNull();
});

test("no axe violations with a popover open @chromium", async ({ page }) => {
  await page.getByTestId("view").click();
  await settled(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test("a hover-only tooltip doesn't take the Escape: one press closes the popover under it @cross", async ({ page }) => {
  await page.getByTestId("view").click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  const close = page.getByTestId("view-popover").getByRole("button", { name: "닫기" });
  const b = (await close.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
  await expect.poll(() => tipShown(page), { timeout: 1500 }).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "view-popover")).toBe(false);
  expect(await tipShown(page)).toBe(false);
});

test("defaultOpen (mounted under StrictMode) opens once; controlled open follows its state", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.getByTestId("mount-open").click();
  await expect.poll(() => isOpen(page, "default-open")).toBe(true);
  const trigger = page.getByTestId("default-open-trigger");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "default-open")).toBe(false);
  // Opened by mounting, not from its trigger: Chromium and Firefox hand focus back to where it was before; WebKit
  // drops it and the trigger takes it. Either way it isn't lost.
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toMatch(/^(mount-open|default-open-trigger)$/);

  const state = page.getByTestId("controlled-state");
  await page.getByTestId("controlled-trigger").click();
  await expect.poll(() => isOpen(page, "controlled")).toBe(true);
  await expect(state).toHaveText("열림");
  await page.mouse.click(10, 10);
  await expect.poll(() => isOpen(page, "controlled")).toBe(false);
  await expect(state).toHaveText("닫힘");
  expect(errors).toEqual([]);
});

// Placement: the side × align demo at the end of the page (pp-<side>-<align>, its panel pp-<side>-<align>-panel).
const PHYSICAL = { top: "top", bottom: "bottom", start: "left", end: "right" } as const;
/** Puts a demo trigger mid-screen (or at the top), with room on every side: the demo is the last thing on the page. */
async function centre(page: Page, testId: string, block: "center" | "start" = "center") {
  await page.evaluate(() => void (document.body.style.paddingBottom = "100vh"));
  await page.getByTestId(testId).evaluate((el, block) => el.scrollIntoView({ block }), block);
}
async function openDemo(page: Page, id: string) {
  await page.getByTestId(`pp-${id}`).click();
  await expect.poll(() => isOpen(page, `pp-${id}-panel`)).toBe(true);
  await settled(page);
  const panel = page.getByTestId(`pp-${id}-panel`);
  return {
    panel,
    t: (await page.getByTestId(`pp-${id}`).boundingBox())!,
    p: (await panel.boundingBox())!,
    // Without the arrow there is no element: boundingBox() would wait for one until the test times out.
    a: (await panel.locator(".popover-arrow").count()) ? await panel.locator(".popover-arrow").boundingBox() : null,
  };
}
async function closeDemo(page: Page, id: string) {
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, `pp-${id}-panel`)).toBe(false);
}

test("side × align: each panel on its side of the trigger, lined up with its start, centre or end, the arrow at the trigger's centre", async ({ page }) => {
  await centre(page, "pp-start-center");
  for (const side of ["top", "bottom", "start", "end"] as const) {
    for (const align of ["start", "center", "end"] as const) {
      const id = `${side}-${align}`;
      const { panel, t, p, a } = await openDemo(page, id);
      expect(await panel.getAttribute("data-side"), id).toBe(PHYSICAL[side]);
      expect(await panel.getAttribute("data-align"), id).toBe(align);
      // On its side, clear of the trigger, with the arrow in the gap between them.
      const arrow = a!;
      if (side === "top") expect([p.y + p.height <= arrow.y + 0.5, arrow.y + arrow.height <= t.y + 0.5], id).toEqual([true, true]);
      if (side === "bottom") expect([arrow.y >= t.y + t.height - 0.5, arrow.y + arrow.height <= p.y + 0.5], id).toEqual([true, true]);
      if (side === "start") expect([p.x + p.width <= arrow.x + 0.5, arrow.x + arrow.width <= t.x + 0.5], id).toEqual([true, true]);
      if (side === "end") expect([arrow.x >= t.x + t.width - 0.5, arrow.x + arrow.width <= p.x + 0.5], id).toEqual([true, true]);
      // Lined up along the trigger's edge: across for top/bottom, down for the sides.
      const across = side === "top" || side === "bottom";
      const [ps, pl, ts, tl] = across ? [p.x, p.width, t.x, t.width] : [p.y, p.height, t.y, t.height];
      const want = align === "start" ? ts : align === "end" ? ts + tl - pl : ts + tl / 2 - pl / 2;
      expect(Math.abs(ps - want), id).toBeLessThan(2);
      const [ac, tc] = across ? [arrow.x + arrow.width / 2, t.x + t.width / 2] : [arrow.y + arrow.height / 2, t.y + t.height / 2];
      expect(Math.abs(ac - tc), id).toBeLessThan(2);
      await closeDemo(page, id);
    }
  }
});

test("it grows from the arrow's tip: mid-entrance the arrow already points at the trigger, and it slides in from the trigger's side", async ({ page }) => {
  // Firefox writes the origin's z back too (" 0px").
  const origins = { "bottom-start": /^[\d.]+px top( 0px)?$/, "top-end": /^[\d.]+px bottom( 0px)?$/, "end-center": /^left [\d.]+px( 0px)?$/, "start-end": /^right [\d.]+px( 0px)?$/ };
  for (const [id, origin] of Object.entries(origins)) {
    await centre(page, `pp-${id}`);
    await stretch(page);
    await page.getByTestId(`pp-${id}`).click();
    expect(await seek(page, 0.1, `[data-testid=pp-${id}-panel]`), id).toBeGreaterThan(0);
    const panel = page.getByTestId(`pp-${id}-panel`);
    const t = (await page.getByTestId(`pp-${id}`).boundingBox())!;
    const a = (await panel.locator(".popover-arrow").boundingBox())!;
    const s = await panel.evaluate((el) => ({ origin: el.style.transformOrigin, scale: Number(getComputedStyle(el).scale), translate: getComputedStyle(el).translate }));
    await release(page);
    expect(s.origin, id).toMatch(origin);
    expect(s.scale, id).toBeLessThan(0.995);
    const across = id.startsWith("top") || id.startsWith("bottom");
    const [ac, tc] = across ? [a.x + a.width / 2, t.x + t.width / 2] : [a.y + a.height / 2, t.y + t.height / 2];
    expect(Math.abs(ac - tc), id).toBeLessThan(2);
    // The travel is along the side only: up or down for top/bottom, sideways for the sides.
    const [tx, ty = "0px"] = s.translate.split(" ");
    expect(across ? parseFloat(tx) : parseFloat(ty), `${id} ${s.translate}`).toBe(0);
    await closeDemo(page, id);
  }
});

test("with no room on its side it flips to the other: top to bottom near the top edge, end to start near the right edge (the last column)", async ({ page }) => {
  await centre(page, "pp-top-center", "start");
  let { panel, t, p, a } = await openDemo(page, "top-center");
  expect(t.y).toBeLessThan(60);
  expect(await panel.getAttribute("data-side")).toBe("bottom");
  expect(p.y).toBeGreaterThan(t.y + t.height);
  expect(a!.y + a!.height).toBeLessThanOrEqual(p.y + 0.5);
  expect(Math.abs(a!.x + a!.width / 2 - (t.x + t.width / 2))).toBeLessThan(2);
  await closeDemo(page, "top-center");

  await page.setViewportSize({ width: 860, height: 720 });
  await centre(page, "pp-end-end");
  ({ panel, t, p, a } = await openDemo(page, "end-end"));
  expect(860 - (t.x + t.width)).toBeLessThan(p.width + 20); // no room on the right
  expect(await panel.getAttribute("data-side")).toBe("left");
  expect(p.x + p.width).toBeLessThanOrEqual(t.x);
  expect(a!.x).toBeGreaterThanOrEqual(p.x + p.width - 0.5);
  // Kept 8px inside the viewport either way.
  expect(p.x).toBeGreaterThanOrEqual(8 - 0.5);
  await closeDemo(page, "end-end");
});

test("right to left: the end side is the left one", async ({ page }) => {
  await centre(page, "pp-rtl");
  await page.getByTestId("pp-rtl").click();
  await expect.poll(() => isOpen(page, "pp-rtl-panel")).toBe(true);
  await settled(page);
  const panel = page.getByTestId("pp-rtl-panel");
  const t = (await page.getByTestId("pp-rtl").boundingBox())!, p = (await panel.boundingBox())!, a = (await panel.locator(".popover-arrow").boundingBox())!;
  expect(await panel.getAttribute("data-side")).toBe("left");
  expect(p.x + p.width).toBeLessThanOrEqual(t.x);
  expect(Math.abs(a.y + a.height / 2 - (t.y + t.height / 2))).toBeLessThan(2);
  expect(Math.abs(p.y + p.height / 2 - (t.y + t.height / 2))).toBeLessThan(2);
});

test("without the arrow it sits nearer the trigger and grows from the trigger's corner", async ({ page }) => {
  await centre(page, "pp-bottom-start");
  const on = await openDemo(page, "bottom-start");
  await closeDemo(page, "bottom-start");
  await page.getByTestId("pp-arrow").uncheck();
  const off = await openDemo(page, "bottom-start");
  expect(off.a).toBeNull();
  expect(await off.panel.getAttribute("data-arrow")).toBeNull();
  expect(await off.panel.evaluate((el) => el.style.transformOrigin)).toMatch(/^left top( 0px)?$/);
  const gap = (x: { t: { y: number; height: number }; p: { y: number } }) => x.p.y - (x.t.y + x.t.height);
  expect(Math.abs(gap(on) - gap(off) - 6)).toBeLessThan(1); // the arrow's 6px; Firefox lays the panel out on a 1/60px grid
  expect(Math.abs(off.p.x - off.t.x)).toBeLessThan(2);
});

test("on a phone a side popover is still the bottom sheet, without its arrow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await centre(page, "pp-end-center");
  await page.getByTestId("pp-end-center").click();
  await expect.poll(() => isOpen(page, "pp-end-center-panel")).toBe(true);
  await settled(page);
  const panel = page.getByTestId("pp-end-center-panel");
  const p = (await panel.boundingBox())!;
  expect(Math.round(p.width)).toBe(390);
  expect(Math.abs(p.y + p.height - 760)).toBeLessThan(1);
  await expect(panel.locator(".popover-arrow")).toBeHidden();
});
