import { test, expect, type Page, stretch, seek, release } from "./fixtures";
import { reduceMotion, type Reduce } from "./motion";

// base.css (the global reduced-motion rule, Korean line breaking) and the generated utility breakpoints.

test.beforeEach(async ({ page }) => {
  await page.goto("/#popover");
});

const isOpen = (page: Page, testId: string) => page.getByTestId(testId).evaluate((el) => el.matches(":popover-open"));

for (const how of ["media", "attr"] as Reduce[]) {
  test(`reduced motion (${how}): a popover still fades in, without travel or scale`, async ({ page }) => {
    await reduceMotion(page, how);
    await stretch(page);
    await page.getByTestId("view").click();
    await expect.poll(() => isOpen(page, "view-popover")).toBe(true);
    // The OS setting used to zero this fade from base.css (an earlier layer's !important beats the component's own).
    expect(await seek(page, 0.5, "[data-testid=view-popover]")).toBeGreaterThan(0);
    const mid = await page.getByTestId("view-popover").evaluate((el) => {
      const cs = getComputedStyle(el);
      return { opacity: Number(cs.opacity), scale: cs.scale, translate: cs.translate };
    });
    await release(page);
    expect(mid.opacity).toBeGreaterThan(0.02);
    expect(mid.opacity).toBeLessThan(0.98);
    expect(mid.scale).toMatch(/^(1|none)$/);
    expect(mid.translate).toMatch(/^(0px|none|0px 0px)$/);
  });
}

test("reduced motion: [data-motion-exempt] keeps an app's own transitions, on the element and inside it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const running = await page.evaluate(async () => {
    document.body.insertAdjacentHTML("beforeend", `
      <div id="t-exempt" data-motion-exempt style="transition: opacity 2s linear"><i id="t-inside" style="display: block; transition: opacity 2s linear"></i></div>
      <div id="t-plain" style="transition: opacity 2s linear"></div>`);
    const ids = ["t-exempt", "t-inside", "t-plain"];
    const els = ids.map((id) => document.getElementById(id)!);
    els.forEach((el) => getComputedStyle(el).opacity); // commit the start value
    els.forEach((el) => (el.style.opacity = "0"));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return Object.fromEntries(ids.map((id, i) => [id, els[i]!.getAnimations().length]));
  });
  expect(running).toEqual({ "t-exempt": 1, "t-inside": 1, "t-plain": 0 });
});

test("Korean keep-all text holds its words in a squeezed flex row instead of one syllable per line", async ({ page }) => {
  const r = await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `
      <div id="t-row" style="display: flex; width: 24px; font-size: 14px; line-height: 20px"><span>저장하기</span><span>취소</span></div>`);
    const [a, b] = [...document.querySelectorAll<HTMLElement>("#t-row > span")];
    return { lang: document.documentElement.lang, a: a!.getBoundingClientRect().height, b: b!.getBoundingClientRect().height };
  });
  expect(r.lang).toBe("ko");
  // One line each (the row overflows instead); overflow-wrap: anywhere let each word fold to a syllable per line.
  expect(r.a).toBeLessThanOrEqual(20.5);
  expect(r.b).toBeLessThanOrEqual(20.5);
});

test("max-* breakpoints: the narrower one wins where both match", async ({ page }) => {
  await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", `<div id="t-bp" class="max-md:flex max-sm:grid"></div>`));
  const display = () => page.locator("#t-bp").evaluate((el) => getComputedStyle(el).display);
  await page.setViewportSize({ width: 500, height: 800 });
  await expect.poll(display).toBe("grid");
  await page.setViewportSize({ width: 700, height: 800 });
  await expect.poll(display).toBe("flex");
  await page.setViewportSize({ width: 900, height: 800 });
  await expect.poll(display).toBe("block");
});
