import { test, expect, type Locator, type Page, settled, stretch, seek, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.describe.configure({ timeout: 60_000 });

const go = async (page: Page) => {
  await page.goto("/#theme");
  await page.evaluate(() => document.fonts.ready);
};
const styles = (loc: Locator, props: string[]) =>
  loc.evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el).getPropertyValue(p)])), props);
const scheme = (page: Page, label: "시스템" | "라이트" | "다크") =>
  page.getByTestId("scheme").locator(".segmented-item", { hasText: label }).click();

/** The accent as each component in the preview draws it. */
const accents = (page: Page) => page.evaluate(() => {
  const q = (s: string) => document.querySelector(`[data-testid="preview"] ${s}`)!;
  const bg = (s: string, pseudo?: string) => getComputedStyle(q(s), pseudo).backgroundColor;
  return {
    button: bg('[data-testid="primary"]'),
    switch: bg(".switch-track"),
    checkbox: bg(".check-box"),
    tab: bg(".tabs-list", "::after"),
    badge: getComputedStyle(q('[data-testid="badge"]')).color,
    slider: bg(".slider-fill"),
    progress: bg(".progress-bar"),
  };
});
const all = (rgb: string) => ({ button: rgb, switch: rgb, checkbox: rgb, tab: rgb, badge: rgb, slider: rgb, progress: rgb });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("presets, the HEX field and the picker recolour the real components @cross", async ({ page }) => {
  await go(page);
  await scheme(page, "라이트");
  await expect.poll(() => accents(page)).toEqual(all("rgb(51, 103, 145)"));
  const navBefore = await page.locator(".pg-nav-link[aria-current]").evaluate((el) => getComputedStyle(el).backgroundColor);

  await page.getByTestId("preset-violet").click();
  await expect(page.getByTestId("preset-violet")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => accents(page)).toEqual(all("rgb(106, 69, 194)"));
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--color-accent"))).toBe("light-dark(#6a45c2, #b9a2f0)");
  // Derived tokens follow: the playground's own nav uses --color-accent-soft.
  await expect.poll(() => page.locator(".pg-nav-link[aria-current]").evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(navBefore);

  // Dark keeps the preset's dark value.
  await scheme(page, "다크");
  await expect.poll(() => accents(page)).toEqual(all("rgb(185, 162, 240)"));
  await scheme(page, "라이트");

  // Typing a colour: nothing changes until it is a full #RRGGBB.
  const hex = page.getByTestId("hex");
  await hex.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("#c020");
  await expect.poll(() => accents(page)).toEqual(all("rgb(106, 69, 194)"));
  await page.keyboard.type("20");
  await expect.poll(() => accents(page)).toEqual(all("rgb(192, 32, 32)"));
  await expect(page.getByTestId("preset-violet")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("picker")).toHaveValue("#c02020");

  await page.getByTestId("picker").fill("#208040");
  await expect.poll(() => accents(page)).toEqual(all("rgb(32, 128, 64)"));
  await expect(hex).toHaveValue("#208040");

  // Back to the default: the root override goes away.
  await page.getByTestId("preset-default").click();
  await expect.poll(() => accents(page)).toEqual(all("rgb(51, 103, 145)"));
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--color-accent"))).toBe("");
});

test("leaving the page takes the accent off the document root", async ({ page }) => {
  await go(page);
  await page.getByTestId("preset-teal").click();
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--color-accent"))).not.toBe("");
  await page.locator('.pg-nav-link[href="#button"]').click();
  await expect(page.locator("main")).toHaveAttribute("data-page", "button");
  // The theme page's cleanup runs in its unmount effect, a moment after the new page commits.
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--color-accent"))).toBe("");
});

test("colours resolve from tokens in light and dark: the preview's own scheme and the app-wide data-theme", async ({ page }) => {
  await go(page);
  const read = () => page.evaluate(() => {
    const preview = document.querySelector('[data-testid="preview"]')!;
    return {
      btn: getComputedStyle(preview.querySelector('[data-testid="primary"]')!).backgroundColor,
      bg: getComputedStyle(preview).backgroundColor,
      text: getComputedStyle(preview).color,
      field: getComputedStyle(preview.querySelector("input.field-control")!).backgroundColor,
      swatch: getComputedStyle(preview.querySelector(".pg-theme-swatch")!).backgroundColor,
    };
  });
  await scheme(page, "라이트");
  await expect.poll(async () => (await read()).btn).toBe("rgb(51, 103, 145)");
  const light = await read();
  await scheme(page, "다크");
  await expect.poll(async () => (await read()).btn).toBe("rgb(141, 180, 220)");
  const dark = await read();
  for (const k of ["bg", "text", "field", "swatch"] as const) {
    expect(light[k], k).not.toBe("rgba(0, 0, 0, 0)");
    expect(light[k], k).not.toBe(dark[k]);
  }
  // With the preview on "system", <html data-theme> decides.
  await scheme(page, "시스템");
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await expect.poll(async () => await read()).toEqual(dark);
  await page.evaluate(() => (document.documentElement.dataset.theme = "light"));
  await expect.poll(async () => await read()).toEqual(light);
});

test("the colour table lists every colour token in tokens.css, with a use for each", async ({ page }) => {
  await go(page);
  const { readFileSync } = await import("node:fs");
  const css = readFileSync("src/css/tokens.css", "utf8").split(/\n\}/)[0]!;
  const names = [...css.matchAll(/^\s*--(color-[\w-]+):/gm)].map((m) => `--${m[1]}`);
  const rows = page.getByTestId("colors").locator("tbody tr");
  await expect(rows).toHaveCount(names.length);
  expect(await rows.locator("td:nth-child(2)").allTextContents()).toEqual(names);
  expect((await rows.locator("td:nth-child(3)").allTextContents()).filter((t) => !t)).toEqual([]);
});

test("the motion samples run on each curve, and stand still with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await go(page);
  const dots = page.getByTestId("motion").locator(".pg-theme-dot");
  const lefts = () => dots.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().left));
  const start = await lefts();
  await stretch(page);
  await page.getByTestId("play").click();
  // One shared moment (60 ms at real speed): the rows of different durations and curves are at different places.
  expect(await seek(page, { ms: 60 * 20 }, "[data-testid=motion]")).toBeGreaterThan(0);
  const mid = await lefts();
  await release(page);
  await settled(page);
  const end = await lefts();
  for (let i = 0; i < start.length; i++) {
    expect(end[i]! - start[i]!, `dot ${i} travels`).toBeGreaterThan(50);
  }
  // Mid-flight, the curves are at different places (spring, emph, out, in…).
  // (Each track starts at its own x, after a label of its own width: compare how far each dot has gone.)
  expect(new Set(mid.map((x, i) => Math.round(x - start[i]!))).size, JSON.stringify({ start, mid })).toBeGreaterThan(2);

  // Back at once: 60 ms in, a real transition (120 ms or more) would still be part-way.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("play").click();
  await seek(page, { ms: 60 }, "[data-testid=motion]");
  expect(await lefts()).toEqual(start);
  await release(page);
});

test("fits a phone: tables scroll inside their region, the page never scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await go(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

// Moved from the old standalone page: the reset (stratum.css alone, no Preflight) must give components what they rely on.
test("reset: box-sizing, inherited fonts, body margin, placeholder opacity, [hidden]", async ({ page }) => {
  await go(page);
  const r = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    const sel = "button, input:not([type=checkbox], [type=radio]), textarea, fieldset, legend, dialog, [popover]";
    const els = [...document.querySelectorAll<HTMLElement>(sel)];
    return {
      count: els.length,
      notBorderBox: els.filter((el) => getComputedStyle(el).boxSizing !== "border-box").map((el) => el.outerHTML.slice(0, 80)),
      otherFont: els
        .filter((el) => !el.matches(".font-mono, .font-mono *"))
        .filter((el) => getComputedStyle(el).fontFamily !== body.fontFamily)
        .map((el) => el.outerHTML.slice(0, 80)),
      bodyMargin: body.margin,
      // Firefox's UA fades placeholders to 0.54 on top of the token colour.
      placeholder: getComputedStyle(document.querySelector('[data-testid="textarea"]')!, "::placeholder").opacity,
      // A component class with its own display never shows an element its JS hid.
      shownHidden: [...document.querySelectorAll("[hidden]")].filter((el) => getComputedStyle(el).display !== "none").length,
      hidden: document.querySelectorAll("[hidden]").length,
    };
  });
  expect(r.count).toBeGreaterThan(30);
  expect(r.notBorderBox).toEqual([]);
  expect(r.otherFont).toEqual([]);
  expect(r.bodyMargin).toBe("0px");
  expect(r.placeholder).toBe("1");
  expect(r.hidden).toBeGreaterThan(0);
  expect(r.shownHidden).toBe(0);
});

test("reset: native elements carry no UA border, padding or margin", async ({ page }) => {
  await go(page);
  const zero = { "margin-top": "0px", "padding-top": "0px", "border-top-width": "0px" };
  const props = Object.keys(zero);
  // RadioGroup, CheckboxGroup and Fieldset are all <fieldset>s.
  const fieldsets = await page.getByTestId("preview").locator("fieldset").all();
  expect(fieldsets.length).toBe(3);
  for (const fs of fieldsets) expect(await styles(fs, [...props, "min-inline-size"])).toEqual({ ...zero, "min-inline-size": "0px" });
  for (const sel of [".btn", ".tab", ".segmented-item", ".icon-btn"]) {
    const s = await styles(page.getByTestId("preview").locator(sel).first(), [...props, "border-top-style"]);
    expect(s, sel).toMatchObject(zero);
    expect(s["border-top-style"], sel).not.toBe("outset");
  }
  for (const sel of ["dialog.dialog", ".popover", ".menu", ".toaster"]) {
    const s = await styles(page.locator(sel).first(), ["border-top-width", "border-top-style"]);
    expect(s["border-top-width"], sel).toBe("0px");
    expect(s["border-top-style"], sel).not.toBe("solid");
  }
  expect(await styles(page.locator(".menu").first(), ["padding-top"])).toEqual({ "padding-top": "4px" });
  expect(await styles(page.getByTestId("table"), props)).toEqual(zero);
  expect(await styles(page.locator('[data-testid="preview"] nav ol').first(), ["padding-left", "margin-top", "list-style-type"]))
    .toEqual({ "padding-left": "0px", "margin-top": "0px", "list-style-type": "none" });
});

test("reset: components keep their intended sizes", async ({ page }) => {
  await go(page);
  const h = async (loc: Locator) => (await loc.boundingBox())!.height;
  const preview = page.getByTestId("preview");
  expect(await h(page.getByTestId("primary"))).toBe(40);
  expect(await h(preview.locator(".btn-sm").first())).toBe(34);
  expect(await h(page.getByTestId("input"))).toBe(40);
  expect(await h(preview.locator("button.field-control").first())).toBe(40);
  expect(await h(page.locator('[data-testid="tabs"] .tab').first())).toBe(40);
  // The checkbox tick spans the whole box, border included; an svg max-width in the reset used to clip it.
  const box = (await preview.locator(".check-box").first().boundingBox())!;
  const tick = (await preview.locator(".check-box > svg").first().boundingBox())!;
  expect(tick.width).toBe(box.width);
  await page.getByTestId("open-dialog").click();
  const dialog = page.getByTestId("dialog");
  await expect(dialog).toBeVisible();
  expect((await dialog.boundingBox())!.width).toBe(480);
});

for (const theme of ["light", "dark"]) {
  test(`no axe violations with every preset (${theme}) @chromium`, async ({ page }) => {
    await go(page);
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    for (const id of ["default", "violet", "teal", "orange", "pink"]) {
      await page.getByTestId(`preset-${id}`).click();
      await settled(page);
      const r = await new AxeBuilder({ page }).analyze();
      expect(r.violations.map((v) => `${id} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    }
    // The preview forced to the other scheme than the app.
    await scheme(page, theme === "light" ? "다크" : "라이트");
    await settled(page);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.map((v) => `mixed ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
