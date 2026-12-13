import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

// One test after another per engine keeps a busy machine from starving the browsers.
test.describe.configure({ mode: "default" });

test.beforeEach(async ({ page }) => {
  await page.goto("/#slider");
  await page.evaluate(() => document.fonts.ready);
});

/** One computed length of the first element matching `selector`, in px. */
const px = (page: Page, selector: string, prop: string) =>
  page.locator(selector).evaluate((el, p) => parseFloat(getComputedStyle(el).getPropertyValue(p)), prop);
const thumb = (id: string, i = 0) => `[data-testid="${id}"] .slider-thumb[data-index="${i}"]`;
const track = async (page: Page, id: string) => (await page.getByTestId(id).boundingBox())!;
/** Thumb centre x relative to the track start. */
const thumbX = (page: Page, id: string, i = 0) =>
  page.locator(thumb(id, i)).evaluate((el) => {
    const b = el.getBoundingClientRect();
    return b.left + b.width / 2 - el.parentElement!.getBoundingClientRect().left;
  });

test("pressing the track glides the thumb there, caught mid-flight", async ({ page }) => {
  await stretch(page);
  const t = await track(page, "volume");
  await page.mouse.click(t.x + t.width * 0.9, t.y + t.height / 2);
  const xs = await scrub(page, thumb("volume"), 12, () => px(page, thumb("volume"), "left"));
  await release(page);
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

test("dragging follows the pointer exactly and shows the bubble", async ({ page }) => {
  await stretch(page);
  const t = await track(page, "volume");
  const box = (await page.locator(thumb("volume")).boundingBox())!;
  const y = box.y + box.height / 2;
  // Grab a little off centre: the thumb must not jump to the pointer.
  await page.mouse.move(box.x + box.width / 2 + 3, y);
  await page.mouse.down();
  expect(await thumbX(page, "volume")).toBeCloseTo(t.width * 0.4, 0);
  const bubble = page.locator(`${thumb("volume")} .slider-bubble`);
  await seek(page, 1, `${thumb("volume")} .slider-bubble`); // to the end of its (stretched) fade-in
  await expect.poll(() => bubble.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  for (const f of [0.5, 0.62, 0.75]) {
    await page.mouse.move(t.x + t.width * f + 3, y);
    // No transition while dragging: the thumb is already there on the next frame.
    await page.evaluate(() => new Promise(requestAnimationFrame));
    expect(Math.abs((await thumbX(page, "volume")) - t.width * f)).toBeLessThan(t.width / 100 + 1);
  }
  await expect(bubble).toHaveText("75%");
  await release(page);
  await page.mouse.up();
  await expect(page.getByTestId("volume-value")).toHaveText("음량 75%");
  await page.mouse.move(t.x, t.y - 80);
  await expect.poll(() => bubble.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
});

test("keyboard: arrows, PageUp/PageDown, Home/End; the bubble and ring show on keyboard focus", async ({ page }) => {
  const s = page.getByRole("slider", { name: "음량" });
  await page.getByRole("link", { name: "Slider", exact: true }).focus(); // not AngleSlider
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

test("rapid key presses end where the value is", async ({ page }) => {
  await stretch(page);
  const s = page.getByRole("slider", { name: "음량" });
  await s.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("PageUp");
  await expect(page.getByTestId("volume-value")).toHaveText("음량 100%");
  const t = await track(page, "volume");
  await seek(page, 1, thumb("volume")); // where the glide still in flight ends
  expect(await thumbX(page, "volume")).toBeCloseTo(t.width, 0);
  await release(page);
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

test("reduced motion: the thumb jumps to the press", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page); // a glide that still ran would be far from its end a few frames on
  const t = await track(page, "volume");
  await page.mouse.click(t.x + t.width * 0.9, t.y + t.height / 2);
  await settled(page);
  expect(await px(page, thumb("volume"), "left")).toBeCloseTo(t.width * 0.9, 0);
});

test("reduced motion: thumb and fill are at the new value in the first frame after a key step", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Thumb left, fill left and fill right, as painted.
  const at = () => page.evaluate(() => (window as unknown as { __at: () => string[] }).__at());
  await page.evaluate(() => {
    const cs = (sel: string) => getComputedStyle(document.querySelector(`[data-testid="volume"] ${sel}`)!);
    (window as unknown as { __at: () => string[] }).__at = () => [cs(".slider-thumb").left, cs(".slider-fill").left, cs(".slider-fill").right];
  });
  await page.locator('[data-testid="volume"] .slider-input').focus();
  await settled(page);
  const before = await at();
  // Armed before the key: a read sent after it can land frames later and miss a held thumb.
  await page.evaluate(() => {
    const w = window as unknown as { __at: () => string[]; __first: Promise<string[]> };
    w.__first = new Promise((done) => document.addEventListener("keydown", () => requestAnimationFrame(() => done(w.__at())), { capture: true, once: true }));
  });
  await page.keyboard.press("PageUp");
  const first = await page.evaluate(() => (window as unknown as { __first: Promise<string[]> }).__first);
  await settled(page);
  const end = await at();
  expect(end).not.toEqual(before);
  expect(first).toEqual(end);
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

  test("pressing the track glides the thumb up, caught mid-flight; dragging follows exactly", async ({ page }) => {
    await stretch(page);
    await page.getByTestId("eq-0").scrollIntoViewIfNeeded(); // below the fold; page.mouse does not scroll
    const t = await track(page, "eq-0"); // -12…12, at 0
    expect(t.height).toBeGreaterThan(t.width * 3);
    await page.mouse.click(t.x + t.width / 2, t.y + t.height * 0.25); // 75% up: +6
    const ys = await scrub(page, thumb("eq-0"), 24, () => px(page, thumb("eq-0"), "bottom"));
    await release(page);
    expect(ys.some((y) => y > t.height * 0.5 + 10 && y < t.height * 0.75 - 10), JSON.stringify(ys)).toBe(true);
    expect(ys.at(-1)).toBeCloseTo(t.height * 0.75, 0);
    await expect(page.getByTestId("eq-value")).toHaveText("저음 6dB");
    // Drag down from a little off the thumb's centre: no jump, then it is under the pointer on the next frame.
    const box = (await page.locator(thumb("eq-0")).boundingBox())!;
    const x = box.x + box.width / 2;
    await stretch(page);
    await page.mouse.move(x, box.y + box.height / 2 + 3);
    await page.mouse.down();
    for (const f of [0.6, 0.45, 0.25]) {
      await page.mouse.move(x, t.y + t.height * (1 - f) + 3);
      await page.evaluate(() => new Promise(requestAnimationFrame));
      expect(Math.abs((await thumbUp(page, "eq-0")) - t.height * f)).toBeLessThan(t.height / 24 + 1);
    }
    // The bubble sits beside the thumb, not over it.
    const bubble = page.locator(`${thumb("eq-0")} .slider-bubble`);
    await seek(page, 1, `${thumb("eq-0")} .slider-bubble`); // to the end of its (stretched) entrance
    await expect.poll(() => bubble.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    const bb = (await bubble.boundingBox())!, tb = (await page.locator(thumb("eq-0")).boundingBox())!;
    expect(bb.x).toBeGreaterThan(tb.x + tb.width);
    expect(Math.abs(bb.y + bb.height / 2 - (tb.y + tb.height / 2))).toBeLessThan(2);
    await release(page);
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

  test("reduced motion: the thumb jumps", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await stretch(page);
    await page.getByTestId("eq-2").scrollIntoViewIfNeeded(); // below the fold; page.mouse does not scroll
    const t = await track(page, "eq-2"); // -12…12, at -2
    await page.mouse.click(t.x + t.width / 2, t.y + t.height * 0.1);
    await settled(page);
    const v = Number(await page.locator('[data-testid="eq-2"] .slider-input').inputValue());
    expect(v).toBeGreaterThan(-2);
    expect(await px(page, thumb("eq-2"), "bottom")).toBeCloseTo((t.height * (v + 12)) / 24, 0);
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
