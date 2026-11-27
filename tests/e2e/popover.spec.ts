import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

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
  await stretch(page);
  await page.keyboard.press("Escape");
  // Points through the exit: the ease-out backdrop lifts early, the ease-in sheet travels late. Few of them: where the
  // exit is held in JS (WebKit, Firefox) a real-time timer ends it.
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
