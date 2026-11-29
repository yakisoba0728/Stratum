import { test, expect, settled, stretch, seek, release } from "./fixtures";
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

test("pressing shrinks the button mid-press and it springs back", async ({ page }) => {
  const b = page.getByTestId("primary-md");
  const box = (await b.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await stretch(page);
  await page.mouse.down();
  await seek(page, 0.1, '[data-testid="primary-md"]');
  const pressed = Number(await b.evaluate((el) => getComputedStyle(el).scale));
  expect(pressed).toBeLessThan(1);
  expect(pressed).toBeGreaterThan(0.96); // on its way to --press, not there at once
  await release(page);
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

test("an icon button is square and as tall as a Button of the same size (md 40px, sm 34px)", async ({ page }) => {
  const box = (id: string) => page.getByTestId(id).evaluate((el: HTMLElement) => [el.offsetWidth, el.offsetHeight]);
  expect(await box("icon-md")).toEqual([40, 40]);
  expect((await box("beside-md"))[1]).toBe(40);
  expect(await box("icon-sm")).toEqual([34, 34]);
  expect((await box("beside-sm"))[1]).toBe(34);
});

test("icon button loading: Button's spinner replaces the icon, size and colour stay, focus stays, presses are ignored", async ({ page }) => {
  const b = page.getByTestId("icon-busy");
  // Every press records whether the button was busy when it landed (a capture listener on the button runs before
  // React's handler), so the count below holds however slow the machine is.
  await b.evaluate((el) => {
    const w = window as unknown as { __states: (string | null)[] };
    w.__states = [];
    el.addEventListener("click", () => w.__states.push(el.getAttribute("aria-busy")), true);
  });
  const read = () =>
    b.evaluate((el: HTMLElement) => {
      const cs = getComputedStyle(el);
      const spinner = el.querySelector<HTMLElement>(".btn-spinner");
      return {
        busy: el.getAttribute("aria-busy"), disabled: el.getAttribute("aria-disabled"), focused: el === document.activeElement,
        spinner: spinner ? [spinner.offsetWidth, spinner.offsetHeight] : null, icon: !!el.querySelector("svg"),
        size: [el.offsetWidth, el.offsetHeight], color: cs.color, bg: cs.backgroundColor, opacity: cs.opacity,
      };
    });
  await page.mouse.move(5, 5);
  await b.focus();
  const before = await read();
  expect(before).toMatchObject({ busy: null, disabled: null, focused: true, spinner: null, icon: true, size: [40, 40], opacity: "1" });
  await page.keyboard.press("Enter");
  // Read in one frame: loading only lasts 1.5s. The spinner is Button's (the icon size), and nothing else changes.
  await expect.poll(read).toEqual({ ...before, busy: "true", disabled: "true", spinner: [18, 18], icon: false });
  await page.keyboard.press("Enter");
  await b.click();
  await expect(b).not.toHaveAttribute("aria-busy", { timeout: 3000 });
  await expect(b).toBeFocused();
  const states = await page.evaluate(() => (window as unknown as { __states: (string | null)[] }).__states);
  expect(states).toContain("true");
  await expect(page.getByTestId("synced")).toHaveText(`동기화 ${states.filter((s) => s !== "true").length}번`);
});

for (const how of ["media", "attr"] as const) {
  test(`reduced motion (${how}): an icon button's loading spinner keeps turning, at half speed @chromium`, async ({ page }) => {
    await reduceMotion(page, how);
    await expectSlowSpin(page, ".icon-btn .btn-spinner", () => page.getByTestId("icon-busy").click());
  });
}

// Button / IconButton with href: an <a> that looks exactly like the button of the same variant and size.
test("href: a link with the same box and colours as the button of its variant and size", async ({ page }) => {
  const look = (id: string) => page.getByTestId(id).evaluate((el: HTMLElement) => {
    const s = getComputedStyle(el);
    return { tag: el.tagName, h: el.offsetHeight, bg: s.backgroundColor, color: s.color, radius: s.borderRadius, decoration: s.textDecorationLine, weight: s.fontWeight };
  });
  const link = await look("link-primary"), button = await look("primary-md");
  expect(link.tag).toBe("A");
  expect({ ...link, tag: "" }).toEqual({ ...button, tag: "" });
  expect(link.decoration).toBe("none");
  expect((await look("link-sm")).h).toBe(34);
  expect(await page.getByTestId("link-icon").evaluate((el: HTMLElement) => [el.tagName, el.offsetWidth, el.offsetHeight, getComputedStyle(el).textDecorationLine])).toEqual(["A", 40, 40, "none"]);
  // Following one stays on the page (the demo links point at it), and Enter follows it too.
  await page.getByTestId("link-secondary").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#button$/);
});

test("href: a disabled link looks disabled, has no href, ignores presses and is skipped by Tab; enabled again it is a link", async ({ page }) => {
  const off = page.getByTestId("link-disabled");
  await expect(off).not.toHaveAttribute("href");
  await expect(off).toHaveAttribute("aria-disabled", "true");
  await expect(off).toHaveAttribute("role", "link");
  // The disabled look of a filled button: the neutral fill and the disabled text colour, at full opacity.
  const token = (name: string) => page.evaluate((name) => {
    const i = document.body.appendChild(document.createElement("i"));
    i.style.backgroundColor = `var(${name})`;
    i.style.color = `var(${name})`;
    const s = getComputedStyle(i), c = [s.backgroundColor, s.color] as const;
    i.remove();
    return c;
  }, name);
  const look = () => off.evaluate((el) => { const s = getComputedStyle(el); return [s.backgroundColor, s.color, s.opacity]; });
  expect(await look()).toEqual([(await token("--color-fill"))[0], (await token("--color-text-disabled"))[1], "1"]);
  expect(await off.evaluate((el) => getComputedStyle(el).cursor)).toBe("default");
  // No hover fill under the pointer.
  const bg = await off.evaluate((el) => getComputedStyle(el).backgroundColor);
  await off.hover();
  await settled(page);
  expect(await off.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(bg);
  // Tab goes from the link before it straight past it.
  await page.getByTestId("link-icon").focus();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("link-loading")).toBeFocused();
  await page.getByTestId("toggle-link").click();
  await expect(off).toHaveAttribute("href", "#button");
  await expect(off).not.toHaveAttribute("aria-disabled");
  // Back to the primary look (the colours ease over, so wait for the end rather than read mid-transition).
  await settled(page);
  expect(await look()).toEqual([(await token("--color-accent"))[0], (await token("--color-accent-text"))[1], "1"]);
});

test("href: a loading link keeps keyboard focus and its colour, and Enter does nothing until it is done", async ({ page }) => {
  const l = page.getByTestId("link-loading");
  const bg = await l.evaluate((el) => getComputedStyle(el).backgroundColor);
  await l.focus();
  await page.keyboard.press("Enter");
  // Read together: loading lasts 1.5s.
  await expect.poll(() => l.evaluate((el) => [el.getAttribute("aria-busy"), el.getAttribute("href"), el === document.activeElement, getComputedStyle(el).opacity])).toEqual(["true", null, true, "1"]);
  // Once any colour transition has landed (mid-way Chromium serialises the colour in the interpolation space, oklab).
  await settled(page);
  expect(await l.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(bg);
  await expect(l).not.toHaveAttribute("aria-busy", { timeout: 3000 });
  await expect(l).toBeFocused();
  await expect(l).toHaveAttribute("href", "#button");
});
