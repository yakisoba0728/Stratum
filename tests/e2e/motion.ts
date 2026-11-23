import { expect, type Page } from "@playwright/test";

export type Reduce = "media" | "attr";
/** Reduced motion the way a user gets it (the OS setting) or an app or test asks for it (`<html data-motion="reduce">`). */
export const reduceMotion = (page: Page, how: Reduce) =>
  how === "media" ? page.emulateMedia({ reducedMotion: "reduce" }) : page.evaluate(() => void (document.documentElement.dataset.motion = "reduce"));

/** A busy mark keeps turning under reduced motion, at half speed: once `selector`'s st-spin runs, samples its rotate every
 *  frame for 300ms. The sampler starts before `act`, so a short loading state is not missed. */
export async function expectSlowSpin(page: Page, selector: string, act: () => Promise<unknown>) {
  const done = page.evaluate(
    (sel) =>
      new Promise<{ angles: string[]; iterations: number; duration: number; slow: number }>((resolve, reject) => {
        const t0 = performance.now(), angles: string[] = [];
        let start = 0;
        const tick = () => {
          const el = document.querySelector(sel);
          const spin = el?.getAnimations().find((a) => (a as CSSAnimation).animationName === "st-spin");
          if (el && spin) {
            start ||= performance.now();
            angles.push(getComputedStyle(el).rotate);
            if (performance.now() - start > 300) {
              const t = spin.effect!.getTiming();
              const raw = getComputedStyle(document.documentElement).getPropertyValue("--dur-slow").trim(); // "320ms", or ".32s" once minified
              const slow = parseFloat(raw) * (/\ds$/.test(raw) ? 1000 : 1);
              return resolve({ angles, iterations: Number(t.iterations), duration: Number(t.duration), slow });
            }
          } else if (performance.now() - t0 > 8000) return reject(new Error(`${sel}: no running st-spin`));
          requestAnimationFrame(tick);
        };
        tick();
      }),
    selector,
  );
  await act();
  const s = await done;
  expect(s.iterations).toBe(Infinity);
  expect(s.duration).toBeCloseTo(s.slow * 6, 0); // every spinner turns once per 3 × --dur-slow normally
  expect(new Set(s.angles).size).toBeGreaterThan(3);
}
