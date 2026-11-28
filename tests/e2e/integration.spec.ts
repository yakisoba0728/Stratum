import { test, expect, type Locator, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Cross-component rules on one composite screen (playground/pages/integration.tsx): overlays stacked on each other,
// toasts over a real modal Dialog, Escape order, themes and reduced motion across the page, and the user-reported
// regressions re-checked where several components meet. Real input throughout; motion is frozen and read at chosen
// moments (seek/scrub) where it can be, sampled every frame where it cannot.
test.describe.configure({ timeout: 60_000 });

let TAB = "Tab";
test.beforeEach(async ({ page, browserName }) => {
  // WebKit follows the macOS default: Tab skips buttons, Option+Tab reaches them.
  TAB = browserName === "webkit" ? "Alt+Tab" : "Tab";
  // Other agents edit files meanwhile: cut the HMR socket so nothing reloads the page (and its toast clocks) mid-test.
  await page.routeWebSocket(/./, () => {});
  await page.goto("/#integration");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("heading", { name: "통합 시나리오" })).toBeVisible();
});

// ---- helpers ---------------------------------------------------------------------------------------------------------

/** A real click at the element's centre, never retried (a retried click could fire a toast button twice). */
async function press(page: Page, testId: string) {
  const b = (await page.getByTestId(testId).boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const isOpen = (page: Page, testId: string) => page.getByTestId(testId).evaluate((el) => el.matches(":popover-open"));
const tipShown = (page: Page) => page.evaluate(() => !!document.getElementById("st-tooltip")?.matches(":popover-open"));
const dialogOpen = (page: Page, testId: string) => page.getByTestId(testId).evaluate((d) => (d as HTMLDialogElement).open);
const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? document.activeElement?.textContent?.trim() ?? null);
const settle = (page: Page) => page.waitForTimeout(700);
/** Every motion token ten times slower (CSS and the JS that reads them), so mid-flight states show in every engine. */
const slow = (page: Page) =>
  page.evaluate(() => {
    const s = document.documentElement.style;
    for (const [k, v] of [["--dur-fast", 120], ["--dur", 180], ["--dur-slow", 320]] as const) s.setProperty(k, `${v * 10}ms`);
  });

/** Evaluates `read` (an expression of `el`) on the first match of `selector` every frame while `act` runs and for `ms` after it. */
async function frames<T>(page: Page, selector: string, read: string, ms: number, act: () => Promise<unknown>) {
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

/**
 * `read` (an expression of `el`, the first match of `selector`) before `act`, then at the start, quarters and end of
 * whatever `act` set moving under `scope` (frozen there, with the tokens stretched, so any host speed shows each moment)
 * and once released. Nothing moving at all is fine: every read is then the end state.
 */
async function moments<T>(page: Page, selector: string, read: string, act: () => Promise<unknown>, scope = selector) {
  const get = () => page.evaluate(([sel, src]) => {
    const el = document.querySelector(sel);
    return el ? [(new Function("el", `return ${src}`) as (el: Element) => unknown)(el)] : [];
  }, [selector, read] as const);
  const out = await get();
  await stretch(page);
  await act();
  for (const at of [0, 0.25, 0.5, 0.75, 1]) {
    await seek(page, at, scope);
    out.push(...(await get()));
  }
  await release(page);
  out.push(...(await get()));
  return out as T[];
}

// Toast lives, by message: when each card was first shown, the keyframes of every card element that showed it (a host
// that moves into or out of a modal makes new elements), when it started leaving, and pointer time over the stack.
type Life = { born: number; left?: number; kf: Keyframe[][][]; restTop: number };
type W = { __life: Record<string, Life>; __hover: { in: number; out?: number }[]; __seen: WeakSet<Element> };
const trackToasts = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as W;
    w.__life = {};
    w.__hover = [];
    w.__seen = new WeakSet();
    new MutationObserver(() => {
      const now = performance.now();
      for (const c of document.querySelectorAll<HTMLElement>(".toast")) {
        const text = c.querySelector(".toast-message")!.textContent!;
        const host = c.parentElement!.getBoundingClientRect();
        const l = (w.__life[text] ??= { born: now, kf: [], restTop: host.bottom - c.offsetHeight });
        if (!w.__seen.has(c)) {
          w.__seen.add(c);
          l.kf.push(c.getAnimations().map((a) => (a.effect as KeyframeEffect).getKeyframes()));
        }
        if (c.hasAttribute("data-leaving")) l.left ??= now;
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-leaving"] });
    document.addEventListener("pointerover", (e) => {
      const inside = !!(e.target as Element).closest(".toaster");
      const last = w.__hover.at(-1);
      if (inside && (!last || last.out !== undefined)) w.__hover.push({ in: performance.now() });
      if (!inside && last && last.out === undefined) last.out = performance.now();
    });
  });
const life = (page: Page, text: string) => page.evaluate((t) => (window as unknown as W).__life[t], text);
/** How long a toast's clock ran: shown → leaving, minus the time the pointer was over the stack. */
const unpaused = (page: Page, text: string) =>
  page.evaluate((t) => {
    const w = window as unknown as W;
    const l = w.__life[t];
    const held = w.__hover.reduce((s, h) => s + Math.max(0, Math.min(h.out ?? l.left!, l.left!) - Math.max(h.in, l.born)), 0);
    return l.left! - l.born - held;
  }, text);
const card = (page: Page, text: string) => page.locator(".toast:not([data-leaving])", { hasText: text });
const live = (page: Page) => page.locator(".toast:not([data-leaving])");

/** Text colour, effective background (composited up the tree) and their contrast ratio, for each selector's first match. */
const colours = (page: Page, selectors: string[]) =>
  page.evaluate((sels) => {
    const parse = (c: string) => {
      const n = (c.match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number);
      return c.startsWith("color(") ? [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1] : [n[0], n[1], n[2], n[3] ?? 1];
    };
    const over = (top: number[], under: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
    const lum = (c: number[]) => {
      const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return sels.map((sel) => {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) return { sel, missing: true, color: "", bg: "", ratio: 0 };
      const layers: number[][] = [];
      for (let n: HTMLElement | null = el; n; n = n.parentElement) {
        const c = parse(getComputedStyle(n).backgroundColor);
        if (c[3] > 0) layers.push(c);
        if (c[3] >= 1) break;
      }
      const bg = layers.reduceRight((acc, l) => over(l, acc), [255, 255, 255, 1]);
      const fg = over(parse(getComputedStyle(el).color), bg);
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      return { sel, missing: false, color: getComputedStyle(el).color, bg: bg.map(Math.round).join(","), ratio: (a + 0.05) / (b + 0.05) };
    });
  }, selectors);

const axe = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);

// ---- toasts over a real modal Dialog --------------------------------------------------------------------------------

test("a toast fired inside an open Dialog shows above it and is clickable, then returns to the page with its clock intact", async ({ page }) => {
  await trackToasts(page);
  await press(page, "refresh");
  await settled(page);
  await press(page, "open-settings");
  const d = page.getByRole("dialog", { name: "프로젝트 설정" });
  await expect(d).toBeVisible();
  // The host moved into the modal (outside it the page is inert and covered); the earlier toast came along, unreplayed.
  await expect(page.locator("dialog[open] .toaster")).toHaveCount(1);
  await expect(card(page, "목록을 새로 고쳤습니다.")).toBeVisible();
  const moved = (await life(page, "목록을 새로 고쳤습니다.")).kf;
  expect(moved.length).toBe(2);
  expect(moved[1].flat().some((k) => String(k.transform ?? "").startsWith("translateY"))).toBe(false);

  await settled(page);
  await press(page, "dialog-copy");
  const fresh = card(page, "공유 링크를 복사했습니다.");
  await expect(fresh).toBeVisible();
  await settled(page);
  // Hit-testing at the card's centre finds the card: it paints above the panel and its backdrop.
  const box = (await fresh.boundingBox())!;
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest(".toast"), [box.x + box.width / 2, box.y + box.height / 2])).toBe(true);
  await fresh.getByRole("button", { name: "열기" }).click();
  await expect(card(page, "새 탭에서 열었습니다.")).toBeVisible();
  // Pressing a toast is not a backdrop click: the dialog stays.
  expect(await dialogOpen(page, "settings-dialog")).toBe(true);
  await press(page, "dialog-toast");
  await expect(card(page, "임시 저장했습니다.")).toBeVisible();

  // Close (Escape, pointer still over the stack): the host goes back to the page; nothing disappears or re-enters.
  await page.keyboard.press("Escape");
  await expect.poll(() => dialogOpen(page, "settings-dialog")).toBe(false);
  await expect(page.locator("body > .toaster")).toHaveCount(1);
  await expect(card(page, "임시 저장했습니다.")).toBeVisible();
  const back = (await life(page, "임시 저장했습니다.")).kf;
  expect(back.length).toBe(2);
  expect(back[1].flat().some((k) => String(k.transform ?? "").startsWith("translateY"))).toBe(false);
  await page.mouse.move(5, 5);

  // The first toast kept its own clock through both moves: older than the rest, it leaves alone after ~5s unpaused.
  await expect(card(page, "목록을 새로 고쳤습니다.")).toHaveCount(0, { timeout: 9000 });
  await expect(card(page, "임시 저장했습니다.")).toHaveCount(1);
  const ran = await unpaused(page, "목록을 새로 고쳤습니다.");
  expect(ran).toBeGreaterThan(4700);
  expect(ran).toBeLessThan(5600);
  // And the one fired inside the dialog, the newest, ran its own 5s across the move back to the page.
  await expect(live(page)).toHaveCount(0, { timeout: 9000 });
  const inside = await unpaused(page, "임시 저장했습니다.");
  expect(inside).toBeGreaterThan(4700);
  expect(inside).toBeLessThan(5600);
});

// ---- menu → dialog → focus ------------------------------------------------------------------------------------------

test("a Menu item that opens a Dialog: focus lands inside, and returns to the menu trigger on close", async ({ page }) => {
  const trigger = page.getByTestId("project-more");
  // Pointer.
  await trigger.click();
  await expect.poll(() => isOpen(page, "project-menu")).toBe(true);
  await settled(page);
  await page.getByRole("menuitem", { name: "프로젝트 삭제" }).click();
  const confirm = page.getByRole("alertdialog", { name: "프로젝트를 삭제할까요?" });
  await expect(confirm).toBeVisible();
  expect(await isOpen(page, "project-menu")).toBe(false);
  await expect(confirm.getByRole("button", { name: "취소" })).toBeFocused();
  await settle(page);
  await confirm.getByRole("button", { name: "취소" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");

  // Keyboard: ArrowDown opens on the first item, Enter picks it, focus goes to the dialog's marked field.
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "project-menu")).toBe(true);
  await expect.poll(() => focused(page)).toBe("프로젝트 설정");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "프로젝트 설정" })).toBeVisible();
  await expect(page.getByLabel("프로젝트 이름")).toBeFocused();
  await settle(page);
  await page.keyboard.press("Escape");
  await expect.poll(() => dialogOpen(page, "settings-dialog")).toBe(false);
  await expect(trigger).toBeFocused();
  // Saving from the dialog also closes it and returns focus, with a toast.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("프로젝트 이름")).toBeFocused();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("가을 캠페인");
  await page.keyboard.press("Enter");
  await expect.poll(() => dialogOpen(page, "settings-dialog")).toBe(false);
  await expect(page.getByTestId("project-name")).toHaveText("가을 캠페인");
  await expect(card(page, "프로젝트 설정을 저장했습니다.")).toBeVisible();
  await expect(trigger).toBeFocused();
});

// ---- Escape order ---------------------------------------------------------------------------------------------------

test("Escape closes one layer per press: tooltip, then popover or menu, then the dialog @cross", async ({ page }) => {
  // Popover with a tooltip inside.
  await page.getByTestId("open-settings").focus();
  await page.keyboard.press(TAB);
  await expect(page.getByTestId("view")).toBeFocused();
  await expect.poll(() => tipShown(page)).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => tipShown(page)).toBe(false);
  await page.keyboard.press("Enter");
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  await expect(page.getByRole("checkbox", { name: "역할" })).toBeFocused();
  for (let i = 0; i < 5; i++) await page.keyboard.press(TAB);
  await expect(page.getByTestId("reset-view")).toBeFocused();
  await expect.poll(() => tipShown(page)).toBe(true);
  await expect(page.locator("#st-tooltip")).toContainText("기본값으로 되돌리기");
  await page.keyboard.press("Escape");
  await expect.poll(() => tipShown(page)).toBe(false);
  await page.waitForTimeout(100);
  expect(await isOpen(page, "view-popover")).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "view-popover")).toBe(false);
  await expect(page.getByTestId("view")).toBeFocused();
  await page.waitForTimeout(150);
  expect(await tipShown(page)).toBe(false); // returned focus doesn't pop the trigger's tooltip

  // Dialog with a menu and a tooltip inside.
  await page.keyboard.press(`Shift+${TAB}`);
  await expect(page.getByTestId("open-settings")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("프로젝트 이름")).toBeFocused();
  await settle(page);
  await page.keyboard.press(TAB);
  await expect(page.getByTestId("visibility")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => isOpen(page, "visibility-menu")).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "visibility-menu")).toBe(false);
  await page.waitForTimeout(100);
  expect(await dialogOpen(page, "settings-dialog")).toBe(true);
  await expect(page.getByTestId("visibility")).toBeFocused();
  await page.keyboard.press(TAB);
  await expect(page.getByTestId("dialog-copy")).toBeFocused();
  await expect.poll(() => tipShown(page)).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => tipShown(page)).toBe(false);
  await page.waitForTimeout(100);
  expect(await dialogOpen(page, "settings-dialog")).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => dialogOpen(page, "settings-dialog")).toBe(false);
  await expect(page.getByTestId("open-settings")).toBeFocused();
  await page.waitForTimeout(150);
  expect(await tipShown(page)).toBe(false);
});

test("a tooltip shown only by hover lets Escape through: one press closes the dialog under it @cross", async ({ page }) => {
  await press(page, "open-settings");
  await expect.poll(() => dialogOpen(page, "settings-dialog")).toBe(true);
  await settle(page);
  const b = (await page.getByTestId("dialog-copy").boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
  await expect.poll(() => tipShown(page), { timeout: 1500 }).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => dialogOpen(page, "settings-dialog")).toBe(false);
  expect(await tipShown(page)).toBe(false);
});

// ---- nesting: placement and stacking --------------------------------------------------------------------------------

test("a Tooltip inside an open Popover sits beside its anchor, paints above the panel and leaves it open", async ({ page }) => {
  await page.getByTestId("view").click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  await settled(page);
  const anchor = (await page.getByTestId("reset-view").boundingBox())!;
  await page.mouse.move(anchor.x + anchor.width / 2, anchor.y + anchor.height / 2);
  await expect.poll(() => tipShown(page), { timeout: 2000 }).toBe(true);
  await settled(page);
  expect(await isOpen(page, "view-popover")).toBe(true);
  const tip = page.locator("#st-tooltip");
  await expect(tip).toContainText("기본값으로 되돌리기");
  // placement="bottom" fits below the footer: under the anchor, centred on it.
  const t = (await tip.boundingBox())!;
  expect(await tip.getAttribute("data-side")).toBe("bottom");
  expect(t.y).toBeGreaterThanOrEqual(anchor.y + anchor.height);
  expect(Math.abs(t.x + t.width / 2 - (anchor.x + anchor.width / 2))).toBeLessThan(2);
  // Stacking: with hit-testing turned on for a moment, the topmost element where the bubble overlaps the panel is the bubble.
  const p = (await page.getByTestId("view-popover").boundingBox())!;
  const y = Math.max(t.y + 2, Math.min(t.y + t.height - 2, p.y + p.height - 2));
  const top = await page.evaluate(([x, y]) => {
    const el = document.getElementById("st-tooltip")!;
    el.style.pointerEvents = "auto";
    const hit = document.elementFromPoint(x, y);
    el.style.pointerEvents = "";
    return hit?.closest(".tooltip, .popover")?.className;
  }, [t.x + t.width / 2, y]);
  expect(top).toContain("tooltip");
  // The panel's own controls still answer while the bubble is up.
  await page.getByRole("checkbox", { name: "이메일" }).click();
  await expect(page.getByRole("columnheader", { name: "이메일" })).toHaveCount(0);
  expect(await isOpen(page, "view-popover")).toBe(true);
});

test("a Menu inside a Dialog opens below its trigger, above the panel and unclipped; a pick keeps the dialog", async ({ page }) => {
  await press(page, "open-settings");
  await settle(page);
  const trigger = page.getByTestId("visibility");
  await trigger.click();
  await expect.poll(() => isOpen(page, "visibility-menu")).toBe(true);
  await settled(page);
  const tb = (await trigger.boundingBox())!;
  const m = (await page.getByTestId("visibility-menu").boundingBox())!;
  const vp = page.viewportSize()!;
  expect(m.y).toBeGreaterThanOrEqual(tb.y + tb.height - 1);
  expect(Math.abs(m.x - tb.x)).toBeLessThan(2);
  expect(m.y + m.height).toBeLessThanOrEqual(vp.height);
  // Every row is hit where it is drawn, including any part outside the dialog's clipped panel.
  for (const name of ["팀 전체", "나만", "링크가 있는 모든 사람"]) {
    const r = (await page.getByRole("menuitemradio", { name }).boundingBox())!;
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("[role=menuitemradio]")?.textContent, [r.x + r.width / 2, r.y + r.height / 2]);
    expect(hit).toBe(name);
  }
  // Escape (opened by a click, which WebKit doesn't focus) closes only the menu and hands focus to its trigger.
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "visibility-menu")).toBe(false);
  await expect(trigger).toBeFocused();
  expect(await dialogOpen(page, "settings-dialog")).toBe(true);
  await trigger.click();
  await expect.poll(() => isOpen(page, "visibility-menu")).toBe(true);
  await settled(page);
  await page.getByRole("menuitemradio", { name: "나만" }).click();
  await expect.poll(() => isOpen(page, "visibility-menu")).toBe(false);
  await expect(trigger).toContainText("나만");
  await expect(trigger).toBeFocused();
  expect(await dialogOpen(page, "settings-dialog")).toBe(true);
});

// ---- themes ---------------------------------------------------------------------------------------------------------

const TEXT = {
  tooltip: "#st-tooltip .tooltip-text",
  popoverTitle: "[data-testid=view-popover] .popover-title",
  popoverLabel: "[data-testid=view-popover] .choice-label",
  dialogTitle: "[data-testid=settings-dialog] .dialog-title",
  dialogText: "[data-testid=settings-dialog] .dialog-description",
  menuRow: "[data-testid=visibility-menu] .menu-item-label",
  toast: ".toast .toast-message",
  toastDanger: ".toast[data-tone=danger] .toast-message",
};
async function inBothThemes(page: Page, keys: (keyof typeof TEXT)[]) {
  const read = async (theme: "light" | "dark") => {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await settled(page); // colour transitions settle
    return colours(page, keys.map((k) => TEXT[k]));
  };
  const light = await read("light");
  const dark = await read("dark");
  const violations = await axe(page);
  const back = await read("light");
  return { light, dark, back, violations };
}

test("switching light ↔ dark with a popover and its tooltip open keeps every text readable", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.theme = "light"));
  await page.getByTestId("view").click();
  await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
  await settled(page);
  const a = (await page.getByTestId("reset-view").boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await expect.poll(() => tipShown(page), { timeout: 2000 }).toBe(true);
  const r = await inBothThemes(page, ["tooltip", "popoverTitle", "popoverLabel"]);
  expect(await isOpen(page, "view-popover")).toBe(true);
  expect(await tipShown(page)).toBe(true);
  for (const [i, l] of r.light.entries()) {
    const d = r.dark[i];
    expect(l.missing, l.sel).toBe(false);
    expect(l.ratio, `${l.sel} light`).toBeGreaterThanOrEqual(4.5);
    expect(d.ratio, `${d.sel} dark`).toBeGreaterThanOrEqual(4.5);
    expect(d.bg, `${d.sel} background follows the theme`).not.toBe(l.bg);
    expect(r.back[i].bg).toBe(l.bg);
  }
  expect(r.violations).toEqual([]);
});

test("switching light ↔ dark with a dialog, a menu in it and toasts open keeps every text readable", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.theme = "light"));
  await press(page, "open-settings");
  await settle(page);
  await press(page, "dialog-toast");
  await page.getByTestId("visibility").click();
  await expect.poll(() => isOpen(page, "visibility-menu")).toBe(true);
  await settled(page);
  const r = await inBothThemes(page, ["dialogTitle", "dialogText", "menuRow", "toast"]);
  expect(await isOpen(page, "visibility-menu")).toBe(true);
  for (const [i, l] of r.light.entries()) {
    const d = r.dark[i];
    expect(l.missing, l.sel).toBe(false);
    expect(l.ratio, `${l.sel} light`).toBeGreaterThanOrEqual(4.5);
    expect(d.ratio, `${d.sel} dark`).toBeGreaterThanOrEqual(4.5);
    expect(d.bg).not.toBe(l.bg);
    expect(d.color).not.toBe(l.color);
  }
  expect(r.violations).toEqual([]);
  // A danger toast over a danger confirm, in dark.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect.poll(() => dialogOpen(page, "settings-dialog")).toBe(false);
  await page.getByTestId("project-more").click();
  await settled(page);
  await page.getByRole("menuitem", { name: "프로젝트 삭제" }).click();
  await settle(page);
  await press(page, "remove-toast");
  const r2 = await inBothThemes(page, ["toastDanger"]);
  for (const c of [...r2.light, ...r2.dark]) expect(c.ratio, c.sel).toBeGreaterThanOrEqual(4.5);
  expect(r2.violations).toEqual([]);
});

// ---- reduced motion -------------------------------------------------------------------------------------------------

test("reduced motion: across the page, overlays, toasts, tabs and the selection bar only fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const RECT = "getComputedStyle(el).display === 'none' || Number(getComputedStyle(el).opacity) < 0.01 ? null : (() => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 2) / 2); })()";
  const still = (rects: (number[] | null)[], what: string) => {
    const shown = rects.filter((r): r is number[] => r !== null);
    expect(shown.length, `${what} was seen`).toBeGreaterThan(0);
    for (const r of shown) expect(r, what).toEqual(shown.at(-1));
  };
  const hover = async (testId: string) => {
    const b = (await page.getByTestId(testId).boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  };

  // The tooltip waits out its rest delay (a timer) before it shows; its fade is looked at once it has.
  still(await moments(page, "#st-tooltip", RECT, async () => { await hover("refresh"); await expect.poll(() => tipShown(page)).toBe(true); }), "tooltip");
  await page.mouse.move(5, 5);
  still(await moments(page, "[data-testid=view-popover]", RECT, () => page.getByTestId("view").click()), "popover");
  still(await moments(page, "[data-testid=project-menu]", RECT, () => page.getByTestId("project-more").click()), "menu");
  // The dialog and its title at the same moments.
  const opening = await moments<[number[] | null, number[] | null]>(page, "[data-testid=remove-dialog]", `[${RECT}, ((el) => el ? ${RECT} : null)(el.querySelector(".dialog-title"))]`, () => page.getByRole("menuitem", { name: "프로젝트 삭제" }).click());
  still(opening.map(([d]) => d), "dialog");
  still(opening.map(([, t]) => t), "dialog title");
  still(await moments(page, ".toast", RECT, () => press(page, "remove-toast")), "toast");
  still(await moments(page, ".toast", RECT, () => page.locator(".toast-close").click()), "leaving toast");
  still(await moments(page, "[data-testid=remove-dialog]", RECT, () => page.keyboard.press("Escape")), "closing dialog");
  await expect.poll(() => dialogOpen(page, "remove-dialog")).toBe(false);
  still(await moments(page, "[data-testid=project-frame] > [role=tabpanel]:nth-child(2)", RECT, () => page.getByRole("tab", { name: "일정" }).click(), "[data-testid=project-frame]"), "schedule panel");
  // The underline jumps: only its old and new spots are ever painted, nothing in between.
  const xs = await moments<number>(page, "[data-testid=project-tabs]", "parseFloat(getComputedStyle(el, '::after').translate) || 0", () => page.getByRole("tab", { name: /팀원/ }).click());
  expect(xs.at(-1)).not.toBe(xs[0]);
  expect(xs.every((x) => x === xs[0] || x === xs.at(-1))).toBe(true);
  still(await moments(page, "[data-testid=selbar]", RECT, () => page.getByRole("checkbox", { name: "이도윤 선택" }).click()), "selection bar");
  still(await moments(page, "[data-testid=selbar]", RECT, () => page.getByRole("checkbox", { name: "이도윤 선택" }).click()), "closing selection bar");
});

// ---- keyboard only and axe ------------------------------------------------------------------------------------------

test("keyboard only: Tab walks the page in reading order with no trap, the popover lets focus out, the modal keeps it", async ({ page }) => {
  await press(page, "refresh"); // a toast, so the stack is part of the walk
  // The pointer rests on the toast: that pauses it (as it would a reader's), so a slow walk can't outlast its 5 s.
  // Measured once it has landed: mid-rise its box is lower, and the card would rise out from under the pointer.
  await settled(page);
  const t = (await page.locator(".toaster .toast").first().boundingBox())!;
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  // Start from the top of the document.
  await page.getByRole("link").first().focus();
  const seen: { key: string; after: boolean }[] = [];
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press(TAB);
    const step = await page.evaluate(() => {
      const w = window as unknown as { __prev?: Element | null };
      const a = document.activeElement;
      const key = !a || a === document.body ? "BODY" : (a.closest(".toaster") ? "toast:" : "") + (a.getAttribute("data-testid") ?? a.getAttribute("aria-label") ?? (a.textContent!.trim().slice(0, 16) || a.tagName));
      const after = !w.__prev || !a || a === document.body || !!(w.__prev.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
      w.__prev = a;
      return { key, after };
    });
    seen.push(step);
    if (step.key === "BODY" || (i > 3 && step.key === seen[0].key)) break;
  }
  const keys = seen.map((s) => s.key);
  // In document order until it leaves the page; it does leave (or wrap): no trap.
  expect(seen.every((s) => s.after), keys.join(" | ")).toBe(true);
  expect(seen.length).toBeLessThan(80);
  const order = ["refresh", "copy-link", "notify", "open-settings", "view", "project-more"];
  expect(keys.filter((k) => order.includes(k))).toEqual(order);
  const at = (k: string) => keys.indexOf(k);
  expect(at("project-more")).toBeLessThan(keys.findIndex((k) => k.startsWith("팀원")));
  expect(keys.some((k) => k.startsWith("toast:"))).toBe(true); // the stack is reachable, after the page
  expect(keys.findIndex((k) => k.startsWith("toast:"))).toBeGreaterThan(at("모두 선택"));

  // Non-modal popover: Tab goes through it and on out to the next control; Escape from there closes it.
  await page.getByTestId("view").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("checkbox", { name: "역할" })).toBeFocused();
  for (let i = 0; i < 7; i++) await page.keyboard.press(TAB);
  await expect(page.getByTestId("project-more")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(page, "view-popover")).toBe(false);

  // Modal: Tab and Shift+Tab stay inside (the browser's own UI aside, which reads as no focused element).
  await page.getByTestId("open-settings").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("프로젝트 이름")).toBeFocused();
  for (const key of [TAB, `Shift+${TAB}`])
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press(key);
      const inside = await page.evaluate(() => {
        const a = document.activeElement;
        return !a || a === document.body || !!a.closest("dialog[open]");
      });
      expect(inside).toBe(true);
    }
});

const STATES: [string, (page: Page) => Promise<void>][] = [
  ["the page at rest", async () => {}],
  ["the popover open", async (page) => { await page.getByTestId("view").click(); await settled(page); }],
  ["the menu open", async (page) => { await page.getByTestId("project-more").click(); await settled(page); }],
  ["the dialog open with a menu and a toast", async (page) => {
    await press(page, "open-settings");
    await settle(page);
    await press(page, "dialog-toast");
    await page.getByTestId("visibility").click();
    await settled(page);
  }],
  ["the danger confirm open with a danger toast", async (page) => {
    await page.getByTestId("project-more").click();
    await settled(page);
    await page.getByRole("menuitem", { name: "프로젝트 삭제" }).click();
    await settle(page);
    await press(page, "remove-toast");
    await settled(page);
  }],
  ["rows selected, toasts fanned out, dark theme", async (page) => {
    await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    await page.getByRole("checkbox", { name: "이도윤 선택" }).click();
    await page.getByRole("checkbox", { name: "박서연 선택" }).click();
    await press(page, "message");
    await press(page, "copy-link");
    await settled(page);
    const b = (await page.locator(".toast").last().boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await settled(page);
  }],
];
for (const [name, setup] of STATES)
  test(`no axe violations with ${name} @chromium`, async ({ page }) => {
    await setup(page);
    expect(await axe(page)).toEqual([]);
  });

// ---- the user-reported regressions, in this context -----------------------------------------------------------------

test("regression: a dialog opened from a menu keeps its size and column layout while it closes", async ({ page }) => {
  await page.getByTestId("project-more").click();
  await page.waitForTimeout(300);
  await page.getByRole("menuitem", { name: "프로젝트 삭제" }).click();
  const d = page.getByTestId("remove-dialog");
  await settle(page);
  const read = () => d.evaluate((el: HTMLDialogElement) => getComputedStyle(el).display === "none" ? null : [el.open ? 1 : 0, Number(getComputedStyle(el).opacity), el.offsetWidth, el.offsetHeight, getComputedStyle(el).flexDirection, el.querySelector<HTMLElement>(".dialog-actions")!.offsetWidth] as [number, number, number, number, string, number]);
  const before = await d.evaluate((el: HTMLDialogElement) => [el.offsetWidth, el.offsetHeight, getComputedStyle(el).flexDirection, el.querySelector<HTMLElement>(".dialog-actions")!.offsetWidth]);
  await stretch(page);
  await page.keyboard.press("Escape");
  const s = await scrub(page, "[data-testid=remove-dialog]", 12, read);
  await release(page);
  const mid = s.filter((x): x is [number, number, number, number, string, number] => !!x && !x[0] && x[1] > 0.05 && x[1] < 0.99);
  expect(mid.length).toBeGreaterThan(0);
  for (const x of mid) expect(x.slice(2)).toEqual(before);
  await expect(page.getByTestId("project-more")).toBeFocused();
});

test("regression: the open menu's trigger closes it, and reopening mid-fade doesn't blink its rows @cross", async ({ page, browserName }) => {
  const trigger = page.getByTestId("project-more");
  await trigger.click();
  await expect.poll(() => isOpen(page, "project-menu")).toBe(true);
  await page.waitForTimeout(500);
  await trigger.click();
  await expect.poll(() => isOpen(page, "project-menu")).toBe(false);
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await page.waitForTimeout(300);
  await trigger.click();
  await page.waitForTimeout(500);
  const row = "[data-testid=project-menu] .menu-item:nth-of-type(2)";
  const before = await page.locator(row).evaluate((el) => Number(getComputedStyle(el).opacity));
  // Close, frozen early in the fade, then reopen there, with real clicks.
  const panel = "[data-testid=project-menu]";
  const read = () => page.locator(panel).evaluate((el) =>
    [getComputedStyle(el).display, Number(getComputedStyle(el.querySelector(".menu-item:nth-of-type(2)")!).opacity)] as [string, number]);
  await stretch(page);
  await trigger.click();
  const fading = await seek(page, 0.3, panel);
  if (browserName === "chromium") expect(fading).toBeGreaterThan(0);
  await trigger.click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const samples = [await read()];
  if (await seek(page, 0, panel)) samples.push(...(await scrub(page, panel, 12, read)));
  await release(page);
  await settled(page);
  samples.push(await read());
  expect(await isOpen(page, "project-menu")).toBe(true);
  // WebKit and Firefox hide a closing popover at once (no exit fade), so there the reopen is a fresh entrance.
  const stayedUp = samples.every(([display]) => display !== "none");
  if (browserName === "chromium") expect(stayedUp).toBe(true);
  if (stayedUp) for (const [, o] of samples) expect(o).toBeGreaterThanOrEqual(before - 0.001);
});

test("regression: toasts enter from the bottom edge; fanning out keeps each card's width and line count and shows them all", async ({ page }) => {
  await trackToasts(page);
  // A selection first, so the bar's "메시지 보내기" can add two more toasts later without waiting for it to slide up.
  await page.getByRole("checkbox", { name: "이도윤 선택" }).click();
  await settled(page);
  const vh = page.viewportSize()!.height;
  // A few frozen moments of the rise (its toast's 5 s clock runs meanwhile, so only a few), then where it rests.
  await stretch(page);
  await press(page, "notify");
  const tops: number[] = [];
  for (const at of [0, 0.25, 0.5, 1]) {
    await seek(page, at, ".toast");
    tops.push(await page.locator(".toast").first().evaluate((el) => el.getBoundingClientRect().top));
  }
  await release(page);
  const l = await life(page, "다음 주 일정이 바뀌었습니다. 화요일 회의는 수요일 오후 3시로 옮겨졌고 장소도 7층 큰 회의실로 바뀌었습니다. 참석자에게는 새 초대장이 따로 갑니다.");
  const from = l.kf[0].flat().find((k) => String(k.transform ?? "").startsWith("translateY"))!;
  expect(l.restTop + parseFloat(String(from.transform).slice(11))).toBeGreaterThanOrEqual(vh);
  expect(tops[0]).toBeGreaterThan(tops.at(-1)! + 4); // it was seen on the way up…
  expect(tops.some((t) => t < vh && t > tops.at(-1)! + 4)).toBe(true); // …inside the viewport, mid-flight
  // Its 5 s clock ran through those reads: the pile below starts from a fresh one.
  await page.locator(".toast-close").click();
  await expect(page.locator(".toast")).toHaveCount(0);
  // Built with the stack held: the pointer on the first card pauses every clock, a toast that arrives meanwhile starts
  // paused, and the rest are fired from the keyboard. However slow the host, none runs out before the fan-out.
  await press(page, "copy-link");
  await settled(page);
  const first = (await card(page, "공유 링크를 복사했습니다.").boundingBox())!;
  await page.mouse.move(first.x + first.width / 2, first.y + first.height - 8);
  for (const id of ["notify", "refresh", "message"]) await page.getByTestId(id).press("Enter");
  await page.getByRole("checkbox", { name: "박서연 선택" }).press("Space");
  await page.getByTestId("message").press("Enter");
  await expect(live(page)).toHaveCount(5);
  const lines = new Map(await page.$$eval(".toast-message", (ps) => ps.map((p) => [p.textContent!, (p as HTMLElement).offsetHeight] as [string, number])));
  const width = await page.locator(".toast").first().evaluate((el) => (el as HTMLElement).offsetWidth);
  // Let go and let it come to rest as a pile (a card arriving under the pointer may have fanned it out): from here to
  // the hover below is the only stretch the clocks run.
  await page.mouse.move(5, 5);
  await settled(page);
  const read = () => page.$$eval(".toast", (cs) => cs.map((c) => {
    const r = c.getBoundingClientRect(), m = c.querySelector<HTMLElement>(".toast-message")!;
    return [m.textContent!, (c as HTMLElement).offsetWidth, m.offsetHeight, r.top, r.bottom, c.hasAttribute("data-hidden") ? 1 : 0, Number(getComputedStyle(c).opacity)] as [string, number, number, number, number, number, number];
  }));
  const b = (await card(page, "팀원 2명에게 메시지를 보냈습니다.").boundingBox())!;
  // The pile at rest, then the fan-out walked on one clock (the stagger keeps its order).
  const pile = await read();
  await stretch(page);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height - 8, { steps: 3 });
  const fan = [pile, ...(await scrub(page, ".toaster", 12, read))];
  await release(page);
  for (const f of fan)
    for (const [text, w, h] of f) {
      expect(w).toBe(width);
      expect(h).toBe(lines.get(text));
    }
  // Seen mid-flight: a card between its pile spot and its fanned-out spot.
  const top = (f: (typeof fan)[number], text: string) => f.find((c) => c[0] === text)![3];
  const [a, z] = [fan[0], fan.at(-1)!];
  expect(fan.some((f) => f.some((c) => Math.abs(c[3] - top(a, c[0])) > 2 && Math.abs(c[3] - top(z, c[0])) > 2))).toBe(true);
  // The pile showed three; the two oldest were hidden in it, and fanned out every card shows.
  expect(a.filter((c) => c[5]).length).toBe(2);
  const end = z.toSorted((p, q) => p[3] - q[3]);
  expect(end).toHaveLength(5);
  for (const c of end) {
    expect(c[5]).toBe(0);
    expect(c[6]).toBe(1);
  }
  for (let i = 1; i < end.length; i++) expect(end[i][3]).toBeGreaterThanOrEqual(end[i - 1][4] - 0.5);
});

test("regression: each toast keeps its own clock; hover pauses without a reset; the newest running out takes the rest", async ({ page }) => {
  await trackToasts(page);
  await press(page, "copy-link"); // 8s (it has an action)
  await page.waitForTimeout(1000);
  await press(page, "refresh"); // 5s, newest
  await page.waitForTimeout(1000);
  const b = (await card(page, "목록을 새로 고쳤습니다.").boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(2500);
  await expect(live(page)).toHaveCount(2); // paused: neither ran out meanwhile
  await page.mouse.move(5, 5);
  await expect(live(page)).toHaveCount(0, { timeout: 9000 });
  const ran = await unpaused(page, "목록을 새로 고쳤습니다.");
  expect(ran).toBeGreaterThan(4700); // resumed from what was left: a reset would add the 1s it had already run
  expect(ran).toBeLessThan(5600);
  const older = await life(page, "공유 링크를 복사했습니다.");
  const newest = await life(page, "목록을 새로 고쳤습니다.");
  expect(Math.abs(older.left! - newest.left!)).toBeLessThan(80); // went together…
  expect(await unpaused(page, "공유 링크를 복사했습니다.")).toBeLessThan(7500); // …before its own 8s were up
});

test("regression: the tab underline never overshoots, and rapid switching over a table doesn't stack", async ({ page }) => {
  const list = page.getByTestId("project-tabs");
  // What is painted now: the underline's left edge from its translate, its right from that plus its width.
  const edges = () => list.evaluate((row) => {
    const cs = getComputedStyle(row, "::after"), l = parseFloat(cs.translate) || 0;
    return { l, r: l + parseFloat(cs.width) };
  });
  const switchTo = async (name: string | RegExp) => {
    await stretch(page);
    await list.getByRole("tab", { name }).click();
    const s = await scrub(page, "[data-testid=project-tabs]", 16, edges);
    await release(page);
    return s;
  };
  const box = (name: string | RegExp) => list.getByRole("tab", { name }).evaluate((el: HTMLElement) => ({ l: el.offsetLeft, r: el.offsetLeft + el.offsetWidth }));
  const start = await box(/팀원/), target = await box("파일");
  const f = await switchTo("파일");
  for (const s of f) {
    expect(s.l).toBeLessThanOrEqual(target.l + 0.5);
    expect(s.r).toBeLessThanOrEqual(target.r + 0.5);
    expect(s.l).toBeGreaterThanOrEqual(start.l - 0.5);
  }
  expect(f.some((s) => s.l > start.l + 5 && s.l < target.l - 5)).toBe(true);
  await settled(page);
  const back = await box(/팀원/);
  for (const s of await switchTo(/팀원/)) {
    expect(s.l).toBeGreaterThanOrEqual(back.l - 0.5);
    expect(s.r).toBeGreaterThanOrEqual(back.r - 0.5);
  }
  await settled(page);

  // Rapid clicks, each landing while the previous switch is in flight: at most one animation per panel or frame.
  await stretch(page);
  const most = () => page.evaluate(() => {
    const frame = document.querySelector("[data-testid=project-frame]")!, per = new Map<Element, number>();
    for (const a of document.getAnimations()) {
      const t = (a.effect as KeyframeEffect | null)?.target;
      if (a.playState === "running" && t && (t === frame || (frame.contains(t) && t.getAttribute("role") === "tabpanel"))) per.set(t, (per.get(t) ?? 0) + 1);
    }
    return Math.max(0, ...per.values());
  });
  for (const name of ["일정", "파일", /팀원/, "일정"]) {
    await list.getByRole("tab", { name }).click({ delay: 0 });
    expect(await most()).toBeLessThanOrEqual(1);
  }
  await release(page);
  const frame = page.getByTestId("project-frame");
  await expect(frame).not.toHaveAttribute("data-swapping", { timeout: 10_000 });
  await expect(frame.locator("[role=tabpanel]:visible")).toHaveCount(1);
  await expect(frame.getByRole("tabpanel", { name: "일정" })).toBeVisible();
  await expect(frame.locator("[data-leaving]")).toHaveCount(0);
  const sel = await box("일정");
  await expect.poll(async () => JSON.stringify(await edges()) === JSON.stringify(sel), { timeout: 8000 }).toBe(true);
});

test("a selection inside a tab panel drives the selection bar, survives a tab switch and fires a toast", async ({ page }) => {
  await page.getByRole("checkbox", { name: "이도윤 선택" }).click();
  await page.getByRole("checkbox", { name: "박서연 선택" }).click();
  const bar = page.getByTestId("selbar");
  await expect(bar).toHaveAttribute("data-state", "open");
  await expect(bar).toContainText("2명 선택됨");
  await page.getByRole("tab", { name: "일정" }).click();
  await settled(page);
  await page.getByRole("tab", { name: /팀원/ }).click();
  await settled(page);
  await expect(bar).toHaveAttribute("data-state", "open");
  // The bar sits inside the card, over its footer.
  const cardBox = (await page.getByTestId("members").boundingBox())!;
  const b = (await bar.boundingBox())!;
  expect(b.y + b.height).toBeLessThanOrEqual(cardBox.y + cardBox.height + 0.5);
  await press(page, "message");
  await expect(card(page, "팀원 2명에게 메시지를 보냈습니다.")).toBeVisible();
  await bar.getByRole("button", { name: "선택 해제" }).click();
  await expect(bar).toHaveAttribute("data-state", "closed");
});

// ---- the composite app inside an AppShell -----------------------------------------------------------------------------

const title = (page: Page) => page.getByTestId("page-header").getByRole("heading", { level: 1 });
const go = async (page: Page, view: "project" | "inbox" | "settings") => {
  const menu = page.getByRole("button", { name: "메뉴 열기" });
  if (await menu.isVisible()) {
    await menu.click(); // the drawer layout: the nav is behind the menu button
    await settle(page);
  }
  await page.getByTestId(`nav-${view}`).click();
  await expect(page.getByTestId(`nav-${view}`)).toHaveAttribute("aria-current", "page");
  await settle(page);
};
/** ≤900px: the shell's sidebar is a drawer and the SplitView pane a full-screen sheet. */
const PHONE = { width: 820, height: 760 };
const rect = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right }; });
/** Whether a click at the centre of the first match would land on it (nothing covers it). */
const hitAt = (page: Page, target: string | Locator) =>
  (typeof target === "string" ? page.locator(target) : target).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === el || el.contains(hit));
  });
/** The live (not leaving) toast cards' bottom edge, and the given element's top edge, every frame. */
const OVERLAP = `(() => {
  const cards = [...document.querySelectorAll('.toast:not([data-leaving])')];
  const bar = el.getBoundingClientRect(), cs = getComputedStyle(el);
  return { toast: cards.length ? Math.max(...cards.map((c) => c.getBoundingClientRect().bottom)) : null, top: bar.top, shown: cs.visibility !== 'hidden' && Number(cs.opacity) > 0.01 };
})()`;
type Gap = { toast: number | null; top: number; shown: boolean };
const noOverlap = (s: Gap[], what: string) => {
  const both = s.filter((x) => x.shown && x.toast !== null);
  expect(both.length, `${what}: toast and bar seen together`).toBeGreaterThan(0);
  for (const x of both) expect(x.toast!, what).toBeLessThanOrEqual(x.top + 0.5);
};

test("the project page lives in the shell's main area; the nav switches pages and leaves contextmenu alone", async ({ page }) => {
  await expect(page.locator(".shell-main [data-testid=toolbar]")).toHaveCount(1);
  await expect(page.locator(".shell-main [data-testid=members-table]")).toHaveCount(1);
  // Overlays still work from inside the main area: a dialog over the whole app, a toast over it.
  await press(page, "open-settings");
  await expect(page.getByRole("dialog", { name: "프로젝트 설정" })).toBeVisible();
  await press(page, "dialog-toast");
  await expect(card(page, "임시 저장했습니다.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => dialogOpen(page, "settings-dialog")).toBe(false);

  // A right click inside the expanded nav reaches the page, not cancelled; no tooltip while the labels are on screen.
  await page.evaluate(() => {
    const w = window as unknown as { __ctx: { prevented: boolean; inNav: boolean }[] };
    w.__ctx = [];
    document.addEventListener("contextmenu", (e) => {
      w.__ctx.push({ prevented: e.defaultPrevented, inNav: !!(e.target as Element).closest("[data-testid=app-nav]") });
      e.preventDefault(); // keep the browser's own menu out of the run
    });
  });
  await page.getByTestId("nav-inbox").click({ button: "right" });
  expect(await page.evaluate(() => (window as unknown as { __ctx: unknown[] }).__ctx)).toEqual([{ prevented: false, inNav: true }]);
  const b = (await page.getByTestId("nav-settings").boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await settled(page);
  expect(await tipShown(page)).toBe(false);

  // Pages switch from the nav; the header's title follows.
  await page.getByTestId("nav-settings").click();
  await expect(title(page)).toHaveText("환경설정");
  await expect(page.getByTestId("settings-form")).toBeVisible();
  await go(page, "inbox");
  await expect(title(page)).toHaveText("요청함");
  await go(page, "project");
  await expect(page.getByTestId("toolbar")).toBeVisible();

  // In the rail the tooltips come back (and a right click still passes).
  await page.getByRole("button", { name: "사이드바 접기" }).click();
  await expect(page.getByTestId("app-shell")).toHaveAttribute("data-rail", "");
  await settle(page);
  const r = (await page.getByTestId("nav-inbox").boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await expect(page.locator("#st-tooltip")).toHaveText("요청함", { timeout: 3000 });
  await page.getByTestId("nav-inbox").click({ button: "right" });
  expect(await page.evaluate(() => (window as unknown as { __ctx: { prevented: boolean }[] }).__ctx.at(-1)?.prevented)).toBe(false);
});

test("a touch long-press on an expanded nav item is not taken by its (disabled) rail tooltip @cross", async ({ page }) => {
  // No engine gives Playwright a real long-press, so the touch pointer sequence is dispatched; it reaches the same listeners.
  const el = page.getByTestId("nav-inbox");
  const ctx = await el.evaluate(async (n) => {
    const opts = { bubbles: true, cancelable: true, pointerType: "touch", isPrimary: true, pointerId: 7 };
    n.dispatchEvent(new PointerEvent("pointerdown", opts));
    await new Promise((r) => setTimeout(r, 700));
    const menu = new PointerEvent("contextmenu", opts);
    n.dispatchEvent(menu);
    n.dispatchEvent(new PointerEvent("pointerup", opts));
    (n as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 50));
    return { menuPrevented: menu.defaultPrevented, tip: !!document.getElementById("st-tooltip")?.matches(":popover-open"), went: n.getAttribute("aria-current") === "page" };
  });
  // The long-press's contextmenu (copy link, open in new tab…) and the tap after it behave as without a tooltip.
  expect(ctx).toEqual({ menuPrevented: false, tip: false, went: true });
});

test("a Select inside a Dialog: Escape closes only the listbox, the next one the dialog; focus returns each time @cross", async ({ page }) => {
  await go(page, "settings");
  await page.getByTestId("open-rules").click();
  const dialog = page.getByTestId("rules-dialog");
  await expect.poll(() => dialogOpen(page, "rules-dialog")).toBe(true);
  await settle(page);
  const trigger = page.getByTestId("channel");
  // By id: a closed listbox is hidden, and role queries skip hidden elements.
  const list = page.locator(`[id="${await trigger.getAttribute("aria-controls")}"]`);
  await expect(list).toHaveAttribute("role", "listbox");
  const listOpen = () => list.evaluate((el) => el.matches(":popover-open"));

  await trigger.click();
  await expect.poll(listOpen).toBe(true);
  await settle(page);
  // The listbox opens below its trigger, inside the viewport and above the dialog.
  const t = (await trigger.boundingBox())!, l = (await list.boundingBox())!;
  expect(l.y).toBeGreaterThanOrEqual(t.y + t.height - 1);
  expect(await hitAt(page, list.getByRole("option").nth(1))).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(listOpen).toBe(false);
  expect(await dialogOpen(page, "rules-dialog")).toBe(true);
  await expect(trigger).toBeFocused();

  // By keyboard: ↓ opens, ↓ moves, Enter picks and closes; the dialog stays.
  await page.keyboard.press("ArrowDown");
  await expect.poll(listOpen).toBe(true);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(listOpen).toBe(false);
  await expect(trigger).toContainText("앱 푸시");
  expect(await dialogOpen(page, "rules-dialog")).toBe(true);

  await page.keyboard.press("Escape");
  await expect.poll(() => dialogOpen(page, "rules-dialog")).toBe(false);
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("open-rules")).toBeFocused();
});

test("a docked SaveBar and the toast stack: toasts sit above the bar while it rises, rests and leaves; both stay clickable", async ({ page }) => {
  await go(page, "settings");
  await press(page, "settings-toast");
  await expect(card(page, "테스트 알림을 보냈습니다.")).toBeVisible();
  await settle(page);
  const restBottom = (await rect(page, ".toaster")).b;
  const gap = () => page.getByTestId("savebar").evaluate((el, src) => new Function("el", `return ${src}`)(el) as Gap, OVERLAP);

  // Rising: the bar and the stack walked on one clock, the stack moves up with the bar and never lies over it.
  const field = page.getByTestId("workspace");
  await field.click();
  await stretch(page);
  await page.keyboard.type("!");
  const up = await scrub(page, "[data-testid=savebar], .toaster", 12, gap);
  await release(page);
  noOverlap(up, "rising");
  const barTop = (await rect(page, "[data-testid=savebar]")).t;
  expect(up.some((x) => x.shown && x.top > barTop + 10), "the bar was seen mid-rise").toBe(true);
  expect((await rect(page, ".toaster")).b).toBeLessThanOrEqual(barTop - 8);
  expect((await rect(page, ".toaster")).b).toBeLessThan(restBottom - 40);

  // Both clickable: the toast's buttons and the bar's.
  expect(await hitAt(page, ".toast:not([data-leaving]) .toast-action")).toBe(true);
  expect(await hitAt(page, "[data-testid=savebar] .btn:last-child")).toBe(true);
  await page.locator(".toast:not([data-leaving]) .toast-action").click();
  await expect(card(page, "테스트 알림을 다시 보냈습니다.")).toBeVisible();
  await settle(page);

  // Leaving: saving slides the bar away (faster than it came); the stack comes down only once it has gone (a timer as
  // long as the slide, stretched too: the few frozen moments are read well inside it). Moments in ms of the stretched
  // 3600 ms slide: its visibility flips by a 0s transition delayed to the end, which a fraction would land on.
  await stretch(page);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByTestId("savebar")).toHaveAttribute("data-state", "saved", { timeout: 5000 });
  await expect(page.getByTestId("savebar")).toHaveAttribute("data-state", "hidden", { timeout: 5000 });
  const down: Gap[] = [];
  for (const ms of [0, 900, 1800]) {
    await seek(page, { ms }, "[data-testid=savebar]");
    down.push(await gap());
  }
  await release(page);
  noOverlap(down, "leaving");
  await expect.poll(async () => Math.round((await rect(page, ".toaster")).b), { timeout: 10_000 }).toBe(Math.round(restBottom));
});

test("an open SplitView pane footer and the toast stack: the stack sits above the footer and both stay clickable", async ({ page }) => {
  await go(page, "inbox");
  await page.getByTestId("request-r2").click();
  await expect(page.getByTestId("pane-footer")).toBeVisible();
  await settle(page);
  await press(page, "pane-toast");
  await expect(card(page, "요청 링크를 복사했습니다.")).toBeVisible();
  await settle(page);
  const foot = await rect(page, "[data-testid=pane-footer]");
  expect((await rect(page, ".toaster")).b).toBeLessThanOrEqual(foot.t - 8);
  expect(await hitAt(page, "[data-testid=pane-save]")).toBe(true);
  expect(await hitAt(page, ".toast:not([data-leaving]) .toast-action")).toBe(true);
  await press(page, "pane-save");
  await expect(card(page, "메모를 저장했습니다.")).toBeVisible();
  // Closed: the stack returns to the bottom edge.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("splitview")).toHaveAttribute("data-state", "closed");
  await expect.poll(async () => (await rect(page, ".toaster")).b, { timeout: 5000 }).toBeGreaterThan(foot.t);
});

test("phone drawer: a toast fired from it is visible and clickable over the backdrop; Escape closes the drawer, not the toast @cross", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await settle(page);
  const shell = page.getByTestId("app-shell");
  const menu = page.getByRole("button", { name: "메뉴 열기" });
  await menu.click();
  await expect(shell).toHaveAttribute("data-open", "");
  await settle(page);
  await page.getByTestId("sync").click();
  await expect(card(page, "동기화했습니다. 새 요청 2건이 있습니다.")).toBeVisible();
  await settle(page);
  // Over the drawer's backdrop, at the bottom centre, and what a click there hits.
  expect(await hitAt(page, ".toast:not([data-leaving]) .toast-close")).toBe(true);
  expect(await hitAt(page, ".toast:not([data-leaving]) .toast-action")).toBe(true);
  await page.locator(".toast:not([data-leaving]) .toast-close").click();
  await expect(live(page)).toHaveCount(0);
  await expect(shell).toHaveAttribute("data-open", ""); // the click didn't fall through to the backdrop

  // Keyboard: Tab cycles the drawer and the toasts, never the page under the backdrop.
  await page.getByTestId("sync").click();
  await expect(card(page, "동기화했습니다. 새 요청 2건이 있습니다.")).toBeVisible();
  await page.getByTestId("sync").focus();
  const keys: string[] = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(TAB);
    keys.push(await page.evaluate(() => {
      const a = document.activeElement;
      return !a || a === document.body ? "BODY" : a.closest(".toaster") ? "toast" : a.closest(".shell-sidebar") ? "drawer" : "page";
    }));
  }
  expect(keys, keys.join(" ")).not.toContain("page");
  expect(keys).toContain("toast");
  // Enter on the toast's action runs it; the drawer stays open.
  while (!(await page.evaluate(() => !!document.activeElement?.matches(".toast-action")))) await page.keyboard.press(TAB);
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("요청함");
  await expect(shell).toHaveAttribute("data-open", "");

  // Escape closes the drawer and leaves the toast; focus returns to the menu button.
  await page.getByTestId("sync").click();
  await expect(card(page, "동기화했습니다. 새 요청 2건이 있습니다.")).toBeVisible();
  const n = await live(page).count();
  await page.keyboard.press("Escape");
  await expect(shell).not.toHaveAttribute("data-open");
  await expect(menu).toBeFocused();
  await expect(live(page)).toHaveCount(n);
});

test("phone: the drawer opened (⌘K / Ctrl+K) over an open sheet lies above it, with focus in it; Escape closes only the drawer @cross", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await go(page, "inbox");
  await page.getByTestId("request-r1").click();
  const sv = page.getByTestId("splitview");
  await expect(sv).toHaveAttribute("data-state", "open");
  await settle(page);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("button", { name: "메뉴 열기", includeHidden: true })).toHaveAttribute("aria-expanded", "true");
  await settle(page);
  // The drawer and its backdrop are painted over the sheet. Hit testing skips inert elements (the main area, the sheet
  // in it), so the paint order is read with that switched off for a moment.
  const onTop = await page.evaluate(() => {
    const main = document.querySelector<HTMLElement>(".shell-main")!;
    main.inert = false;
    const at = (el: Element) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); };
    const item = document.querySelector("[data-testid=nav-project]")!;
    const r = { item: item.contains(at(item)), scrim: !!at(document.querySelector(".splitview-header")!)?.closest(".shell-scrim") };
    main.inert = true;
    return r;
  });
  expect(onTop).toEqual({ item: true, scrim: true });
  await expect(page.getByRole("searchbox", { name: "메뉴 검색" })).toBeFocused();
  await page.waitForTimeout(100);
  await expect(page.getByRole("searchbox", { name: "메뉴 검색" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "메뉴 열기" })).toHaveAttribute("aria-expanded", "false");
  await expect(sv).toHaveAttribute("data-state", "open");
  // Focus comes back into the sheet, which is on top again.
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest(".splitview-slot"))).toBe(true);
  expect(await hitAt(page, "[data-testid=pane-save]")).toBe(true);
});

test("phone sheet: a toast fired from the SplitView sheet is visible, clickable and reachable; Escape closes the sheet, not the toast @cross", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await go(page, "inbox");
  await page.getByTestId("request-r1").click();
  const sv = page.getByTestId("splitview");
  await expect(sv).toHaveAttribute("data-state", "open");
  await settle(page);
  await press(page, "pane-toast");
  await expect(card(page, "요청 링크를 복사했습니다.")).toBeVisible();
  await settle(page);
  // Above the sheet's footer, not over its buttons; everything clickable.
  const foot = await rect(page, "[data-testid=pane-footer]");
  expect((await rect(page, ".toaster")).b).toBeLessThanOrEqual(foot.t - 8);
  expect(await hitAt(page, "[data-testid=pane-save]")).toBe(true);
  expect(await hitAt(page, ".toast:not([data-leaving]) .toast-action")).toBe(true);
  await page.locator(".toast:not([data-leaving]) .toast-action").click();
  await expect(card(page, "요청을 새 탭에서 열었습니다.")).toBeVisible();
  await expect(sv).toHaveAttribute("data-state", "open");

  // The footer grows (the unsaved-changes question wraps to two rows): sampled every frame, the stack keeps above it.
  await page.getByTestId("request-note").fill("교체 승인");
  await press(page, "pane-toast");
  await settle(page);
  await slow(page);
  const grow = await frames<Gap>(page, "[data-testid=pane-footer]", OVERLAP, 2500, () => page.getByRole("button", { name: "목록으로" }).click());
  noOverlap(grow, "footer growing");
  await expect(page.getByTestId("pane-footer")).toHaveAttribute("data-asking", "");
  await page.evaluate(() => ["--dur-fast", "--dur", "--dur-slow"].forEach((k) => document.documentElement.style.removeProperty(k)));
  await page.getByRole("button", { name: "계속 편집" }).click();
  await page.getByTestId("pane-revert").click();
  await settle(page);

  // A device with a safe-area inset: the sheet keeps it under its footer, and the stack still clears the footer.
  await page.addStyleTag({ content: ".splitview-pane { padding-bottom: 34px !important; }" });
  await page.setViewportSize({ ...PHONE, height: PHONE.height - 1 }); // a resize re-measures
  await press(page, "pane-toast");
  await settle(page);
  expect((await rect(page, ".toaster")).b).toBeLessThanOrEqual((await rect(page, "[data-testid=pane-footer]")).t - 8);

  // Keyboard: from the sheet's last control Tab reaches the toast, and focus stays there (the sheet's trap lets it be).
  await page.getByTestId("pane-save").focus();
  await page.keyboard.press(TAB);
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest(".toaster"))).toBe(true);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => !!document.activeElement?.closest(".toaster"))).toBe(true);

  // Escape (even from the toast) closes the sheet and leaves the toast.
  const n = await live(page).count();
  await page.keyboard.press("Escape");
  await expect(sv).toHaveAttribute("data-state", "closed");
  await expect(live(page)).toHaveCount(n);
  // Focus was in the toast, so it stays there (it isn't dropped to <body>).
  expect(await page.evaluate(() => !!document.activeElement?.closest(".toaster"))).toBe(true);
});

test("keyboard: Tab walks shell nav → page header → content → SaveBar, in that order", async ({ page }) => {
  await go(page, "settings");
  await page.getByTestId("workspace").fill("Acme 디자인팀 2");
  await expect(page.getByTestId("savebar")).toHaveAttribute("data-state", "dirty");
  await settle(page);
  await page.getByRole("searchbox", { name: "메뉴 검색" }).focus();
  const zones: string[] = [];
  for (let i = 0; i < 40; i++) {
    const z = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || a === document.body) return "BODY";
      return a.closest(".shell-sidebar") ? "nav" : a.closest(".page-header") ? "header" : a.closest("[data-testid=savebar]") ? "savebar" : a.closest(".page-content") ? "content" : a.closest(".toaster") ? "toast" : "other";
    });
    if (zones.at(-1) !== z) zones.push(z);
    if (z === "BODY" || z === "toast" || z === "other") break;
    await page.keyboard.press(TAB);
  }
  expect(zones.slice(0, 4), zones.join(" → ")).toEqual(["nav", "header", "content", "savebar"]);
  // The header's action hands on to the first field.
  await page.getByTestId("history").focus();
  await page.keyboard.press(TAB);
  await expect(page.getByTestId("workspace")).toBeFocused();

  // The docked bar centres on the main area, so even on a narrower window it leaves the sidebar's footer uncovered.
  await page.setViewportSize({ width: 1000, height: 720 });
  await settle(page);
  expect((await rect(page, "[data-testid=savebar]")).l).toBeGreaterThanOrEqual((await rect(page, ".shell-sidebar")).r + 8);
  expect(await hitAt(page, ".nav-rail-toggle")).toBe(true);
});

const APP_STATES: [string, (page: Page) => Promise<void>][] = [
  ["the phone drawer open with a toast", async (page) => {
    await page.setViewportSize(PHONE);
    await settle(page);
    await page.getByRole("button", { name: "메뉴 열기" }).click();
    await settle(page);
    await page.getByTestId("sync").click();
    await settle(page);
  }],
  ["the phone sheet open with a toast", async (page) => {
    await page.setViewportSize(PHONE);
    await go(page, "inbox");
    await page.getByTestId("request-r3").click();
    await settle(page);
    await press(page, "pane-toast");
    await settle(page);
  }],
  ["the SaveBar shown with a toast above it", async (page) => {
    await go(page, "settings");
    await page.getByTestId("workspace").fill("Acme 디자인팀 2");
    await press(page, "settings-toast");
    await settle(page);
  }],
];
for (const [name, setup] of APP_STATES)
  test(`no axe violations with ${name} @chromium`, async ({ page }) => {
    await setup(page);
    expect(await axe(page)).toEqual([]);
  });

test("reduced motion on the composite app: drawer, sheet, SaveBar, toast lift and page switch never translate or scale", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const RECT = "getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden' || Number(getComputedStyle(el).opacity) < 0.01 ? null : (() => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 2) / 2); })()";
  const still = (rects: (number[] | null)[], what: string) => {
    const shown = rects.filter((r): r is number[] => r !== null);
    expect(shown.length, `${what} was seen`).toBeGreaterThan(0);
    for (const r of shown) expect(r, what).toEqual(shown.at(-1));
  };
  /** Only a start and an end value, nothing in between (a jump, not a glide). */
  const jumps = (xs: number[], what: string) => {
    expect(xs.at(-1), what).not.toBe(xs[0]);
    expect(xs.every((x) => x === xs[0] || x === xs.at(-1)), what).toBe(true);
  };
  const TRANSFORM = "[getComputedStyle(el).translate, getComputedStyle(el).scale, getComputedStyle(el).transform].join(' ')";

  // Page switch: the title cross-fades in place; the nav highlight jumps.
  // The highlight and the title at the same moments.
  const sw = await moments<[number, string | null]>(page, ".nav-ind", `[Math.round(el.getBoundingClientRect().top), ((el) => el ? ${TRANSFORM} : null)(document.querySelector(".page-header-text"))]`, () => page.getByTestId("nav-settings").click(), ".shell");
  for (const [, t] of sw) if (t !== null) expect(t).toBe("none none none");
  jumps(sw.map(([y]) => y), "nav highlight");
  await settle(page);

  // SaveBar: rises and leaves in place; the toast stack above it jumps to its new place.
  await press(page, "settings-toast");
  await settle(page);
  await page.getByTestId("workspace").click();
  // The bar and the stack above it at the same moments.
  const rise = await moments<[number[] | null, number]>(page, "[data-testid=savebar]", `[${RECT}, Math.round(document.querySelector(".toaster").getBoundingClientRect().bottom)]`, () => page.keyboard.type("!"), "[data-testid=savebar], .toaster");
  still(rise.map(([r]) => r), "rising SaveBar");
  jumps(rise.map(([, b]) => b), "toast lift");
  still(await moments(page, "[data-testid=savebar]", RECT, () => page.getByTestId("savebar").getByRole("button", { name: "되돌리기" }).click()), "leaving SaveBar");

  // Phone: the drawer and the sheet only fade.
  await page.setViewportSize(PHONE);
  await settle(page);
  still(await moments(page, ".shell-sidebar", RECT, () => page.getByRole("button", { name: "메뉴 열기" }).click()), "drawer");
  await page.getByTestId("nav-inbox").click(); // a pick closes the drawer
  await expect(page.getByTestId("app-shell")).not.toHaveAttribute("data-open");
  await settle(page);
  still(await moments(page, ".splitview-slot", RECT, () => page.getByTestId("request-r1").click()), "sheet");
  still(await moments(page, ".splitview-slot", RECT, () => page.keyboard.press("Escape")), "closing sheet");
});

// ---- SplitView: the footer's height morph and the toasts' place above it ----------------------------------------------

const FOOTER = "[data-testid=pane-footer]";
const footerHeight = (page: Page) => page.locator(FOOTER).evaluate((el) => (el as HTMLElement).offsetHeight);
/** What the footer told the toasts (--splitview-footer-space) and where its top really is, both from the viewport bottom. */
const footerSpace = (page: Page) =>
  page.locator(FOOTER).evaluate((el) => ({
    told: parseFloat(document.documentElement.style.getPropertyValue("--splitview-footer-space")),
    top: innerHeight - el.getBoundingClientRect().top,
  }));
/** The phone sheet open on a request with an unsaved note, so a close asks in the footer (which grows to two rows). */
const dirtySheet = async (page: Page) => {
  await page.setViewportSize(PHONE);
  await go(page, "inbox");
  await page.getByTestId("request-r1").click();
  await expect(page.getByTestId("splitview")).toHaveAttribute("data-state", "open");
  await page.getByTestId("request-note").fill("교체 승인");
  await settled(page);
};

test("phone sheet: frozen anywhere in the footer's growth, the toasts are already told where it lands", async ({ page }) => {
  await dirtySheet(page);
  const rest = await footerHeight(page);
  await stretch(page);
  await page.getByRole("button", { name: "목록으로" }).click();
  await expect(page.locator(FOOTER)).toHaveAttribute("data-asking", "");
  const mid: { told: number; top: number }[] = [];
  for (const at of [0.25, 0.5, 0.75]) {
    expect(await seek(page, at, FOOTER)).toBeGreaterThan(0);
    mid.push(await footerSpace(page));
  }
  await release(page);
  await settled(page);
  const end = await footerSpace(page);
  expect(end.top).toBeGreaterThan(rest + 20); // it grew
  expect(Math.abs(end.told - end.top), JSON.stringify(end)).toBeLessThan(1);
  for (const s of mid) expect(Math.abs(s.told - end.top), JSON.stringify(mid)).toBeLessThan(1);
});

test("phone sheet: answering mid-morph turns the footer back from where it is, to its own height", async ({ page }) => {
  await dirtySheet(page);
  const rest = await footerHeight(page);
  await stretch(page);
  await page.getByRole("button", { name: "목록으로" }).click();
  expect(await seek(page, 0.5, FOOTER)).toBeGreaterThan(0);
  const mid = await footerHeight(page);
  expect(mid).toBeGreaterThan(rest + 4);
  await page.getByRole("button", { name: "계속 편집" }).click();
  await expect(page.locator(FOOTER)).not.toHaveAttribute("data-asking");
  await seek(page, 0, FOOTER);
  expect(Math.abs((await footerHeight(page)) - mid), `starts from ${mid}`).toBeLessThan(1);
  await seek(page, 1, FOOTER);
  expect(Math.abs((await footerHeight(page)) - rest), `heads for ${rest}`).toBeLessThan(1);
  await release(page);
  await settled(page);
  expect(await footerHeight(page)).toBe(rest);
  const s = await footerSpace(page);
  expect(Math.abs(s.told - s.top), JSON.stringify(s)).toBeLessThan(1);
});

test("phone sheet: what moves the footer while it morphs is told to the toasts once it lands", async ({ page }) => {
  await dirtySheet(page);
  await stretch(page);
  await page.getByRole("button", { name: "목록으로" }).click();
  await expect(page.locator(FOOTER)).toHaveAttribute("data-asking", "");
  // Mid-morph a safe-area inset appears under the footer (it moves up, its size unchanged) and the window resizes.
  await page.addStyleTag({ content: ".splitview-pane { padding-bottom: 34px !important; }" });
  await page.setViewportSize({ ...PHONE, height: PHONE.height - 1 });
  // The morph then ends on its own, never frozen (a frozen one takes another path): moved near its end, still running.
  await page.locator(FOOTER).evaluate((el) => el.getAnimations().forEach((a) => (a.currentTime = Number(a.effect!.getComputedTiming().endTime) - 50)));
  await expect.poll(() => page.locator(FOOTER).evaluate((el) => el.getAnimations().length)).toBe(0);
  await settled(page);
  const s = await footerSpace(page);
  expect(Math.abs(s.told - s.top), JSON.stringify(s)).toBeLessThan(1);
});
