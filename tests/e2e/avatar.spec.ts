import { test, expect, type Page, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.describe.configure({ timeout: 60_000 });

test.beforeEach(async ({ page }) => {
  // The broken picture fails for sure, whatever the dev server answers for unknown paths.
  await page.route("**/missing/**", (r) => r.abort());
  await page.goto("/#avatar");
  await page.evaluate(() => document.fonts.ready);
});

/** Reads `read(el)` every frame for `ms` on the first element matching `selector`. */
const sample = <T,>(page: Page, selector: string, ms: number, read: string) =>
  page.evaluate(([selector, ms, read]) => new Promise<T[]>((done) => {
    const el = document.querySelector<HTMLElement>(selector)!;
    const fn = new Function("el", `return (${read})(el)`) as (el: HTMLElement) => T;
    const out: T[] = [];
    const t0 = performance.now();
    const tick = () => { out.push(fn(el)); if (performance.now() - t0 < ms) requestAnimationFrame(tick); else done(out); };
    requestAnimationFrame(tick);
  }), [selector, ms, read] as const);

test("pictures load over the initials; a failed one falls back to initials", async ({ page }) => {
  const avatars = page.getByTestId("avatars");
  const jane = avatars.getByRole("img", { name: "Jane Doe" });
  await expect(jane.locator("img")).not.toHaveAttribute("data-pending");
  await expect(jane.locator(".avatar-fallback")).toBeHidden();
  const broken = page.getByTestId("broken");
  await expect(broken).toHaveAccessibleName("박지훈");
  await expect(broken.locator("img")).toHaveCount(0);
  await expect(broken.locator(".avatar-fallback")).toBeVisible();
  await expect(broken).toHaveText("박");
  await expect(avatars.getByRole("img", { name: "이서연" })).toHaveText("이");
  // Sizes: sm 24, md 32, lg 40, xl 56.
  const widths = await avatars.locator(".avatar").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  expect(widths).toEqual([24, 32, 40, 56, 40]);
});

test("the group overlaps its avatars and folds the rest into +N", async ({ page }) => {
  const group = page.getByTestId("group");
  await expect(group).toHaveAccessibleName("프로젝트 참여자");
  await expect(group.locator(".avatar")).toHaveCount(5);
  await expect(group.getByRole("img", { name: "외 3명" })).toHaveText("+3");
  const boxes = await group.locator(".avatar").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, r: r.right })));
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].l).toBeCloseTo(boxes[i - 1].r - 8, 0);
});

test("skeletons shimmer in step, and stand still under reduced motion", async ({ page }) => {
  const read = "(el) => getComputedStyle(el).backgroundPositionX";
  const moving = await sample<string>(page, '[data-testid="card"] .skeleton', 600, read);
  expect(new Set(moving).size).toBeGreaterThan(5);
  const inStep = await page.locator('[data-testid="card"] .skeleton').evaluateAll((els) => new Set(els.map((e) => getComputedStyle(e).backgroundPositionX)).size);
  expect(inStep).toBe(1);
  await expect(page.getByTestId("card")).toHaveAttribute("aria-busy", "true");

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(new Set(await sample<string>(page, '[data-testid="card"] .skeleton', 300, read)).size).toBe(1);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  expect(new Set(await sample<string>(page, '[data-testid="card"] .skeleton', 300, read)).size).toBe(1);

  await page.getByRole("button", { name: "내용 보기" }).click();
  await expect(page.getByTestId("card")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("card").locator(".skeleton")).toHaveCount(0);
});

const fill = "(el) => { const t = el.getBoundingClientRect(), b = el.firstElementChild.getBoundingClientRect(); return Math.round((b.right - t.left) / t.width * 1000) / 10; }";

test("the bar eases to each new value and reports it", async ({ page }) => {
  const upload = page.getByTestId("upload");
  const now = async () => (await sample<number>(page, '[data-testid="upload"]', 0, fill))[0];
  await expect(upload).toHaveAccessibleName("파일 업로드");
  await expect(upload).toHaveAttribute("aria-valuenow", "40");
  expect(await now()).toBeCloseTo(40, 0);
  await stretch(page);
  await page.getByRole("button", { name: "+20%" }).click();
  const f = await scrub(page, '[data-testid="upload"]', 12, now);
  await release(page);
  for (let i = 1; i < f.length; i++) expect(f[i]).toBeGreaterThanOrEqual(f[i - 1] - 0.1);
  expect(f.some((v) => v > 41 && v < 59)).toBe(true);
  await expect(upload).toHaveAttribute("aria-valuenow", "60");
  await expect(page.getByTestId("ring")).toHaveAttribute("aria-valuenow", "60");
  await expect.poll(now, { timeout: 8000 }).toBeCloseTo(60, 0);
});

test("indeterminate bar sweeps and spinner turns; reduced motion holds both still but visible", async ({ page }) => {
  const sync = page.getByTestId("sync");
  await expect(sync).toHaveAccessibleName("동기화 준비 중");
  await expect(sync).not.toHaveAttribute("aria-valuenow");
  const left = "(el) => Math.round(el.firstElementChild.getBoundingClientRect().left)";
  expect(new Set(await sample<number>(page, '[data-testid="sync"]', 600, left)).size).toBeGreaterThan(5);
  const turn = "(el) => getComputedStyle(el).rotate";
  expect(new Set(await sample<string>(page, '[data-testid="spinner"]', 400, turn)).size).toBeGreaterThan(5);

  for (const mode of ["media", "attr"] as const) {
    if (mode === "media") await page.emulateMedia({ reducedMotion: "reduce" });
    else { await page.emulateMedia({ reducedMotion: "no-preference" }); await page.evaluate(() => (document.documentElement.dataset.motion = "reduce")); }
    expect(new Set(await sample<number>(page, '[data-testid="sync"]', 300, left)).size).toBe(1);
    // The spinner keeps turning (slower) under reduced motion: the test at the end of this file checks that.
    // Resting: a faint full track, not an empty one.
    const rest = await sync.evaluate((el) => {
      const b = el.firstElementChild as HTMLElement;
      return { w: b.getBoundingClientRect().width / el.getBoundingClientRect().width, o: +getComputedStyle(b).opacity };
    });
    expect(rest.w).toBeCloseTo(1, 1);
    expect(rest.o).toBeGreaterThan(0.2);
  }
});

test("no axe violations @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("button", { name: "내용 보기" }).click();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});

test("coming back to the page keeps the (cached) pictures", async ({ page }) => {
  await page.evaluate(() => (location.hash = "badge"));
  await expect(page.getByTestId("avatars")).toHaveCount(0);
  await page.evaluate(() => (location.hash = "avatar"));
  for (const name of ["김민수", "Jane Doe"]) await expect(page.getByTestId("avatars").getByRole("img", { name }).locator("img")).not.toHaveAttribute("data-pending");
  await expect(page.getByTestId("broken").locator("img")).toHaveCount(0);
});

test("reduced motion: spinner and ring keep turning, slower; the indeterminate bar pulses in place", async ({ page }) => {
  const ring = '.progress-circle[data-state="indeterminate"] > svg';
  const dur = (sel: string) => page.locator(sel).first().evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
  const normal = { spinner: await dur('[data-testid="spinner"]'), ring: await dur(ring) };
  const turn = "(el) => getComputedStyle(el).rotate";
  const bar = "(el) => { const b = el.firstElementChild, r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width), +getComputedStyle(b).opacity].join(); }";
  for (const mode of ["media", "attr"] as const) {
    if (mode === "media") await page.emulateMedia({ reducedMotion: "reduce" });
    else { await page.emulateMedia({ reducedMotion: "no-preference" }); await page.evaluate(() => (document.documentElement.dataset.motion = "reduce")); }
    expect(await dur('[data-testid="spinner"]')).toBeGreaterThanOrEqual(normal.spinner * 1.5);
    expect(await dur(ring)).toBeGreaterThanOrEqual(normal.ring * 1.5);
    expect(new Set(await sample<string>(page, '[data-testid="spinner"]', 400, turn)).size).toBeGreaterThan(5);
    expect(new Set(await sample<string>(page, ring, 400, turn)).size).toBeGreaterThan(5);
    // The bar: same place and full width every frame; only its opacity moves (and never fades out).
    const frames = (await sample<string>(page, '[data-testid="sync"]', 900, bar)).map((f) => f.split(",").map(Number));
    expect(new Set(frames.map(([l, w]) => `${l},${w}`)).size).toBe(1);
    const width = await page.getByTestId("sync").evaluate((el) => el.getBoundingClientRect().width);
    expect(frames[0][1]).toBeCloseTo(width, 0);
    const opacities = frames.map(([, , o]) => o);
    expect(Math.max(...opacities) - Math.min(...opacities)).toBeGreaterThan(0.1);
    expect(Math.min(...opacities)).toBeGreaterThan(0.2);
  }
});

test("sizes: skeleton squares match the avatar sizes, rings match the spinner sizes", async ({ page }) => {
  const side = (sel: string) => page.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  for (const [s, px] of [["sm", 24], ["md", 32], ["lg", 40], ["xl", 56]] as const) {
    expect(await side(`[data-testid="skeleton-sizes"] [data-size="${s}"]`)).toEqual([px, px]);
  }
  expect(await side('[data-testid="skeleton-sizes"] [data-size="rect-lg"]')).toEqual([40, 40]);
  for (const [s, spin] of [["sm", "spinner-sm"], ["md", null], ["lg", "spinner-lg"]] as const) {
    const want = await page.evaluate((cls) => {
      const el = document.body.appendChild(document.createElement("span"));
      el.className = cls ? `spinner ${cls}` : "spinner";
      const w = Math.round(el.getBoundingClientRect().width);
      el.remove();
      return w;
    }, spin);
    expect(await side(`[data-testid="ring-sizes"] [data-size="${s}"]`)).toEqual([want, want]);
  }
});
