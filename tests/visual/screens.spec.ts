import { test, expect, type Page, type PlaywrightTestOptions } from "@playwright/test";
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { settled, stretch } from "../e2e/fixtures";
import { LOG, OUT, PLAYGROUND, ROOT, SITE } from "./servers";

// Screenshots for visual review, not a comparison: every route of the explorer site (site/) and every playground page,
// a few open overlays (states/) and frames of a few entrances (motion/). Each shot waits for its page, fonts and motion,
// and is logged with its size, loaded fonts and page errors (index.json). Run it on CI: scripts/ci-visual.sh.
//
//   site/<route>-<viewport>-<theme>.png        every route: desktop light/dark, phone light (home: phone dark too)
//   playground/<page>-<viewport>-<theme>.png   every page: desktop light/dark, phone light
//   states/<name>.png                          one open overlay, viewport only
//   motion/<name>-<t>.png                      one entrance frozen at t = 0, 0.25, 0.5, 0.75, 1 (motion tokens ×20)
//
// SCREENS (comma or space separated) narrows a run: a route or page id (home, button: both apps), an app (site,
// playground), a group (states, motion), or a state/strip name (dialog, toasts, drawer-in).

type Theme = "light" | "dark";
type Viewport = "desktop" | "phone";
type App = "site" | "playground";

const VIEWPORTS: Record<Viewport, Partial<PlaywrightTestOptions>> = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
// Taller than this is cut, with the full height in index.json as `clipped` (an image reader shrinks a longer strip to nothing).
const MAX_HEIGHT = 12_000;
const STEPS = [0, 0.25, 0.5, 0.75, 1];

/* ---------- What to shoot: read from each app's own page list ---------- */

// site/lib/registry.ts: one `p("<id>", "<title>", …, () => import("../pages/<id>"), …)` per page (the router reads it too).
const registry = readFileSync(resolve(ROOT, "site/lib/registry.ts"), "utf8");
const SITE_ROUTES = [...registry.matchAll(/^\s*p\(\s*"([\w-]+)",/gm)].map((m) => m[1]!);
const loaders = registry.match(/import\("\.\.\/pages\//g)?.length ?? 0;
if (!SITE_ROUTES.length || SITE_ROUTES.length !== loaders)
  throw new Error(`site/lib/registry.ts: ${SITE_ROUTES.length} page ids for ${loaders} loaders; update the pattern in ${import.meta.filename}`);
// playground/main.tsx: every playground/pages/*.tsx is a page, at #<file name>.
const PLAYGROUND_PAGES = readdirSync(resolve(ROOT, "playground/pages")).filter((f) => f.endsWith(".tsx")).map((f) => f.slice(0, -4)).sort();

const only = (process.env.SCREENS ?? "").split(/[\s,]+/).filter(Boolean);
const wanted = (...keys: string[]) => !only.length || keys.some((k) => only.includes(k));

/* ---------- Opening a page ---------- */

/** Page errors and console errors while the test runs, for index.json. */
function watch(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

/** The site at #/<route> in `theme`: saved the way its theme menu saves it, so the first paint is already right. */
async function openSite(page: Page, route: string, theme: Theme) {
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((t) => { try { localStorage.setItem("stratum-site-theme", t); } catch { /* no storage */ } }, theme);
  await page.goto(`${SITE}/#/${route}`);
  // Rendered: the landing page or a docs page column is there and its lazy page has replaced the loading skeleton.
  await page.waitForFunction(() => !!document.querySelector(".site-home, .site-content") && !document.querySelector('[aria-label="페이지를 불러오는 중"]'));
  await expect(page).not.toHaveTitle(/없는 페이지/);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/** A playground page in `theme`, picked in its own theme select (App drops a data-theme set before it mounts). */
async function openPlayground(page: Page, id: string, theme: Theme) {
  await page.emulateMedia({ colorScheme: theme });
  await page.goto(`${PLAYGROUND}/#${id}`);
  await expect(page.locator("html")).toHaveAttribute("data-page", id); // playground/main.tsx: set once the page rendered
  await page.getByTestId("pg-theme").selectOption(theme);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

const open = (page: Page, app: App, route: string, theme: Theme) => (app === "site" ? openSite(page, route, theme) : openPlayground(page, route, theme));
const frame = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** Fonts (the Pretendard subsets load as glyphs appear) and motion done. Returns false if motion never settled. */
async function calm(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  const still = await settled(page, 8_000).then(() => true, () => false);
  await page.evaluate(() => document.fonts.ready);
  return still;
}

/**
 * Full page: grows the viewport until nothing scrolls, so a page that scrolls inside its own frame (the site's AppShell
 * main column) is shot whole as well as one that scrolls the document. A scroller counts when it is page-sized (most of
 * the height, half the width, on screen), not a code block or a list inside the page.
 */
async function fit(page: Page) {
  const { width, height: start } = page.viewportSize()!;
  let height = start;
  for (let i = 0; i < 6 && height < MAX_HEIGHT; i++) {
    const over = await page.evaluate(() => {
      let most = document.documentElement.scrollHeight - innerHeight;
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        if (el.scrollHeight - el.clientHeight < 2 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
        const r = el.getBoundingClientRect();
        if (r.height < innerHeight * 0.7 || r.width < innerWidth * 0.5 || r.right <= 0 || r.left >= innerWidth) continue;
        most = Math.max(most, el.scrollHeight - el.clientHeight);
      }
      return Math.ceil(most);
    });
    if (over < 2) break;
    height = Math.min(MAX_HEIGHT, height + over);
    await page.setViewportSize({ width, height });
    await frame(page);
  }
}

/* ---------- Writing a shot ---------- */

interface Meta { kind: "page" | "state" | "motion"; app: App; route: string; viewport: Viewport; theme: Theme; t?: number }

async function save(page: Page, file: string, meta: Meta, errors: string[], still: boolean, full: boolean) {
  // A page longer than MAX_HEIGHT even after fit() (the document itself runs on) is cut there.
  const long = full ? await page.evaluate(() => document.documentElement.scrollHeight) : 0;
  const clipped = long > MAX_HEIGHT;
  const png = await page.screenshot({
    fullPage: full,
    clip: clipped ? { x: 0, y: 0, width: page.viewportSize()!.width, height: MAX_HEIGHT } : undefined,
    caret: "hide",
    // Pages: finish what is left and stop endless loops (spinners, shimmer) so a shot is the same each run. Overlays
    // and frames are shot as they stand (a frozen frame must not be fast-forwarded).
    animations: meta.kind === "page" ? "disabled" : "allow",
  });
  const path = resolve(OUT, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, png);
  const info = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    fonts: [...new Set([...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/^"|"$/g, "")))],
    pretendard: document.fonts.check('16px "Pretendard Variable"', "가"),
  }));
  // PNG header: width and height are the big-endian words at bytes 16 and 20.
  const entry = { file, ...meta, ...info, width: png.readUInt32BE(16), height: png.readUInt32BE(20), ...(clipped && { clipped: long }), settled: still, errors };
  appendFileSync(LOG, JSON.stringify(entry) + "\n");
}

/* ---------- Pages ---------- */

const pages: { app: App; route: string; name: string; viewport: Viewport; theme: Theme }[] = [];
for (const route of ["", ...SITE_ROUTES]) {
  const name = route || "home";
  for (const [viewport, theme] of [["desktop", "light"], ["desktop", "dark"], ["phone", "light"]] as const) pages.push({ app: "site", route, name, viewport, theme });
  if (!route) pages.push({ app: "site", route, name, viewport: "phone", theme: "dark" });
}
for (const id of PLAYGROUND_PAGES)
  for (const [viewport, theme] of [["desktop", "light"], ["desktop", "dark"], ["phone", "light"]] as const) pages.push({ app: "playground", route: id, name: id, viewport, theme });

for (const s of pages) {
  if (!wanted(s.app, s.name, `${s.app}/${s.name}`)) continue;
  const file = `${s.app}/${s.name}-${s.viewport}-${s.theme}.png`;
  test.describe(() => {
    test.use(VIEWPORTS[s.viewport]);
    test(file, async ({ page }) => {
      const errors = watch(page);
      await open(page, s.app, s.route, s.theme);
      await calm(page);
      await fit(page);
      const still = await calm(page);
      await save(page, file, { kind: "page", app: s.app, route: s.name, viewport: s.viewport, theme: s.theme }, errors, still, true);
    });
  });
}

/* ---------- Interaction states: one open overlay each ---------- */

const isOpen = (page: Page, selector: string, timeout = 5_000) => page.waitForSelector(selector, { state: "visible", timeout });

/** Moves the pointer onto the front toast with real steps (the stack fans out on hover). */
async function hoverToasts(page: Page) {
  const boxes = await page.locator(".toast:not([data-leaving])").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
  const front = boxes.sort((a, b) => b.bottom - a.bottom)[0]!;
  await page.mouse.move(front.x + front.width / 2, front.bottom - 10, { steps: 4 });
}

interface State { name: string; app: App; route: string; viewport?: Viewport; theme?: Theme; act: (page: Page) => Promise<unknown> }
const openDialog = async (page: Page) => { await page.getByTestId("open-confirm").click(); await isOpen(page, "dialog.dialog[open]"); };
const openSiteDialog = async (page: Page) => { await page.locator(".site-play .site-stage button").first().click(); await isOpen(page, "dialog.dialog[open]"); };
const openPopover = async (page: Page) => { await page.getByTestId("view").click(); await isOpen(page, "[data-testid=view-popover]:popover-open"); };
const openPalette = async (page: Page) => { await page.locator(".site-search").click(); await isOpen(page, "dialog[open]"); };
const STATES: State[] = [
  { name: "dialog", app: "playground", route: "dialog", act: openDialog },
  { name: "dialog-dark", app: "playground", route: "dialog", theme: "dark", act: openDialog },
  { name: "dialog-phone", app: "playground", route: "dialog", viewport: "phone", act: openDialog },
  { name: "dialog-site", app: "site", route: "dialog", act: openSiteDialog },
  { name: "dialog-site-phone", app: "site", route: "dialog", viewport: "phone", act: openSiteDialog },
  {
    name: "drawer", app: "playground", route: "drawer",
    act: async (page) => { await page.getByTestId("open-end").click(); await isOpen(page, "dialog.drawer[open]"); },
  },
  {
    // The 보기 menu with 공유 ▸ open beside it: hovered, or from the keyboard if hover did not open it.
    name: "menu-submenu", app: "playground", route: "menu",
    act: async (page) => {
      await page.getByTestId("view").click();
      await isOpen(page, "[data-testid=view-menu]:popover-open");
      await page.getByTestId("share-trigger").hover();
      const sub = "[data-testid=share-sub]:popover-open";
      if (await isOpen(page, sub, 2_000).then(() => false, () => true)) {
        await page.getByTestId("share-trigger").focus();
        await page.keyboard.press("ArrowRight");
        await isOpen(page, sub);
      }
    },
  },
  { name: "popover", app: "playground", route: "popover", act: openPopover },
  { name: "popover-phone", app: "playground", route: "popover", viewport: "phone", act: openPopover },
  {
    name: "tooltip", app: "playground", route: "tooltip",
    act: async (page) => { await page.getByTestId("bold").hover(); await isOpen(page, "#st-tooltip:popover-open"); },
  },
  {
    name: "combobox", app: "playground", route: "combobox",
    act: async (page) => {
      await page.getByTestId("city").click();
      if (await isOpen(page, ".combobox-list:popover-open", 1_000).then(() => false, () => true)) {
        await page.keyboard.press("ArrowDown");
        await isOpen(page, ".combobox-list:popover-open");
      }
    },
  },
  {
    name: "datepicker", app: "playground", route: "datepicker",
    act: async (page) => {
      await page.getByTestId("form").getByRole("button", { name: "달력 열기" }).first().click();
      await isOpen(page, ".datepicker-panel:popover-open");
    },
  },
  { name: "commandpalette", app: "site", route: "", act: openPalette },
  { name: "commandpalette-dark", app: "site", route: "", theme: "dark", act: openPalette },
  {
    // Six cards (one long), fanned out under the pointer.
    name: "toasts", app: "playground", route: "toast",
    act: async (page) => {
      await page.getByTestId("burst").click();
      await expect(page.locator(".toast:not([data-leaving])")).toHaveCount(5);
      await page.getByTestId("long").click();
      await expect(page.locator(".toast:not([data-leaving])")).toHaveCount(6);
      await settled(page);
      await hoverToasts(page);
      await expect(page.locator(".toaster")).toHaveAttribute("data-expanded");
    },
  },
];

for (const s of STATES) {
  if (!wanted("states", s.name, s.name.split("-")[0]!, s.route || "home", `states/${s.name}`)) continue;
  const file = `states/${s.name}.png`, viewport = s.viewport ?? "desktop", theme = s.theme ?? "light";
  test.describe(() => {
    test.use(VIEWPORTS[viewport]);
    test(file, async ({ page }) => {
      const errors = watch(page);
      await open(page, s.app, s.route, theme);
      await calm(page);
      await s.act(page);
      const still = await calm(page);
      await save(page, file, { kind: "state", app: s.app, route: s.route || "home", viewport, theme }, errors, still, false);
    });
  });
}

/* ---------- Motion strips: one entrance frozen at a few moments ---------- */

/**
 * Pauses every finite animation now running under `selector` (CSS transitions and animations, WAAPI, pseudo-elements
 * included) and returns a function that puts them all at `t` of the whole entrance on one clock, so staggered parts keep
 * their order. A toast's draining time line is left alone (it is its lifetime, not its entrance).
 */
async function freeze(page: Page, selector: string) {
  await frame(page);
  const n = await page.evaluate((selector) => {
    const all = new Set([...document.querySelectorAll(selector)].flatMap((el) => el.getAnimations({ subtree: true })));
    const runs = [...all].filter((a) => {
      const t = a.effect?.getComputedTiming();
      const target = (a.effect as KeyframeEffect | null)?.target;
      return a.playState === "running" && !!t && t.iterations !== Infinity && !target?.closest(".toast-time");
    });
    for (const a of runs) a.pause();
    const end = Math.max(...runs.map((a) => Number(a.effect!.getComputedTiming().endTime)));
    (window as unknown as { __strip: { runs: Animation[]; end: number } }).__strip = { runs, end };
    return runs.length;
  }, selector);
  expect(n, `nothing animating under ${selector}`).toBeGreaterThan(0);
  return (t: number) =>
    page.evaluate(async (t) => {
      const { runs, end } = (window as unknown as { __strip: { runs: Animation[]; end: number } }).__strip;
      for (const a of runs) a.currentTime = end * t;
      await Promise.all(runs.map((a) => a.ready.catch(() => {})));
      await new Promise(requestAnimationFrame);
    }, t);
}

const STRIPS: { name: string; app?: "site" | "playground"; route: string; selector: string; act: (page: Page) => Promise<unknown> }[] = [
  { name: "dialog-open", route: "dialog", selector: "dialog.dialog[open]", act: (page) => page.getByTestId("open-confirm").click() },
  { name: "menu-open", route: "menu", selector: "[data-testid=row-menu-0]", act: (page) => page.getByTestId("row-0").click() },
  { name: "toast-in", route: "toast", selector: ".toaster", act: (page) => page.getByTestId("saved").click() },
  // The same entrance in the site (the landing page's Toast cell), where it is seen first.
  { name: "toast-site", app: "site", route: "", selector: ".toaster", act: (page) => page.getByRole("button", { name: "저장 알림" }).click() },
  // The landing page's mini app switching tabs (일반 → 팀원 → 알림): the frame eases between very different heights.
  { name: "tabs-site", app: "site", route: "", selector: ".site-home-window", act: (page) => page.getByRole("tab", { name: /팀원/ }).click() },
  { name: "tabs-site-back", app: "site", route: "", selector: ".site-home-window", act: async (page) => {
    await page.getByRole("tab", { name: /팀원/ }).click();
    await page.waitForTimeout(1500);
    await page.getByRole("tab", { name: /알림/ }).click();
  } },
  { name: "drawer-in", route: "drawer", selector: "dialog.drawer[open]", act: (page) => page.getByTestId("open-end").click() },
];

for (const s of STRIPS) {
  if (!wanted("motion", s.name, s.name.split("-")[0]!, s.route, `motion/${s.name}`)) continue;
  test.describe(() => {
    test.use(VIEWPORTS.desktop);
    test(`motion/${s.name}`, async ({ page }) => {
      const errors = watch(page);
      await open(page, s.app ?? "playground", s.route, "light");
      await calm(page);
      await stretch(page);
      await s.act(page);
      const at = await freeze(page, s.selector);
      for (const t of STEPS) {
        await at(t);
        await save(page, `motion/${s.name}-${t}.png`, { kind: "motion", app: s.app ?? "playground", route: s.route, viewport: "desktop", theme: "light", t }, errors, true, false);
      }
    });
  });
}
