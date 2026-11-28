import { test as base, expect, type Page } from "@playwright/test";

// The playground loads each page's code on demand, so a page is usable a moment after `load`. goto and reload here also
// wait for <html data-page> (set by playground/main.tsx once the page has rendered); hash-only gotos are covered too.
const ready = (page: Page) =>
  page.waitForFunction(() => {
    if (location.pathname !== "/") return true; // decide.html and other stand-alone pages render synchronously
    const want = location.hash.slice(1), at = document.documentElement.dataset.page;
    return !!at && (!want || at === want);
  });

export const test = base.extend({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page), reload = page.reload.bind(page);
    page.goto = async (...args) => { const r = await goto(...args); await ready(page); return r; };
    page.reload = async (...args) => { const r = await reload(...args); await ready(page); return r; };
    await use(page);
  },
});
export { expect };
export type { Page, Locator, ConsoleMessage, TestInfo } from "@playwright/test";

/**
 * Waits until nothing finite is animating on the page (CSS transitions, CSS animations, WAAPI), then one more frame.
 * Use it instead of a fixed sleep after an action whose motion must finish; keep a fixed wait only where the time
 * itself is what is tested (a delay, a lifetime, "nothing happens for N ms").
 */
export async function settled(page: Page, timeout = 5000) {
  // Two frames first: right after an action the transition it causes may not have started yet.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  // Long ones (a toast's 5–8 s countdown, a spinner) are not waited for: only UI motion, which is well under 1.5 s.
  await page.waitForFunction(
    () => document.getAnimations().every((a) => {
      const t = a.effect?.getComputedTiming();
      return a.playState !== "running" || !t || t.iterations === Infinity || Number(t.duration) * Number(t.iterations ?? 1) > 1500;
    }),
    undefined,
    { timeout, polling: "raf" },
  );
  await page.evaluate(() => new Promise(requestAnimationFrame));
}

/**
 * Motion without the clock: pauses the animations now running under `selector` (CSS transitions, CSS animations and
 * WAAPI, the element and its subtree; the whole document when omitted) and seeks each to `at` of its own run (0 = start,
 * 1 = end, after its delay), or with `{ ms }` each to that many ms of its own clock, delay included (animations an action
 * started together then stay in step, so a later or longer one shows where it really is). Computed styles then show that
 * moment, on any host speed. Without a selector, long ones
 * (over 1.5 s: a toast's countdown) are left alone. Returns how many it froze; 0 means nothing was moving yet or any more.
 * Call `release(page)` to let them finish.
 */
export async function seek(page: Page, at: number | { ms: number }, selector?: string) {
  // Two frames: the transition an action causes starts on the next style update.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return page.evaluate(async ([at, selector]) => {
    const scope = selector ? [...document.querySelectorAll(selector)] : [document.documentElement];
    const all = new Set(scope.flatMap((el) => el.getAnimations({ subtree: true })));
    const w = window as unknown as { __frozen?: Animation[] };
    w.__frozen ??= [];
    let n = 0;
    for (const a of all) {
      const t = a.effect?.getComputedTiming();
      if (!t || t.iterations === Infinity) continue;
      const active = Number(t.activeDuration);
      // Without a selector, long ones (a toast countdown) are left alone; with one, everything under it is fair game.
      if ((!selector && active > 1500) || (a.playState !== "running" && !w.__frozen.includes(a))) continue;
      a.pause();
      a.currentTime = typeof at === "number" ? Number(t.delay ?? 0) + Math.min(1, Math.max(0, at)) * active : at.ms;
      if (!w.__frozen.includes(a)) w.__frozen.push(a);
      n++;
    }
    // WebKit applies a pause a moment later: let it land before anyone reads styles.
    await Promise.all([...all].map((a) => a.ready.catch(() => {})));
    await new Promise(requestAnimationFrame);
    return n;
  }, [at, selector] as const);
}

/**
 * Stretches the motion tokens ×20 (or `factor`) before an action, so its animations are surely still running when `seek` looks for
 * them, even on a slow host. Costs no time: `seek` sets the moment, the clock never has to reach it.
 */
export const stretch = (page: Page, factor = 20) =>
  page.evaluate((factor) => {
    const st = document.documentElement.style;
    for (const [k, v] of [["--dur-fast", 120], ["--dur", 180], ["--dur-slow", 320]] as const) st.setProperty(k, `${v * factor}ms`);
  }, factor);

/**
 * The frame sampling of old without the clock: freezes the animations running under `selector` and walks them on one
 * shared clock (`{ ms }`, so delays and staggers keep their order) through `steps` + 1 moments from now to the end of
 * the last one, calling `read` at each. They stay frozen at the end: `release(page)` after.
 */
export async function scrub<T>(page: Page, selector: string, steps: number, read: () => Promise<T>) {
  expect(await seek(page, 0, selector), `nothing animating under ${selector}`).toBeGreaterThan(0);
  const [from, to] = await page.evaluate(() => {
    const all = (window as unknown as { __frozen: Animation[] }).__frozen;
    return [Math.min(...all.map((a) => Number(a.currentTime))), Math.max(...all.map((a) => Number(a.effect!.getComputedTiming().endTime)))];
  });
  const out: T[] = [];
  for (let i = 0; i <= steps; i++) {
    await seek(page, { ms: from + ((to - from) * i) / steps }, selector);
    out.push(await read());
  }
  return out;
}

/** Lets the animations `seek` froze run to their end, and puts the motion tokens `stretch` changed back. */
export async function release(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __frozen?: Animation[] };
    for (const a of w.__frozen ?? []) if (a.playState !== "finished" && a.playState !== "idle") a.finish();
    w.__frozen = [];
    for (const k of ["--dur-fast", "--dur", "--dur-slow"]) document.documentElement.style.removeProperty(k);
  });
}
