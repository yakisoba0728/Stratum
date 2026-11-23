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
