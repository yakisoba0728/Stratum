import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Motion is sampled frame by frame; running this file's tests one after another per engine keeps a busy machine from
// starving the browsers.
test.describe.configure({ mode: "default" });

test.beforeEach(async ({ page }) => {
  await page.goto("/#selection");
  await page.evaluate(() => document.fonts.ready);
});

/**
 * Reads one computed property every frame. Start it before the input: it runs until the value has changed and then
 * held still for 300ms (anchored to the input, not the clock, so a starved browser still records the whole motion),
 * or until `cap` ms pass without a change.
 */
const sample = (page: Page, selector: string, prop: string, { pseudo = "", cap = 10_000 } = {}) =>
  page.evaluate(
    ([sel, p, ps, max]) =>
      new Promise<string[]>((done) => {
        const el = document.querySelector(sel as string)!;
        const out: string[] = [];
        const t0 = performance.now();
        let changedAt = 0;
        const tick = () => {
          const v = getComputedStyle(el, (ps as string) || null).getPropertyValue(p as string);
          const now = performance.now();
          if (out.length && v !== out.at(-1)) changedAt = now;
          out.push(v);
          if ((changedAt && now - changedAt > 300) || (!changedAt && now - t0 > (max as number))) done(out);
          else requestAnimationFrame(tick);
        };
        tick();
      }),
    [selector, prop, pseudo, cap] as const,
  );
/** Stretches the motion tokens ×4 (CSS and the JS helpers read the same tokens), so a loaded machine still lands
    several frames mid-flight. Used only where a test samples the in-between state. */
const slow = (page: Page) =>
  page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty("--dur-fast", "480ms");
    s.setProperty("--dur", "720ms");
    s.setProperty("--dur-slow", "1280ms");
    s.setProperty("--stagger", "128ms");
  });
const num = (v: string) => (v === "none" ? 0 : parseFloat(v));
const knob = (id: string) => `label:has([data-testid="${id}"]) .switch-knob`;
const center = async (page: Page, selector: string) => {
  const b = (await page.locator(selector).boundingBox())!;
  return [b.x + b.width / 2, b.y + b.height / 2] as const;
};

test("switch knob stretches while pressed and returns to its size", async ({ page }) => {
  const weekly = page.getByTestId("weekly");
  const [x, y] = await center(page, `label:has([data-testid="weekly"]) .switch-track`);
  await page.mouse.move(x, y);
  await page.mouse.down();
  const width = () => page.locator(knob("weekly")).evaluate((el) => el.getBoundingClientRect().width);
  await expect.poll(width).toBeGreaterThan(18);
  await page.mouse.up();
  await expect(weekly).toBeChecked();
  await expect.poll(width).toBe(16);
  await expect.poll(() => page.locator(knob("weekly")).evaluate((el) => getComputedStyle(el).translate)).toBe("16px");
  await expect(page.getByTestId("log")).toHaveText("주간 요약 받기 → 켬");
});

test("switch knob is caught mid-flight on the way across @chromium", async ({ page }) => {
  await slow(page);
  const samples = sample(page, knob("weekly"), "translate");
  await page.getByTestId("weekly").click();
  const xs = (await samples).map(num);
  expect(xs.some((x) => x > 1 && x < 15)).toBe(true);
  await expect.poll(() => page.locator(knob("weekly")).evaluate((el) => getComputedStyle(el).translate)).toBe("16px");
});

test("rapid toggling ends where the input is", async ({ page }) => {
  const sw = page.getByTestId("weekly");
  await sw.click();
  await sw.click();
  await sw.click();
  await expect(sw).toBeChecked();
  await expect.poll(() => page.locator(knob("weekly")).evaluate((el) => getComputedStyle(el).translate)).toBe("16px");
});

test("the tick draws itself @chromium", async ({ page }) => {
  await slow(page);
  const sel = `label:has(input[value="hayoon"]) .check-tick`;
  const samples = sample(page, sel, "stroke-dashoffset");
  await page.getByRole("checkbox", { name: "이하윤" }).click();
  const offs = (await samples).map(num);
  expect(offs.some((o) => o > 0.05 && o < 0.95)).toBe(true);
  await expect.poll(() => page.locator(sel).evaluate((el) => getComputedStyle(el).strokeDashoffset)).toMatch(/^0(px)?$/);
});

test("select all derives its tri-state and cascades the children @chromium", async ({ page }) => {
  await slow(page);
  const all = page.getByRole("checkbox", { name: "모두 선택" });
  const isMixed = () => all.evaluate((el) => (el as HTMLInputElement).indeterminate);
  expect(await isMixed()).toBe(true);
  // Record every count the row shows (a MutationObserver catches each step even if a frame is dropped).
  const counts = page.evaluate(() => new Promise<string[]>((done) => {
    const row = document.querySelector(".check-all")!;
    const out: string[] = [];
    let quiet = setTimeout(() => finish(), 10_000);
    const finish = () => { mo.disconnect(); done(out); };
    const mo = new MutationObserver(() => {
      out.push(row.querySelector(".check-count")!.textContent!);
      clearTimeout(quiet);
      quiet = setTimeout(finish, 600);
    });
    mo.observe(row, { childList: true, subtree: true, characterData: true });
  }));
  await all.click();
  // The parent shows where the children are going at once; they follow one by one.
  await expect(all).toBeChecked();
  expect(await isMixed()).toBe(false);
  const seen = await counts;
  expect(seen).toContain("3 / 4");
  await expect(page.locator(".check-count")).toHaveText("4 / 4");
  await expect(page.getByTestId("team")).toHaveText("4명 선택");

  await all.click();
  await expect(page.locator('input[name="team"]:checked')).toHaveCount(0);
  await page.getByRole("checkbox", { name: "최도윤" }).click();
  expect(await isMixed()).toBe(true);
  await expect(page.locator(".check-count")).toHaveText("1 / 4");
});

test("radio arrow keys skip the disabled option", async ({ page }) => {
  const monthly = page.getByRole("radio", { name: "매월" });
  const yearly = page.getByRole("radio", { name: "매년" });
  await monthly.focus();
  await page.keyboard.press("ArrowDown");
  await expect(yearly).toBeChecked();
  await expect(yearly).toBeFocused();
  await expect(page.getByTestId("plan-value")).toHaveText("결제 주기 → 매년");
  await page.keyboard.press("ArrowUp");
  await expect(monthly).toBeChecked();
  await expect(page.getByRole("radio", { name: "분기" })).not.toBeChecked();
});

test("radio dot scales in on a spring @chromium", async ({ page }) => {
  await slow(page);
  const dot = sample(page, 'label:has(input[value="yearly"]) .radio-ring', "scale", { pseudo: "::after" });
  await page.getByRole("radio", { name: "매년" }).click();
  const scales = (await dot).map((v) => (v === "none" ? 1 : parseFloat(v)));
  expect(scales.some((s) => s > 0.05 && s < 0.95)).toBe(true);
  await expect.poll(() => page.locator('label:has(input[value="yearly"]) .radio-ring').evaluate((el) => getComputedStyle(el, "::after").scale)).toMatch(/^(1|none)$/);
});

test("focus ring shows for the keyboard, not for the pointer", async ({ page, browserName }) => {
  const ring = (id: string) => page.locator(`label:has([data-testid="${id}"]) .switch-track`).evaluate((el) => {
    const cs = getComputedStyle(el);
    return { color: cs.outlineColor, offset: cs.outlineOffset };
  });
  const accent = await page.evaluate(() => {
    const p = document.createElement("p");
    p.style.color = "var(--color-accent)";
    document.body.append(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  });
  await page.getByTestId("weekly").click();
  await settled(page);
  expect((await ring("weekly")).color).not.toBe(accent);

  await page.getByRole("heading", { name: "Selection" }).click();
  const mac = await page.evaluate(() => navigator.platform.startsWith("Mac"));
  for (let i = 0; i < 30 && !(await page.evaluate(() => document.activeElement?.getAttribute("data-testid") === "mail")); i++) {
    // WebKit on macOS tabs only to text fields unless Option is held, like Safari.
    await page.keyboard.press(browserName === "webkit" && mac ? "Alt+Tab" : "Tab");
  }
  await expect(page.getByTestId("mail")).toBeFocused();
  await expect.poll(() => ring("mail")).toEqual({ color: accent, offset: "2px" });
});

test("an invalid attempt shakes once and explains @chromium", async ({ page }) => {
  await slow(page);
  const samples = sample(page, `label:has([data-testid="agree"])`, "translate");
  await page.getByRole("button", { name: "계속" }).click();
  const xs = (await samples).map(num);
  expect(xs.some((x) => Math.abs(x) > 1)).toBe(true);
  await expect.poll(() => page.locator('label:has([data-testid="agree"])').evaluate((el) => getComputedStyle(el).translate)).toMatch(/^(0px|none)$/);
  const agree = page.getByRole("checkbox", { name: "서비스 이용약관과 개인정보 처리방침에 동의합니다" });
  await expect(agree).toHaveAttribute("aria-invalid", "true");
  await expect(agree).toHaveAccessibleDescription("동의해야 계속할 수 있습니다.");
  await expect(page.getByText("동의해야 계속할 수 있습니다.")).toBeVisible();
  await expect(agree).toBeFocused();

  await agree.click();
  await expect(page.getByText("동의해야 계속할 수 있습니다.")).toHaveCount(0);
  await page.getByRole("button", { name: "계속" }).click();
  await expect(page.getByTestId("done")).toHaveText("계속합니다");
});

test("turning a parent switch off fades the dependent checkboxes @chromium", async ({ page }) => {
  await slow(page);
  const samples = sample(page, `label:has([data-testid="dep"]) .check-box`, "opacity");
  await page.getByTestId("mail").click();
  const ops = (await samples).map(Number);
  expect(ops.some((o) => o > 0.5 && o < 0.95)).toBe(true);
  await expect.poll(() => page.locator('label:has([data-testid="dep"]) .check-box').evaluate((el) => getComputedStyle(el).opacity)).toBe("0.45");
  await expect(page.getByTestId("dep")).toBeDisabled();
});

test("dark theme: the knob stays light and reads against the off track", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await settled(page);
  const ratio = await page.evaluate((sel) => {
    // Canvas normalises any colour syntax (rgb, color(srgb …), oklab) to sRGB bytes.
    const ctx = document.createElement("canvas").getContext("2d")!;
    const rgb = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]; };
    const lum = (c: string) => {
      const [r, g, b] = rgb(c).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const k = document.querySelector(sel)!;
    const a = lum(getComputedStyle(k).backgroundColor), b = lum(getComputedStyle(k.parentElement!).backgroundColor);
    return { ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), knob: lum(getComputedStyle(k).backgroundColor) };
  }, knob("weekly"));
  expect(ratio.knob).toBeGreaterThan(0.6);
  expect(ratio.ratio).toBeGreaterThan(1.8);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("no travel, stretch, draw or shake: states change at once @chromium", async ({ page }) => {
    const [x, y] = await center(page, `label:has([data-testid="weekly"]) .switch-track`);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(200);
    expect(await page.locator(knob("weekly")).evaluate((el) => el.getBoundingClientRect().width)).toBe(16);
    const knobXs = sample(page, knob("weekly"), "translate");
    await page.mouse.up();
    expect((await knobXs).map(num).every((v) => v === 0 || v === 16)).toBe(true);

    const ticks = sample(page, `label:has(input[value="hayoon"]) .check-tick`, "stroke-dashoffset");
    await page.getByRole("checkbox", { name: "이하윤" }).click();
    expect((await ticks).map(num).every((v) => v === 0 || v === 1)).toBe(true);

    const shake = sample(page, `label:has([data-testid="agree"])`, "translate", { cap: 1500 });
    await page.getByRole("button", { name: "계속" }).click();
    expect((await shake).map(num).every((v) => v === 0)).toBe(true);
    await expect(page.getByText("동의해야 계속할 수 있습니다.")).toBeVisible();
  });
});

test("no axe violations, before and after an error, in both themes @chromium", async ({ page }) => {
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await settled(page);
    const r = await new AxeBuilder({ page }).include("main").analyze();
    expect(r.violations.map((v) => v.id)).toEqual([]);
  }
  await page.getByRole("button", { name: "계속" }).click();
  await settled(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test('data-motion="reduce" reaches pseudo-elements: the radio dot changes at once', async ({ page }) => {
  const dot = () => page.locator(".radio-ring").first().evaluate((el) => parseFloat(getComputedStyle(el, "::after").transitionDuration));
  expect(await dot()).toBeGreaterThan(0.01);
  await page.evaluate(() => void (document.documentElement.dataset.motion = "reduce"));
  expect(await dot()).toBeLessThan(0.001);
});
