import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The non-Tailwind path: /standalone.html loads only stratum.css (tokens + reset.css + base + components). These checks
// cover what Tailwind's Preflight would otherwise hide, and compare the same components against the Tailwind playground.

const go = async (page: Page, url = "/standalone.html") => {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
};
const styles = (loc: Locator, props: string[]) =>
  loc.evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el).getPropertyValue(p)])), props);
// WebKit (the Tailwind playground too) takes a few hundred ms to update inherited text colours after a theme switch.
const setTheme = async (page: Page, theme: string) => {
  await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
  await page.waitForTimeout(500);
};

test.beforeEach(async ({ page }) => {
  // Static styles and geometry only: no entrance to wait out.
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("the page has no Tailwind", async ({ page }) => {
  await go(page);
  const found = await page.evaluate(() => {
    let text = "";
    for (const sheet of document.styleSheets) {
      try { for (const rule of sheet.cssRules) text += rule.cssText; } catch { /* cross-origin font sheet */ }
    }
    return { tw: /--tw-|tailwindcss/.test(text), stratum: text.includes(".btn") };
  });
  expect(found).toEqual({ tw: false, stratum: true });
});

test("box-sizing is border-box and form controls inherit the body font", async ({ page }) => {
  await go(page);
  const r = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    const sel = "button, input:not([type=checkbox], [type=radio]), textarea, fieldset, legend, dialog, [popover]";
    const els = [...document.querySelectorAll<HTMLElement>(sel)];
    return {
      count: els.length,
      notBorderBox: els.filter((el) => getComputedStyle(el).boxSizing !== "border-box").map((el) => el.outerHTML.slice(0, 80)),
      otherFont: els
        .filter((el) => !el.matches(".mono, .mono *"))
        .filter((el) => getComputedStyle(el).fontFamily !== body.fontFamily)
        .map((el) => el.outerHTML.slice(0, 80)),
      bodyMargin: body.margin,
      // Firefox's UA fades placeholders to 0.54 on top of the token colour.
      placeholder: getComputedStyle(document.querySelector("textarea")!, "::placeholder").opacity,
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

test("native elements carry no UA border, padding or margin", async ({ page }) => {
  await go(page);
  const zero = { "margin-top": "0px", "padding-top": "0px", "border-top-width": "0px" };
  const props = Object.keys(zero);
  // Every component fieldset (Fieldset, RadioGroup, CheckboxGroup): no groove border, no 2px/0.75em padding.
  for (const fs of await page.locator("fieldset").all()) {
    expect(await styles(fs, [...props, "min-inline-size"])).toEqual({ ...zero, "min-inline-size": "0px" });
  }
  // Buttons: no outset border or UA padding-block (Stratum buttons centre their label with height, not padding).
  for (const sel of [".btn", ".tab", ".segmented-item", ".icon-btn"]) {
    const s = await styles(page.locator(sel).first(), [...props, "border-top-style", "background-color"]);
    expect(s, sel).toMatchObject(zero);
    expect(s["border-top-style"], sel).not.toBe("outset");
  }
  // <dialog> and [popover] before they open: no UA border/padding (they open with the same box).
  for (const sel of ["dialog.dialog", ".popover", ".menu", ".toaster"]) {
    const s = await styles(page.locator(sel).first(), ["padding-top", "border-top-width", "border-top-style"]);
    expect(s["border-top-width"], sel).toBe("0px");
    expect(s["border-top-style"], sel).not.toBe("solid");
  }
  expect(await styles(page.locator(".menu").first(), ["padding-top"])).toEqual({ "padding-top": "4px" });
  // DataTable is a div grid (role=grid), not a <table>: it starts flush with its card.
  expect(await styles(page.getByTestId("table"), props)).toEqual(zero);
  // Breadcrumb's <ol>: no list padding or markers.
  expect(await styles(page.locator(".breadcrumb ol, nav ol").first(), ["padding-left", "margin-top", "list-style-type"])).toEqual({ "padding-left": "0px", "margin-top": "0px", "list-style-type": "none" });
});

test("components keep their intended sizes", async ({ page }) => {
  await go(page);
  const h = async (loc: Locator) => (await loc.boundingBox())!.height;
  expect(await h(page.getByTestId("btn-primary"))).toBe(40);
  expect(await h(page.locator(".btn-sm").first())).toBe(34);
  expect(await h(page.getByTestId("input"))).toBe(40);
  expect(await h(page.locator("button.field-control").first())).toBe(40);
  expect(await h(page.locator('[data-testid="tabs"] .tab').first())).toBe(40);
  // The checkbox tick spans the whole box, border included; an svg max-width in the reset used to clip it to the content.
  const box = (await page.locator(".check-box").first().boundingBox())!;
  const tick = (await page.locator(".check-box > svg").first().boundingBox())!;
  expect(tick.width).toBe(box.width);
  await page.getByTestId("open-dialog").click();
  const dialog = page.getByTestId("dialog");
  await expect(dialog).toBeVisible();
  expect((await dialog.boundingBox())!.width).toBe(480);
});

test("colours resolve from tokens in light and dark", async ({ page }) => {
  await go(page);
  const read = async (theme: string) => {
    await setTheme(page, theme);
    return page.evaluate(() => ({
      btn: getComputedStyle(document.querySelector(".btn")!).backgroundColor,
      body: getComputedStyle(document.body).backgroundColor,
      text: getComputedStyle(document.body).color,
      field: getComputedStyle(document.querySelector("input.field-control")!).backgroundColor,
    }));
  };
  const light = await read("light"), dark = await read("dark");
  expect(light.btn).toBe("rgb(51, 103, 145)");
  expect(dark.btn).toBe("rgb(141, 180, 220)");
  for (const k of ["body", "text", "field"] as const) {
    expect(light[k], k).not.toMatch(/^rgba\(0, 0, 0, 0\)$/);
    expect(light[k], k).not.toBe(dark[k]);
  }
});

test("overlays open in the top layer and sit where they should", async ({ page }) => {
  await go(page);
  const vp = page.viewportSize()!;

  await page.getByTestId("open-confirm").click();
  const confirm = page.getByTestId("confirm");
  await expect(confirm).toBeVisible();
  expect(await confirm.evaluate((el) => el.matches(":modal"))).toBe(true);
  const c = (await confirm.boundingBox())!;
  expect(Math.abs(c.x + c.width / 2 - vp.width / 2)).toBeLessThanOrEqual(1);
  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();

  // Popover and Menu: a panel just below (or above) its trigger, overlapping it horizontally.
  for (const [trigger, panel] of [["popover-trigger", "popover"], ["menu-trigger", "menu"]]) {
    const t = page.getByTestId(trigger);
    await t.click();
    const p = page.getByTestId(panel);
    await expect(p).toBeVisible();
    expect(await p.evaluate((el) => el.matches(":popover-open"))).toBe(true);
    const tb = (await t.boundingBox())!, pb = (await p.boundingBox())!;
    const gap = pb.y >= tb.y ? pb.y - (tb.y + tb.height) : tb.y - (pb.y + pb.height);
    expect(gap, panel).toBeGreaterThanOrEqual(0);
    expect(gap, panel).toBeLessThanOrEqual(12);
    expect(pb.x < tb.x + tb.width && tb.x < pb.x + pb.width, panel).toBe(true);
    await page.keyboard.press("Escape");
    await expect(p).toBeHidden();
  }

  // Tooltip: shows after the hover delay, near its anchor.
  await page.getByTestId("tooltip-trigger").hover();
  const tip = page.locator("#st-tooltip");
  await expect(tip).toBeVisible();
  const ab = (await page.getByTestId("tooltip-trigger").boundingBox())!, tb = (await tip.boundingBox())!;
  expect(Math.abs(tb.x + tb.width / 2 - (ab.x + ab.width / 2))).toBeLessThanOrEqual(2);
  expect(tb.y + tb.height <= ab.y || tb.y >= ab.y + ab.height).toBe(true);
  await page.keyboard.press("Escape");

  // Toast: a card near the bottom of the viewport.
  await page.getByTestId("fire-toast").click();
  const toast = page.locator(".toast").first();
  await expect(toast).toBeVisible();
  const tt = (await toast.boundingBox())!;
  expect(tt.y + tt.height).toBeLessThanOrEqual(vp.height);
  expect(tt.y + tt.height).toBeGreaterThan(vp.height - 120);

  // SplitView: the pane opens beside the list.
  await page.getByTestId("file-f1").click();
  await expect(page.locator(".splitview-pane").getByText("2026 사업계획.pdf").first()).toBeVisible();
});

// The same component on the Tailwind playground and here: the properties Preflight touches must agree.
const LOOK = ["height", "padding-top", "padding-left", "border-top-width", "border-top-style", "border-top-left-radius", "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "color", "background-color", "box-sizing", "appearance"];
const pairs: [string, string, (page: Page) => Promise<Locator>, (page: Page) => Promise<Locator>][] = [
  ["button", "/#button", async (p) => p.getByTestId("primary-md"), async (p) => p.getByTestId("btn-primary")],
  ["tab", "/#tabs", async (p) => p.locator('[data-testid="page-tabs"] .tab').first(), async (p) => p.locator('[data-testid="tabs"] .tab').first()],
  ["segmented", "/#tabs", async (p) => p.getByTestId("range").locator(".segmented-item").first(), async (p) => p.getByTestId("segmented").locator(".segmented-item").first()],
  ["input", "/#form", async (p) => p.getByLabel("표시 이름"), async (p) => p.getByTestId("input")],
  ["checkbox", "/#selection", async (p) => p.locator(".check-box").first(), async (p) => p.locator(".check-box").first()],
  ["confirm dialog", "/#dialog", async (p) => { await p.getByTestId("open-confirm").click(); return p.locator("dialog[open]"); }, async (p) => { await p.getByTestId("open-confirm").click(); return p.locator("dialog[open]"); }],
];
for (const theme of ["light", "dark"]) {
  for (const [name, url, there, here] of pairs) {
    test(`${name} looks the same as on the Tailwind playground (${theme})`, async ({ page }) => {
      const read = async (u: string, get: (page: Page) => Promise<Locator>) => {
        await go(page, u);
        await setTheme(page, theme);
        const loc = await get(page);
        await expect(loc).toBeVisible();
        // A dialog's height follows its copy, which differs between the two pages.
        return styles(loc, name === "confirm dialog" ? [...LOOK.filter((k) => k !== "height"), "width"] : LOOK);
      };
      expect(await read("/standalone.html", here)).toEqual(await read(url, there));
    });
  }
}

for (const theme of ["light", "dark"]) {
  test(`no axe violations (${theme})`, async ({ page }) => {
    await go(page);
    await setTheme(page, theme);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
