import { test, expect, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import { expectSlowSpin, reduceMotion } from "./motion.js";

test.beforeEach(async ({ page }) => {
  await page.goto("/#button");
  await page.evaluate(() => document.fonts.ready);
});

test("click with a real pointer counts once", async ({ page }) => {
  await page.getByTestId("primary-md").click();
  await expect(page.getByTestId("count")).toHaveText("눌린 횟수 1");
});

test("pressing shrinks the button mid-press and it springs back @chromium", async ({ page }) => {
  const b = page.getByTestId("primary-md");
  const box = (await b.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(200);
  const pressed = await b.evaluate((el) => getComputedStyle(el).scale);
  expect(Number(pressed)).toBeLessThan(1);
  await page.mouse.up();
  await settled(page);
  expect(await b.evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(1|none)$/);
});

test("loading keeps the width and shows a spinner", async ({ page }) => {
  const b = page.getByTestId("busy");
  // The layout box (the bounding box also carries the press scale, still springing back after the click), read in the
  // same frame as the busy state: loading only lasts 1.5s, which a busy machine can spend between two separate checks.
  const read = () => b.evaluate((el: HTMLElement) => ({ busy: el.getAttribute("aria-busy"), spinner: !!el.querySelector(".btn-spinner")?.getClientRects().length, h: el.offsetHeight }));
  const before = (await read()).h;
  await b.click();
  await expect.poll(read).toEqual({ busy: "true", spinner: true, h: before });
});

test("tokens resolve in both themes and Stratum utilities apply token values", async ({ page }) => {
  // Colours transition (180ms), so wait for the switch to settle before reading.
  const bg = async (theme: string) => {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await settled(page);
    return page.evaluate(() => getComputedStyle(document.querySelector(".btn")!).backgroundColor);
  };
  expect(await bg("light")).toBe("rgb(51, 103, 145)");
  expect(await bg("dark")).toBe("rgb(141, 180, 220)");
  // The token is a live light-dark() expression, not a baked value.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-accent-soft"))).toContain("color-mix");

  // Each utility is compared with an element that reads the token directly, so no engine-specific colour syntax is assumed.
  await page.evaluate(() => {
    document.querySelector("main")!.insertAdjacentHTML("beforeend", `<div id="probe">
      <div id="u-soft" class="bg-accent-soft text-text-hint p-2.5"></div>
      <div id="ref" style="background-color: var(--color-accent-soft); color: var(--color-text-hint)"></div>
      <div id="u-grid" class="grid md:grid-cols-2"><span></span><span></span></div>
      <button id="u-btn" class="btn bg-accent-soft p-2.5">x</button>
    </div>`);
  });
  const read = () => page.evaluate(() => {
    const cs = (id: string) => getComputedStyle(document.getElementById(id)!);
    return {
      soft: cs("u-soft").backgroundColor, hint: cs("u-soft").color, pad: cs("u-soft").padding,
      refSoft: cs("ref").backgroundColor, refHint: cs("ref").color, body: getComputedStyle(document.body).color,
      cols: cs("u-grid").gridTemplateColumns.split(" ").length,
      btnBg: cs("u-btn").backgroundColor, btnPad: cs("u-btn").padding,
    };
  });
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await settled(page);
    const r = await read();
    expect(r.soft).toBe(r.refSoft);
    expect(r.hint).toBe(r.refHint);
    expect(r.hint).not.toBe(r.body);
    expect(r.pad).toBe("10px");
    // A utility beats a component class (utilities sit in a later cascade layer than components).
    expect(r.btnBg).toBe(r.refSoft);
    expect(r.btnPad).toBe("10px");
  }
  // Responsive prefix follows the viewport: md: is ≥768px.
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect.poll(async () => (await read()).cols).toBe(2);
  await page.setViewportSize({ width: 600, height: 800 });
  await expect.poll(async () => (await read()).cols).toBe(1);
});

test("no axe violations on the page @chromium", async ({ page }) => {
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test("loading keeps keyboard focus on the button (aria-disabled, not disabled)", async ({ page }) => {
  const b = page.getByTestId("busy");
  await b.focus();
  await page.keyboard.press("Enter");
  // Read together: loading only lasts 1.5s, which a busy machine can spend between two separate checks.
  await expect.poll(() => b.evaluate((el) => [el.getAttribute("aria-busy"), el.getAttribute("aria-disabled"), el === document.activeElement])).toEqual(["true", "true", true]);
  await expect(b).not.toHaveAttribute("aria-busy", { timeout: 3000 });
  await expect(b).toBeFocused();
});

for (const how of ["media", "attr"] as const) {
  test(`reduced motion (${how}): the loading spinner keeps turning, at half speed @chromium`, async ({ page }) => {
    await reduceMotion(page, how);
    await expectSlowSpin(page, ".btn-spinner", () => page.getByTestId("busy").click());
  });
}
