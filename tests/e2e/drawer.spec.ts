import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

const open = (page: Page) => page.locator("dialog.drawer[open]");

test.beforeEach(async ({ page }) => {
  await page.goto("/#drawer");
  await page.evaluate(() => document.fonts.ready);
});

type S = { t: number; open: number; opacity: number; x: number; y: number; w: number; h: number; display: string };
// Records the visible drawer's box and opacity every frame, and at each click (before the page handles it: a busy machine
// can leave many milliseconds of motion between the last frame and the click), until read back.
const sample = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __s: unknown[]; __stop: boolean };
    w.__s = [];
    w.__stop = false;
    const record = () => {
      const el = [...document.querySelectorAll<HTMLDialogElement>("dialog.drawer")].find((d) => getComputedStyle(d).display !== "none");
      if (el) {
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        w.__s.push({ t: performance.now(), open: el.open ? 1 : 0, opacity: +cs.opacity, x: r.x, y: r.y, w: el.offsetWidth, h: el.offsetHeight, display: cs.display });
      }
    };
    addEventListener("click", () => !w.__stop && record(), true);
    const tick = () => {
      record();
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
const samples = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __s: S[]; __stop: boolean };
    w.__stop = true;
    return w.__s;
  });
// The visible drawer now, or null once it is hidden.
const now = (page: Page) =>
  page.evaluate((): S | null => {
    const el = [...document.querySelectorAll<HTMLDialogElement>("dialog.drawer")].find((d) => getComputedStyle(d).display !== "none");
    if (!el) return null;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return { t: 0, open: el.open ? 1 : 0, opacity: +cs.opacity, x: r.x, y: r.y, w: el.offsetWidth, h: el.offsetHeight, display: cs.display };
  });

test("slides in from the end edge; Escape closes and focus returns to the opener @cross", async ({ page }) => {
  const opener = page.getByTestId("open-end");
  await stretch(page);
  await opener.click();
  // Fine steps: ease-emph does most of the slide early.
  const s = (await scrub(page, "dialog.drawer[open]", 32, () => now(page))).filter((x) => x !== null);
  await release(page);
  await settled(page);
  const d = page.getByRole("dialog", { name: "알림" });
  await expect(d).toBeVisible();
  const vw = page.viewportSize()!.width;
  const box = (await d.boundingBox())!;
  expect(Math.round(box.x + box.width)).toBe(vw); // attached to the right edge, full height
  expect(Math.round(box.y)).toBe(0);
  expect(Math.round(box.height)).toBe(page.viewportSize()!.height);
  // Mid-entrance it is part-way in from the right, opaque and at full size (it slides; it doesn't fade or grow).
  const mid = s.filter((x) => x.open && x.x > box.x + 4 && x.x < vw - 4);
  expect(mid.length, JSON.stringify(s)).toBeGreaterThan(2);
  for (const x of mid) {
    expect(x.opacity).toBe(1);
    expect(x.w).toBe(Math.round(box.width));
  }
  for (let i = 1; i < s.length; i++) expect(s[i].x, JSON.stringify(s.slice(Math.max(0, i - 4), i + 3))).toBeLessThanOrEqual(s[i - 1].x + 0.5); // only moves left
  await expect(d.getByRole("button", { name: "닫기" }).first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(open(page)).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("closing slides back out at full size, without a blink or a jump", async ({ page }) => {
  await page.getByTestId("open-end").click();
  await settled(page);
  const before = await open(page).evaluate((el: HTMLElement) => ({ w: el.offsetWidth, h: el.offsetHeight, x: el.getBoundingClientRect().x }));
  await stretch(page);
  await page.keyboard.press("Escape");
  // Few steps, read at once: in WebKit and Firefox only a real-time timer (the stretched --dur) holds the closing panel.
  const s = (await scrub(page, "dialog.drawer", 10, () => now(page))).filter((x) => x !== null);
  await release(page);
  const leaving = s.filter((x) => !x.open);
  expect(leaving.length, JSON.stringify(s)).toBeGreaterThan(2);
  const mid = leaving.filter((x) => x.x > before.x + 2);
  expect(mid.length, JSON.stringify(s)).toBeGreaterThan(0);
  for (const x of leaving) {
    expect(x.display).toBe("flex");
    expect(x.opacity).toBe(1);
    expect(x.w).toBe(before.w);
    expect(x.h).toBe(before.h);
  }
  // Only moves right: never back to the open position, never ahead of itself.
  for (let i = 1; i < leaving.length; i++) expect(leaving[i].x).toBeGreaterThanOrEqual(leaving[i - 1].x - 0.5);
  await expect(open(page)).toHaveCount(0);
});

test("at real speed the exit runs out to the edge before it is gone @chromium", async ({ page }) => {
  await page.getByTestId("open-end").click();
  await settled(page);
  // How the exit slide ends: run out (transitionend) or cut off when the panel is hidden (transitioncancel). Read from the
  // transition itself rather than the last painted frame, which a busy machine can leave mid-slide by skipping frames.
  await open(page).evaluate((d) => {
    const w = window as unknown as { __end: string[] };
    w.__end = [];
    for (const type of ["transitionend", "transitioncancel"])
      d.addEventListener(type, (e) => (e as TransitionEvent).propertyName === "translate" && w.__end.push(type));
  });
  await sample(page);
  await page.keyboard.press("Escape");
  await expect(open(page)).toHaveCount(0);
  await page.waitForFunction(() => ![...document.querySelectorAll("dialog.drawer")].some((d) => getComputedStyle(d).display !== "none"));
  const leaving = (await samples(page)).filter((x) => !x.open);
  expect(leaving.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as unknown as { __end: string[] }).__end)).toEqual(["transitionend"]);
});

test("reopening mid-close turns around from where it is @cross", async ({ page }) => {
  const opener = page.getByTestId("open-end");
  await opener.click();
  await settled(page);
  const from = (await now(page))!;
  await stretch(page);
  await page.keyboard.press("Escape");
  await seek(page, 0.5, "dialog.drawer");
  const leaving = (await now(page))!; // where it is at the click
  expect(leaving.open).toBe(0);
  expect(leaving.x, JSON.stringify({ from, leaving })).toBeGreaterThan(from.x + 2); // it really was on its way out
  await opener.click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const turned = (await now(page))!;
  // It picks up from where the exit left it and only moves back in: no jump off-screen and slide again.
  expect(turned.open).toBe(1);
  expect(turned.x, JSON.stringify({ leaving, turned })).toBeLessThanOrEqual(leaving.x + 2);
  const back = (await scrub(page, "dialog.drawer[open]", 24, () => now(page))).filter((x) => x !== null);
  await release(page);
  expect(back[0].x, JSON.stringify({ leaving, back })).toBeLessThanOrEqual(leaving.x + 2);
  for (let i = 1; i < back.length; i++) expect(back[i].x, JSON.stringify(back)).toBeLessThanOrEqual(back[i - 1].x + 0.5);
  await settled(page);
  await expect(page.getByRole("dialog", { name: "알림" })).toBeVisible();
});

test("each side attaches to its edge; size sets the width", async ({ page }) => {
  const vw = page.viewportSize()!.width, vh = page.viewportSize()!.height;
  await page.getByTestId("open-start").click();
  await settled(page);
  let b = (await open(page).boundingBox())!;
  expect([Math.round(b.x), Math.round(b.y), Math.round(b.height)]).toEqual([0, 0, vh]);
  expect(Math.round(b.width)).toBe(320);
  await page.keyboard.press("Escape");
  await expect(open(page)).toHaveCount(0);

  await page.getByTestId("open-top").click();
  await settled(page);
  b = (await open(page).boundingBox())!;
  expect([Math.round(b.x), Math.round(b.y), Math.round(b.width)]).toEqual([0, 0, vw]);
  expect(b.height).toBeLessThan(vh / 2); // fits its content
  await page.keyboard.press("Escape");
  await expect(open(page)).toHaveCount(0);

  await page.getByTestId("open-bottom").click();
  await settled(page);
  b = (await open(page).boundingBox())!;
  expect([Math.round(b.x), Math.round(b.y + b.height), Math.round(b.width)]).toEqual([0, vh, vw]);
  await page.keyboard.press("Escape");
  await expect(open(page)).toHaveCount(0);

  await page.getByTestId("open-form").click();
  await settled(page);
  b = (await open(page).boundingBox())!;
  expect(Math.round(b.width)).toBe(560);
});

test("a backdrop click closes; Tab stays inside @cross", async ({ page }) => {
  await page.getByTestId("open-end").click();
  await settled(page);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(() => {
      const a = document.activeElement;
      return !a || a === document.body || !!a.closest("dialog.drawer[open]");
    });
    expect(inside).toBe(true);
  }
  await page.mouse.click(40, 300);
  await expect(open(page)).toHaveCount(0);
});

test("a dialog on top takes Escape first; closing both together lets the page scroll again @cross", async ({ page }) => {
  await page.getByTestId("open-form").click();
  await settled(page);
  await expect(page.getByRole("textbox", { name: "제목" })).toBeFocused();
  await page.keyboard.press("Escape"); // the drawer asks first
  const confirm = page.getByRole("alertdialog", { name: "저장하지 않고 닫을까요?" });
  await expect(confirm).toBeVisible();
  await settled(page);
  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();
  await expect(open(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(confirm).toBeVisible();
  await settled(page);
  await confirm.getByRole("button", { name: "버리기" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.getByTestId("log")).toHaveText("변경 내용을 버렸습니다.");
  await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  await expect(page.getByTestId("open-form")).toBeFocused();
});

test("a bottom drawer follows a drag on its handle: a short one springs back, a long one closes", async ({ page }) => {
  await page.getByTestId("open-bottom").click();
  await settled(page);
  const d = open(page);
  const top = (await d.boundingBox())!.y;
  const handle = (await d.locator(".drawer-handle").boundingBox())!;
  const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 30, { steps: 5 });
  expect(Math.round((await d.boundingBox())!.y - top)).toBe(30); // follows the pointer 1:1
  await page.waitForTimeout(200); // held still before letting go: not a flick
  await page.mouse.up();
  await settled(page);
  await expect(d).toHaveCount(1);
  expect(Math.round((await d.boundingBox())!.y)).toBe(Math.round(top));

  const h = (await d.boundingBox())!.height;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + h * 0.6, { steps: 12 });
  await page.mouse.up();
  await expect(open(page)).toHaveCount(0);
  await expect(page.getByTestId("open-bottom")).toBeFocused();
});

test("reduced motion: no travel, only a fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page);
  await page.getByTestId("open-end").click();
  // Frozen through what does animate (the backdrop's fade): the panel is where it ends up at every moment.
  const s = (await scrub(page, "dialog.drawer[open]", 12, () => now(page))).filter((x) => x !== null);
  await release(page);
  await settled(page);
  const final = (await now(page))!;
  for (const x of s) expect(x.x).toBe(final.x);
  await page.keyboard.press("Escape");
  await expect(open(page)).toHaveCount(0);
});

test("no axe violations while open @chromium", async ({ page }) => {
  await page.getByTestId("open-end").click();
  await settled(page);
  const r = await new AxeBuilder({ page }).include("dialog.drawer[open]").analyze();
  expect(r.violations).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByTestId("open-bottom").click();
  await settled(page);
  const r2 = await new AxeBuilder({ page }).analyze();
  expect(r2.violations).toEqual([]);
});

test("a trigger opens it without state; Drawer.Close closes it, focus returns to the trigger, and it reopens @cross", async ({ page }) => {
  const t = page.getByTestId("trigger-help");
  const d = page.getByTestId("drawer-help");
  await expect(t).toHaveAttribute("aria-haspopup", "dialog");
  await expect(t).toHaveAttribute("aria-controls", (await d.getAttribute("id"))!);
  for (let i = 0; i < 2; i++) {
    await expect(t).toHaveAttribute("aria-expanded", "false");
    await t.click();
    await expect(d).toHaveAttribute("open", "");
    await expect(d).toHaveAttribute("data-side", "start");
    await expect(t).toHaveAttribute("aria-expanded", "true");
    await settled(page);
    await page.getByTestId("help-close").click();
    await expect(open(page)).toHaveCount(0);
    await expect(t).toBeFocused();
    await settled(page);
  }
  // Escape too hands focus back to the trigger.
  await t.click();
  await settled(page);
  await page.keyboard.press("Escape");
  await expect(open(page)).toHaveCount(0);
  await expect(t).toBeFocused();
});
