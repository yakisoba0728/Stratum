import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#menu");
  await page.evaluate(() => document.fonts.ready);
});

const isOpen = (page: Page, testId: string) => page.getByTestId(testId).evaluate((el) => el.matches(":popover-open"));
/** Records a computed style of the first match every frame while `act` runs and for `ms` after it: samples mid-animation without timing races. */
async function record<T = number>(page: Page, selector: string, read: string, ms: number, act: () => Promise<unknown>) {
  const key = Math.random().toString(36).slice(2);
  const done = page.evaluate(
    ([sel, src, key]) =>
      new Promise<unknown[]>((resolve) => {
        const fn = new Function("el", `return ${src}`) as (el: Element) => unknown;
        const out: unknown[] = [];
        // Runs until `ms` after `act` has finished (set below): a busy machine can take long to deliver the input.
        const w = window as unknown as { __rec?: Record<string, number> };
        (w.__rec ??= {})[key as string] ??= Infinity;
        const tick = () => {
          const el = document.querySelector(sel as string);
          if (el) out.push(fn(el));
          if (performance.now() < w.__rec![key as string]) requestAnimationFrame(tick);
          else resolve(out);
        };
        tick();
      }),
    [selector, read, key] as const,
  );
  await act();
  await page.evaluate(([k, ms]) => void ((window as unknown as { __rec: Record<string, number> }).__rec[k] = performance.now() + ms), [key, ms] as const);
  return (await done) as T[];
}
const opacity = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));

test("a real click opens the menu below, and clicking its trigger again closes it", async ({ page }) => {
  const trigger = page.getByTestId("row-0");
  await trigger.click();
  await expect.poll(() => isOpen(page, "row-menu-0")).toBe(true);
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  // Measure the resting position: the panel rises 6px into place while it opens.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  const t = (await trigger.boundingBox())!;
  const m = (await page.getByTestId("row-menu-0").boundingBox())!;
  expect(m.y).toBeGreaterThan(t.y + t.height - 1);
  expect(await page.getByTestId("row-menu-0").evaluate((el) => el.style.transformOrigin)).toMatch(/^right top( 0px)?$/);
  // align="end": the right edges line up.
  expect(Math.abs(m.x + m.width - (t.x + t.width))).toBeLessThan(2);
  await page.waitForTimeout(400);
  await trigger.click();
  await expect.poll(() => isOpen(page, "row-menu-0")).toBe(false);
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

const mid = (o: number) => o > 0.02 && o < 0.98;
/** Reads the closing panel at points through its exit (the ease-in fade is still near 1 before halfway). */
async function exit<T>(page: Page, selector: string, read: () => Promise<T>) {
  const out: T[] = [];
  for (const at of [0.5, 0.6, 0.7, 0.8, 0.9, 0.95]) {
    await seek(page, at, selector);
    out.push(await read());
  }
  return out;
}

test("the panel grows in mid-flight and rows stagger in", async ({ page }) => {
  const panelSel = "[data-testid=row-menu-0]", rowSel = "[data-testid=row-menu-0] [role=menuitem]:last-of-type";
  await stretch(page);
  await page.getByTestId("row-0").click();
  const s = await scrub(page, panelSel, 12, () => Promise.all([opacity(page, panelSel), opacity(page, rowSel)]));
  await release(page);
  expect(s.some(([panel]) => mid(panel)), JSON.stringify(s)).toBe(true);
  expect(s.some(([, row]) => mid(row)), JSON.stringify(s)).toBe(true);
  await settled(page);
  expect(await opacity(page, panelSel)).toBe(1);
  expect(await opacity(page, rowSel)).toBe(1);
});

test("reopening during the close fade doesn't blink the rows @cross", async ({ page }) => {
  const trigger = page.getByTestId("row-1");
  await trigger.click();
  await page.waitForTimeout(500);
  // Slowed down, so "30ms into the fade" stays early in it even when a busy machine delays the second click.
  await slow(page);
  const before = await opacity(page, "[data-testid=row-menu-1] .menu-item:nth-of-type(3)");
  // Every frame: is the panel still on screen, and how opaque are it and a row? Close, then reopen mid-fade, with real clicks.
  const read = "[getComputedStyle(el).display, Number(getComputedStyle(el.querySelector('.menu-item:nth-of-type(3)')).opacity), Number(getComputedStyle(el).opacity)]";
  const samples = await record<[string, number, number]>(page, "[data-testid=row-menu-1]", read, 500, async () => {
    await trigger.click();
    await page.waitForTimeout(30);
    await trigger.click();
  });
  expect(await isOpen(page, "row-menu-1")).toBe(true);
  // The panel stays up through the reopen in every engine (WebKit and Firefox: held by the component), the rows never
  // dip, and the panel turns around rather than restarting its entrance from 0.
  for (const [display, row, panel] of samples) {
    expect(display).not.toBe("none");
    expect(row).toBeGreaterThanOrEqual(before - 0.001);
    expect(panel).toBeGreaterThan(0.5);
  }
});

/** Ten times slower (CSS and the JS that reads the tokens), so mid-exit frames can be sampled in every engine. */
const slow = (page: Page) =>
  page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty("--dur-fast", "1200ms");
    s.setProperty("--dur", "1800ms");
    s.setProperty("--dur-slow", "3200ms");
  });

test("closing fades the panel out through mid values in every engine; focus is back at once", async ({ page }) => {
  const trigger = page.getByTestId("sort");
  await trigger.click();
  await settled(page);
  await stretch(page);
  await page.keyboard.press("Escape");
  const frames = await exit(page, "[data-testid=sort-menu]", () =>
    page.getByTestId("sort-menu").evaluate((el) => (getComputedStyle(el).display === "none" ? -1 : Number(getComputedStyle(el).opacity))));
  await expect(trigger).toBeFocused(); // while the panel is still fading
  await release(page);
  expect(frames.filter((o) => o > 0.05 && o < 0.95).length, JSON.stringify(frames)).toBeGreaterThan(3);
  expect(await isOpen(page, "sort-menu")).toBe(false);
});

test("the panel keeps its size and place while it fades out", async ({ page }) => {
  const trigger = page.getByTestId("sort");
  await trigger.click();
  await settled(page);
  const menu = page.getByTestId("sort-menu");
  const read = () => menu.evaluate((el: HTMLElement) => (getComputedStyle(el).display === "none" ? null : [el.offsetWidth, el.offsetHeight, el.offsetLeft, el.offsetTop]));
  const before = await read();
  await stretch(page);
  await page.keyboard.press("Escape");
  const frames = await exit(page, "[data-testid=sort-menu]", read);
  await release(page);
  for (const f of frames) expect(f).toEqual(before);
  // Gone once the exit is over (WebKit and Firefox: the component's hold ends on a timer of the stretched length).
  await expect.poll(() => read(), { timeout: 8000 }).toBeNull();
});

test("switching from one menu to another opens the second and closes the first", async ({ page }) => {
  await page.getByTestId("sort").click();
  await expect.poll(() => isOpen(page, "sort-menu")).toBe(true);
  await page.getByTestId("row-0").click();
  await expect.poll(() => isOpen(page, "row-menu-0")).toBe(true);
  expect(await isOpen(page, "sort-menu")).toBe(false);
  await expect(page.getByTestId("sort")).toHaveAttribute("aria-expanded", "false");
  await page.getByTestId("export").click();
  await expect.poll(() => isOpen(page, "export-menu")).toBe(true);
  expect(await isOpen(page, "row-menu-0")).toBe(false);
  // Focus ends up in the menu that is open, not back on an earlier trigger.
  await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[popover]")?.getAttribute("data-testid"))).toBe("export-menu");
});

test("a menu near the bottom edge opens upward from its bottom corner", async ({ page }) => {
  const trigger = page.getByTestId("lang");
  await trigger.click();
  const menu = page.getByTestId("lang-menu");
  await expect.poll(() => isOpen(page, "lang-menu")).toBe(true);
  await settled(page);
  const t = (await trigger.boundingBox())!;
  const m = (await menu.boundingBox())!;
  expect(m.y + m.height).toBeLessThanOrEqual(t.y + 1);
  expect(await menu.getAttribute("data-side")).toBe("above");
  expect(await menu.evaluate((el) => el.style.transformOrigin)).toMatch(/^right bottom( 0px)?$/);
  const vh = page.viewportSize()!.height;
  expect(await menu.evaluate((el) => parseFloat(el.style.maxHeight))).toBeLessThanOrEqual(vh);
});

test("keyboard: arrows open and move, wrap, skip disabled, Escape returns focus @cross", async ({ page }) => {
  const trigger = page.getByTestId("row-2");
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "row-menu-2")).toBe(true);
  const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim());
  await expect.poll(focused).toBe("편집⌘E");
  await expect(page.locator("[data-testid=row-menu-2] .menu-hl")).toHaveAttribute("data-kbd", "");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  expect(await focused()).toBe("공유");
  await page.keyboard.press("ArrowDown"); // 보관 is disabled in this row: skipped
  expect(await focused()).toBe("삭제⌫");
  await page.keyboard.press("ArrowDown"); // wraps
  expect(await focused()).toBe("편집⌘E");
  await page.keyboard.press("End");
  expect(await focused()).toBe("삭제⌫");
  await page.keyboard.press("Home");
  expect(await focused()).toBe("편집⌘E");
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "row-menu-2")).toBe(false);
  await expect(trigger).toBeFocused();
  // ArrowUp opens on the last item.
  await page.keyboard.press("ArrowUp");
  await expect.poll(focused).toBe("삭제⌫");
  await page.keyboard.press("Tab");
  await expect.poll(() => isOpen(page, "row-menu-2")).toBe(false);
});

test("picking blinks the highlight, then closes, returns focus and runs onSelect", async ({ page }) => {
  const trigger = page.getByTestId("row-0");
  await trigger.click();
  await settled(page);
  await stretch(page); // the blink and the close after it take their stretched time
  await page.getByRole("menuitem", { name: "복제" }).click();
  // The blink plays while the menu is still up; only then does it close.
  expect(await page.getByTestId("row-menu-0").evaluate((el) => [el.matches(":popover-open"), el.querySelector(".menu-hl")!.classList.contains("menu-hl-flash")])).toEqual([true, true]);
  await release(page);
  await expect.poll(() => isOpen(page, "row-menu-0"), { timeout: 8000 }).toBe(false);
  await expect(trigger).toBeFocused();
  await expect(page.getByTestId("log")).toHaveText("복제 → 분기 보고서.pdf");
});

test("the highlight glides between rows under the pointer", async ({ page }) => {
  await page.getByTestId("row-0").click();
  await settled(page);
  const a = (await page.getByRole("menuitem", { name: "편집" }).boundingBox())!;
  const b = (await page.getByRole("menuitem", { name: "공유" }).boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + a.height / 2);
  await settled(page);
  const hl = "[data-testid=row-menu-0] .menu-hl";
  const y = () => page.locator(hl).evaluate((el) => parseFloat(getComputedStyle(el).translate.split(" ")[1] ?? "0"));
  const from = await y();
  await stretch(page);
  await page.mouse.move(b.x + 20, b.y + b.height / 2);
  const ys = await scrub(page, hl, 12, y);
  await release(page);
  const to = await y();
  expect(to).toBeGreaterThan(from + 40);
  expect(ys.some((y) => y > from + 4 && y < to - 4), JSON.stringify(ys)).toBe(true);
});

test("radio: the tick moves to the pick and the trigger shows it", async ({ page }) => {
  const trigger = page.getByTestId("sort");
  await trigger.click();
  await expect(page.getByRole("menuitemradio", { name: "최근 수정순" })).toHaveAttribute("aria-checked", "true");
  await page.waitForTimeout(400);
  await page.getByRole("menuitemradio", { name: "이름순" }).click();
  await expect(page.locator("[role=menuitemradio]", { hasText: "이름순" })).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => isOpen(page, "sort-menu")).toBe(false);
  await expect(trigger).toContainText("이름순");
  // Reopening starts on the checked item.
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent?.trim())).toBe("이름순");
});

test("typeahead jumps to the item starting with the typed letters", async ({ page }) => {
  await page.getByTestId("lang").focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "lang-menu")).toBe(true);
  await page.keyboard.press("e");
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent?.trim())).toBe("English");
  await page.keyboard.press("Escape");
  await page.getByTestId("export").focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "export-menu")).toBe(true);
  await page.keyboard.type("pn");
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent?.trim())).toBe("PNG 이미지");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("log")).toHaveText("내보내기 → PNG");
});

test("the trigger chevron turns while open", async ({ page }) => {
  await page.getByTestId("export").click();
  await settled(page);
  expect(await page.locator("[data-testid=export] .menu-chevron").evaluate((el) => getComputedStyle(el).rotate)).toBe("180deg");
});

test("on a phone it is a bottom sheet with 48px rows", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.getByTestId("row-0").click();
  await settled(page);
  const m = (await page.getByTestId("row-menu-0").boundingBox())!;
  expect(Math.round(m.width)).toBe(390);
  expect(Math.round(m.y + m.height)).toBe(760);
  expect(Math.round((await page.getByRole("menuitem", { name: "편집" }).boundingBox())!.height)).toBe(48);
});

test("reduced motion: fades only, no travel or scale, picks close at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("row-0").click();
  await page.waitForTimeout(30);
  const s = await page.getByTestId("row-menu-0").evaluate((el) => ({ scale: getComputedStyle(el).scale, translate: getComputedStyle(el).translate }));
  expect(s.scale).toMatch(/^(1|none)$/);
  expect(s.translate).toMatch(/^(0px|none|0px 0px)$/);
  await page.getByRole("menuitem", { name: "편집" }).click();
  await expect.poll(() => isOpen(page, "row-menu-0")).toBe(false);
});

test("no axe violations with a menu open @chromium", async ({ page }) => {
  await page.getByTestId("sort").click();
  await settled(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test("defaultOpen (mounted under StrictMode) opens once with the first row current", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.getByTestId("mount-open").click();
  await expect.poll(() => isOpen(page, "default-open")).toBe(true);
  await expect(page.getByRole("menuitem", { name: "모두 읽음으로 표시" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "default-open")).toBe(false);
  // Opened by mounting, not from its trigger: Chromium and Firefox hand focus back to where it was before; WebKit
  // drops it and the trigger takes it. Either way it isn't lost.
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toMatch(/^(mount-open|default-open-trigger)$/);
  expect(errors).toEqual([]);
});
