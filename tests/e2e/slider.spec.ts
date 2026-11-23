import { test, expect, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Motion is sampled frame by frame; one test after another per engine keeps a busy machine from starving the browsers.
test.describe.configure({ mode: "default" });

test.beforeEach(async ({ page }) => {
  await page.goto("/#slider");
  await page.evaluate(() => document.fonts.ready);
});

/** Reads one computed property every frame until it has changed and then held still for 300ms (or `cap` ms pass unchanged). */
const sample = (page: Page, selector: string, prop: string, cap = 3000) =>
  page.evaluate(
    ([sel, p, max]) =>
      new Promise<string[]>((done) => {
        const el = document.querySelector(sel as string)!;
        const out: string[] = [];
        const t0 = performance.now();
        let changedAt = 0;
        const tick = () => {
          const v = getComputedStyle(el).getPropertyValue(p as string);
          const now = performance.now();
          if (out.length && v !== out.at(-1)) changedAt = now;
          out.push(v);
          if ((changedAt && now - changedAt > 300) || (!changedAt && now - t0 > (max as number))) done(out);
          else requestAnimationFrame(tick);
        };
        tick();
      }),
    [selector, prop, cap] as const,
  );
/** Stretches the motion tokens ×4 so a loaded machine still lands several frames mid-flight. */
const slow = (page: Page) =>
  page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty("--dur-fast", "480ms");
    s.setProperty("--dur", "720ms");
    s.setProperty("--dur-slow", "1280ms");
  });
const thumb = (id: string, i = 0) => `[data-testid="${id}"] .slider-thumb[data-index="${i}"]`;
const track = async (page: Page, id: string) => (await page.getByTestId(id).boundingBox())!;
/** Thumb centre x relative to the track start. */
const thumbX = (page: Page, id: string, i = 0) =>
  page.locator(thumb(id, i)).evaluate((el) => {
    const b = el.getBoundingClientRect();
    return b.left + b.width / 2 - el.parentElement!.getBoundingClientRect().left;
  });

test("pressing the track glides the thumb there, caught mid-flight @chromium", async ({ page }) => {
  await slow(page);
  const t = await track(page, "volume");
  const samples = sample(page, thumb("volume"), "left");
  await page.mouse.click(t.x + t.width * 0.9, t.y + t.height / 2);
  const xs = (await samples).map(parseFloat);
  const from = t.width * 0.4;
  const to = t.width * 0.9;
  expect(xs.some((x) => x > from + 10 && x < to - 10)).toBe(true);
  expect(xs.at(-1)).toBeCloseTo(to, 0);
  await expect(page.getByTestId("volume-value")).toHaveText("음량 90%");
  // The pointer focuses the input without a keyboard ring.
  await expect(page.getByRole("slider", { name: "음량" })).toBeFocused();
  await page.mouse.move(t.x, t.y - 80);
  await page.waitForTimeout(900);
  expect(await page.locator(thumb("volume")).evaluate((el) => getComputedStyle(el).outlineOffset)).toBe("0px");
  expect(await page.locator(`${thumb("volume")} .slider-bubble`).evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
});

test("dragging follows the pointer exactly and shows the bubble @chromium", async ({ page }) => {
  await slow(page);
  const t = await track(page, "volume");
  const box = (await page.locator(thumb("volume")).boundingBox())!;
  const y = box.y + box.height / 2;
  // Grab a little off centre: the thumb must not jump to the pointer.
  await page.mouse.move(box.x + box.width / 2 + 3, y);
  await page.mouse.down();
  expect(await thumbX(page, "volume")).toBeCloseTo(t.width * 0.4, 0);
  const bubble = page.locator(`${thumb("volume")} .slider-bubble`);
  await expect.poll(() => bubble.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  for (const f of [0.5, 0.62, 0.75]) {
    await page.mouse.move(t.x + t.width * f + 3, y);
    // No transition while dragging: the thumb is already there on the next frame.
    await page.evaluate(() => new Promise(requestAnimationFrame));
    expect(Math.abs((await thumbX(page, "volume")) - t.width * f)).toBeLessThan(t.width / 100 + 1);
  }
  await expect(bubble).toHaveText("75%");
  await page.mouse.up();
  await expect(page.getByTestId("volume-value")).toHaveText("음량 75%");
  await page.mouse.move(t.x, t.y - 80);
  await expect.poll(() => bubble.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
});

test("keyboard: arrows, PageUp/PageDown, Home/End; the bubble and ring show on keyboard focus", async ({ page }) => {
  const s = page.getByRole("slider", { name: "음량" });
  await page.getByRole("link", { name: "Slider" }).focus();
  await s.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("volume-value")).toHaveText("음량 42%");
  await page.keyboard.press("PageUp");
  await expect(page.getByTestId("volume-value")).toHaveText("음량 52%");
  await page.keyboard.press("PageDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("volume-value")).toHaveText("음량 41%");
  await page.keyboard.press("End");
  await expect(page.getByTestId("volume-value")).toHaveText("음량 100%");
  await page.keyboard.press("Home");
  await expect(page.getByTestId("volume-value")).toHaveText("음량 0%");
  await expect.poll(() => page.locator(`${thumb("volume")} .slider-bubble`).evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await expect.poll(() => page.locator(thumb("volume")).evaluate((el) => getComputedStyle(el).outlineOffset)).toBe("2px");
  await expect(s).toHaveAttribute("aria-valuetext", "0%");
});

test("rapid key presses end where the value is @chromium", async ({ page }) => {
  await slow(page);
  const s = page.getByRole("slider", { name: "음량" });
  await s.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("PageUp");
  await expect(page.getByTestId("volume-value")).toHaveText("음량 100%");
  const t = await track(page, "volume");
  await expect.poll(() => thumbX(page, "volume"), { timeout: 5000 }).toBeCloseTo(t.width, 0);
});

test("range: the nearest thumb comes to the press, and thumbs never cross", async ({ page }) => {
  const t = await track(page, "price");
  const y = t.y + t.height / 2;
  await page.mouse.click(t.x + t.width * 0.3, y); // nearer the low thumb (20%)
  await expect(page.getByTestId("price-value")).toHaveText("₩30,000 ~ ₩80,000");
  await expect(page.getByRole("slider", { name: "가격 최솟값" })).toBeFocused();
  await page.mouse.click(t.x + t.width * 0.6, y); // nearer the high thumb (80%)
  await expect(page.getByTestId("price-value")).toHaveText("₩30,000 ~ ₩60,000");
  // Drag the low thumb far past the high one: it stops there.
  const low = (await page.locator(thumb("price", 0)).boundingBox())!;
  await page.mouse.move(low.x + low.width / 2, low.y + low.height / 2);
  await page.mouse.down();
  await page.mouse.move(t.x + t.width * 0.7, y, { steps: 5 });
  await page.mouse.move(t.x + t.width * 0.95, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByTestId("price-value")).toHaveText("₩60,000 ~ ₩60,000");
  // Both on one value: dragging right takes the high thumb along, dragging left the low one.
  await expect.poll(() => thumbX(page, "price", 1)).toBeCloseTo(t.width * 0.6, 0);
  await expect.poll(() => thumbX(page, "price", 0)).toBeCloseTo(t.width * 0.6, 0);
  const both = (await page.locator(thumb("price", 1)).boundingBox())!;
  await page.mouse.move(both.x + both.width / 2, both.y + both.height / 2);
  await page.mouse.down();
  await page.mouse.move(t.x + t.width * 0.8, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByTestId("price-value")).toHaveText("₩60,000 ~ ₩80,000");
  await expect(page.getByRole("slider", { name: "가격 최댓값" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(page.getByTestId("price-value")).toHaveText("₩60,000 ~ ₩60,000");
});

test("a form submits each slider's value under its name", async ({ page }) => {
  await page.getByRole("slider", { name: "화면 밝기" }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("slider", { name: "방해 금지 시간 시작" }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByTestId("sent")).toHaveText("밝기=60 · 시간=21~24");
});

test("marks light up inside the fill; a disabled slider ignores the pointer", async ({ page }) => {
  const rating = page.getByTestId("rating");
  await expect(rating.locator(".slider-mark[data-on]")).toHaveCount(3);
  const t = (await rating.boundingBox())!;
  await page.mouse.click(t.x + t.width - 2, t.y + t.height / 2);
  await expect(rating.locator(".slider-mark[data-on]")).toHaveCount(5);
  const off = page.getByRole("slider", { name: "배송 지역 (준비 중)" });
  await expect(off).toBeDisabled();
  const d = (await page.locator(".slider[data-disabled]").boundingBox())!;
  await page.mouse.click(d.x + d.width * 0.9, d.y + d.height / 2);
  await expect(off).toHaveValue("30");
});

test("reduced motion: the thumb jumps to the press @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await slow(page);
  const t = await track(page, "volume");
  const samples = sample(page, thumb("volume"), "left", 1000);
  await page.mouse.click(t.x + t.width * 0.9, t.y + t.height / 2);
  const xs = [...new Set((await samples).map(parseFloat))];
  expect(xs).toHaveLength(2); // from, to: nothing in between
});

test("onValueCommit: once when a drag is released, once per key step", async ({ page }) => {
  const t = await track(page, "volume");
  const box = (await page.locator(thumb("volume")).boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  for (const f of [0.5, 0.6, 0.7]) await page.mouse.move(t.x + t.width * f, y, { steps: 3 });
  await expect(page.getByTestId("volume-value")).toHaveText("음량 70%");
  await expect(page.getByTestId("volume-saved")).toHaveText("저장 0번"); // nothing while dragging
  await page.mouse.up();
  await expect(page.getByTestId("volume-saved")).toHaveText("저장 1번 · 마지막 70%");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("volume-saved")).toHaveText("저장 3번 · 마지막 72%");
  await page.keyboard.press("End");
  await page.keyboard.press("End"); // already at the max: no commit
  await expect(page.getByTestId("volume-saved")).toHaveText("저장 4번 · 마지막 100%");
});

test.describe("vertical", () => {
  /** Thumb centre y measured up from the track's bottom. */
  const thumbUp = (page: Page, id: string, i = 0) =>
    page.locator(thumb(id, i)).evaluate((el) => {
      const b = el.getBoundingClientRect();
      return el.parentElement!.getBoundingClientRect().bottom - (b.top + b.height / 2);
    });

  test("pressing the track glides the thumb up, caught mid-flight; dragging follows exactly @chromium", async ({ page }) => {
    await slow(page);
    await page.getByTestId("eq-0").scrollIntoViewIfNeeded(); // below the fold; page.mouse does not scroll
    const t = await track(page, "eq-0"); // -12…12, at 0
    expect(t.height).toBeGreaterThan(t.width * 3);
    const samples = sample(page, thumb("eq-0"), "bottom");
    await page.mouse.click(t.x + t.width / 2, t.y + t.height * 0.25); // 75% up: +6
    const ys = (await samples).map(parseFloat);
    expect(ys.some((y) => y > t.height * 0.5 + 10 && y < t.height * 0.75 - 10), JSON.stringify(ys)).toBe(true);
    expect(ys.at(-1)).toBeCloseTo(t.height * 0.75, 0);
    await expect(page.getByTestId("eq-value")).toHaveText("저음 6dB");
    // Drag down from a little off the thumb's centre: no jump, then it is under the pointer on the next frame.
    const box = (await page.locator(thumb("eq-0")).boundingBox())!;
    const x = box.x + box.width / 2;
    await page.mouse.move(x, box.y + box.height / 2 + 3);
    await page.mouse.down();
    for (const f of [0.6, 0.45, 0.25]) {
      await page.mouse.move(x, t.y + t.height * (1 - f) + 3);
      await page.evaluate(() => new Promise(requestAnimationFrame));
      expect(Math.abs((await thumbUp(page, "eq-0")) - t.height * f)).toBeLessThan(t.height / 24 + 1);
    }
    // The bubble sits beside the thumb, not over it.
    const bubble = page.locator(`${thumb("eq-0")} .slider-bubble`);
    await expect.poll(() => bubble.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    const bb = (await bubble.boundingBox())!, tb = (await page.locator(thumb("eq-0")).boundingBox())!;
    expect(bb.x).toBeGreaterThan(tb.x + tb.width);
    expect(Math.abs(bb.y + bb.height / 2 - (tb.y + tb.height / 2))).toBeLessThan(2);
    await page.mouse.up();
    await expect(page.getByTestId("eq-value")).toHaveText("저음 -6dB");
  });

  test("↑/↓ step the focused thumb; a range's thumbs never cross; aria-orientation", async ({ page }) => {
    const input = page.locator('[data-testid="eq-1"] .slider-input');
    await expect(input).toHaveAttribute("aria-orientation", "vertical");
    await input.focus();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowDown");
    await expect(input).toHaveValue("5");
    await expect(page.getByTestId("eq-value")).toHaveText("중음 5dB");
    await page.keyboard.press("PageUp");
    await expect(input).toHaveValue("7");
    const [lo, hi] = [page.locator('[data-testid="eq-range"] .slider-input').first(), page.locator('[data-testid="eq-range"] .slider-input').last()];
    await lo.focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press("PageUp");
    await expect(lo).toHaveValue("70");
    await expect(hi).toHaveValue("70");
    const t = await track(page, "eq-range");
    await expect.poll(() => thumbUp(page, "eq-range", 0)).toBeCloseTo(t.height * 0.7, 0);
  });

  test("reduced motion: the thumb jumps @chromium", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await slow(page);
    await page.getByTestId("eq-2").scrollIntoViewIfNeeded(); // below the fold; page.mouse does not scroll
    const t = await track(page, "eq-2");
    const samples = sample(page, thumb("eq-2"), "bottom", 1000);
    await page.mouse.click(t.x + t.width / 2, t.y + t.height * 0.1);
    expect([...new Set((await samples).map(parseFloat))]).toHaveLength(2);
  });
});

test("a form reset puts every slider back to its default", async ({ page }) => {
  await page.getByRole("slider", { name: "화면 밝기" }).focus();
  await page.keyboard.press("Home");
  const t = await track(page, "hours");
  await page.mouse.click(t.x + t.width * 0.25, t.y + t.height / 2); // start → 6
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByTestId("sent")).toHaveText("밝기=0 · 시간=6~24");
  await page.getByRole("button", { name: "되돌리기" }).click();
  await expect(page.getByRole("slider", { name: "화면 밝기" })).toHaveValue("70");
  await expect(page.getByRole("slider", { name: "방해 금지 시간 시작" })).toHaveValue("22");
  await expect.poll(() => thumbX(page, "brightness")).toBeCloseTo(t.width * 0.7, 0);
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByTestId("sent")).toHaveText("밝기=70 · 시간=22~24");
});

test.describe("touch @cross", () => {
  test.use({ hasTouch: true });
  test("a tap on the track moves the thumb @cross", async ({ page, browserName }) => {
    test.skip(browserName === "firefox", "Playwright has no touch emulation in Firefox");
    const t = await track(page, "volume");
    await page.touchscreen.tap(t.x + t.width * 0.2, t.y + t.height / 2);
    await expect(page.getByTestId("volume-value")).toHaveText("음량 20%");
  });
});

test("no axe violations (with a keyboard-focused thumb showing its bubble) @chromium", async ({ page }) => {
  // A CSS locator, not getByRole/getByLabel: in Firefox, Playwright's name lookup followed by axe reading
  // ariaLabelledByElements crashes the content process (a Playwright/Gecko bug, see splitview.spec.ts).
  await page.locator(`[data-testid="volume"] .slider-input`).first().focus();
  await expect.poll(() => page.locator(`${thumb("volume")} .slider-bubble`).evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await page.locator(`[data-testid="eq-range"] .slider-input`).first().focus();
  await expect.poll(() => page.locator(`${thumb("eq-range")} .slider-bubble`).evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
});
