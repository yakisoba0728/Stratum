import { test, expect, seek, release, settled, stretch, type Locator, type Page } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Landing-page CSS (src/css/components/marketing.css, plaintable.css) on playground/pages/marketing.tsx: layout and type
// that follow the viewport, the blocks' arrangement at each breakpoint, the decorative backgrounds, and the reveal on
// scroll (progressive: only an element armed by script below the fold is hidden, and it plays in once).

const go = async (page: Page, width = 1280) => {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/#marketing");
  await page.evaluate(() => document.fonts.ready);
};
const css = (loc: Locator, prop: string, pseudo?: string) =>
  loc.evaluate((el, [prop, pseudo]) => getComputedStyle(el, pseudo).getPropertyValue(prop!), [prop, pseudo] as const);
const px = async (loc: Locator, prop: string) => parseFloat(await css(loc, prop));
const box = async (loc: Locator) => (await loc.boundingBox())!;
/** A token as this engine computes it as a colour. */
const token = (page: Page, name: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = `var(${name})`;
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);

test("container: inline gutters 16 / 24 / 32px by width, and a max width of --container plus the gutters", async ({ page }) => {
  for (const [width, gutter] of [[500, 16], [800, 24], [1280, 32]] as const) {
    await go(page, width);
    const hero = page.getByTestId("hero");
    expect(await px(hero, "padding-inline-start")).toBe(gutter);
    expect(await px(hero, "padding-inline-end")).toBe(gutter);
    expect(await css(hero, "max-width")).toBe(`${1200 + gutter * 2}px`);
  }
  // Size modifiers: the comparison table's section is .container-md (960px).
  expect(await css(page.locator("section.container-md"), "max-width")).toBe(`${960 + 64}px`);
});

test("hero type: the title is fluid 40px → 64px with tight leading and tracking; the lead is 18 → 20px", async ({ page }) => {
  const title = page.getByTestId("hero-title"), lead = page.getByTestId("hero-lead");
  await go(page, 400);
  expect(await px(title, "font-size")).toBeCloseTo(40, 0);
  expect(await px(lead, "font-size")).toBeCloseTo(18, 0);
  await go(page, 700);
  expect(await px(title, "font-size")).toBeCloseTo(24 + 0.04 * 700, 0);
  await go(page, 1280);
  expect(await px(title, "font-size")).toBe(64);
  expect(await px(lead, "font-size")).toBe(20);
  expect(await px(title, "line-height")).toBeCloseTo(64 * 1.08, 0);
  expect(await px(title, "letter-spacing")).toBeCloseTo(-0.025 * 64, 1);
  expect(await px(title, "font-weight")).toBe(700);
  // The lead is in the hint colour.
  expect(await css(lead, "color")).toBe(await token(page, "--color-text-hint"));
});

test("hero: the centred one stacks every slot on one centre line; the split one sits side by side from 1024px", async ({ page }) => {
  await go(page);
  const hero = page.getByTestId("hero");
  const centre = async (loc: Locator) => { const b = await box(loc); return b.x + b.width / 2; };
  const c = await centre(page.getByTestId("hero-title"));
  for (const id of ["eyebrow", "hero-lead", "hero-actions", "hero-media"]) expect(Math.abs((await centre(page.getByTestId(id))) - c)).toBeLessThan(1);
  // The media is under the text.
  expect((await box(page.getByTestId("hero-media"))).y).toBeGreaterThan((await box(page.getByTestId("hero-actions"))).y);
  expect(await css(hero.locator(".eyebrow"), "color")).toBe(await token(page, "--color-accent"));

  const split = page.getByTestId("hero-split");
  const text = split.locator(".hero-content"), media = page.getByTestId("split-media");
  expect((await box(media)).x).toBeGreaterThan((await box(text)).x + (await box(text)).width - 1);
  expect(await css(split.locator(".hero-title"), "text-align")).toBe("start");
  // 16:9 frame… and the split media 4:3.
  const m = await box(media);
  expect(m.height).toBeCloseTo((m.width * 3) / 4, 0);
  await go(page, 800);
  expect((await box(media)).y).toBeGreaterThan((await box(text)).y + (await box(text)).height - 1);
  // Phone: the actions take the full width, one per row.
  await go(page, 400);
  const actions = page.getByTestId("hero-actions").locator(".btn");
  const [a, b] = [await box(actions.nth(0)), await box(actions.nth(1))];
  expect(a.width).toBeCloseTo((await box(page.getByTestId("hero-actions"))).width, 0);
  expect(b.y).toBeGreaterThan(a.y);
});

test("media: the frame keeps its aspect ratio and its content fills it; a hairline ring sits over the edge", async ({ page }) => {
  await go(page);
  const frame = page.getByTestId("hero-media");
  const f = await box(frame);
  expect(f.height).toBeCloseTo((f.width * 9) / 16, 0);
  const inner = await box(frame.locator(":scope > *").first());
  expect(inner).toEqual(f);
  expect(await css(frame, "overflow")).toBe("hidden");
  expect(await css(frame, "box-shadow", "::after")).toContain("inset");
});

test("feature grid: 3 columns from 1024px, 2 from 640px, 1 below; the icon tile sizes its svg to half", async ({ page }) => {
  const columns = async () => new Set(await page.getByTestId("features").locator(":scope > li").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)))).size;
  // The grid is in a .section (a query container) beside the playground's 200px list, so it also follows the section's
  // width: 3 columns need 960px of it (the window's 1024 less the gutters), which this page has from a 1288px window.
  for (const [width, n] of [[1440, 3], [1000, 2], [500, 1]] as const) {
    await go(page, width);
    expect(await columns()).toBe(n);
  }
  const tile = page.getByTestId("icon-tile");
  expect((await box(tile)).width).toBe(40);
  const svg = await box(tile.locator("svg"));
  expect([svg.width, svg.height]).toEqual([20, 20]);
  expect(await css(tile, "color")).toBe(await token(page, "--color-accent"));
});

test("bento: spans take two columns and rows where there is room, and fall back to one column on a phone", async ({ page }) => {
  await go(page);
  const one = await box(page.getByTestId("bento-cell"));
  const lg = await box(page.getByTestId("bento-lg")), wide = await box(page.getByTestId("bento-wide")), tall = await box(page.getByTestId("bento-tall"));
  const gap = 16;
  expect(lg.width).toBeCloseTo(one.width * 2 + gap, 0);
  expect(wide.width).toBeCloseTo(one.width * 2 + gap, 0);
  expect(tall.width).toBeCloseTo(one.width, 0);
  expect(tall.height).toBeGreaterThanOrEqual(200 * 2 + gap - 1);
  expect(lg.height).toBeGreaterThanOrEqual(200 * 2 + gap - 1);
  await go(page, 500);
  const full = (await box(page.getByTestId("bento"))).width;
  for (const id of ["bento-lg", "bento-wide", "bento-tall", "bento-cell"]) expect((await box(page.getByTestId(id))).width).toBeCloseTo(full, 0);
});

test("bento: media sits at the bottom of a cell by default, right under the text with .bento-cell-top", async ({ page }) => {
  await go(page);
  const media = async (id: string) => {
    const cell = page.getByTestId(id);
    const [c, t, m] = [await box(cell), await box(cell.locator(".bento-cell-title")), await box(cell.locator(".bento-cell-media"))];
    return { gapAbove: m.y - (t.y + t.height), gapBelow: c.y + c.height - (m.y + m.height) };
  };
  const bottom = await media("bento-bottom-cell"), top = await media("bento-top-cell");
  // Default: pushed down to the cell's padding (24px), the row's spare height above it.
  expect(bottom.gapBelow).toBeCloseTo(24 + 1, 0);
  expect(bottom.gapAbove).toBeGreaterThan(40);
  // Top: the cell's 8px gap, then the media's own 16px.
  expect(top.gapAbove).toBeCloseTo(8, 0);
  expect(top.gapBelow).toBeGreaterThan(40);
});

test("container queries: in a narrow frame on a wide window the blocks follow the frame; a .section is a container too", async ({ page }) => {
  await go(page);
  const columns = (sel: string) => page.locator(sel).evaluateAll((els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().left))).size);
  const frame = page.getByTestId("frame");
  expect(await css(frame, "container-type")).toBe("inline-size");
  // A 520px frame (486px inside): one column each, spans dropped, the split band stacked and centred.
  expect(await columns('[data-testid="frame-features"] > li')).toBe(1);
  expect(await columns('[data-testid="frame-bento"] > *')).toBe(1);
  const bento = await box(page.getByTestId("frame-bento"));
  expect((await box(page.getByTestId("frame-bento").locator(".bento-wide"))).width).toBeCloseTo(bento.width, 0);
  const cta = page.getByTestId("frame-cta");
  expect(await css(cta, "text-align")).toBe("center");
  const [content, actions] = [await box(cta.locator(".cta-band-content")), await box(cta.locator(".cta-band-actions"))];
  expect(actions.y).toBeGreaterThan(content.y + content.height - 1);
  expect(await css(cta.locator(".cta-band-actions"), "flex-direction")).toBe("column");
  // Wider frame (834px inside): two columns, the band side by side again.
  await frame.evaluate((el) => (el.style.width = "868px"));
  expect(await columns('[data-testid="frame-features"] > li')).toBe(2);
  expect(await columns('[data-testid="frame-bento"] > *')).toBe(2);
  expect(await css(cta, "text-align")).toBe("start");
  // Without a container the window decides, as before: the split hero (no .section around it) is side by side.
  const split = page.getByTestId("hero-split");
  expect((await box(page.getByTestId("split-media"))).x).toBeGreaterThan((await box(split.locator(".hero-content"))).x + 100);
  // A .section is an inline-size container named "section".
  expect(await css(page.locator("section.section").first(), "container-name")).toBe("section");
  expect(await css(page.locator("section.section").first(), "container-type")).toBe("inline-size");
});

test("table: header in the hint colour, zebra rows, a hover tint, numbers on the end edge", async ({ page }) => {
  await go(page);
  const table = page.getByTestId("table");
  expect(await css(table.locator("thead th").first(), "color")).toBe(await token(page, "--color-text-hint"));
  expect(await css(table.locator("thead th").first(), "text-align")).toMatch(/^(start|left)$/);
  expect(await css(table.locator("td.table-num").first(), "text-align")).toBe("end");
  const rows = table.locator("tbody tr");
  const odd = await css(rows.nth(0), "background-color"), even = await css(rows.nth(1), "background-color");
  expect(even).toBe(await token(page, "--color-surface-1"));
  expect(odd).not.toBe(even);
  await rows.nth(2).hover();
  await expect.poll(() => css(rows.nth(2), "background-color")).not.toBe(odd);
  // The last row has no hairline under it (the frame's edge is there).
  expect(await css(rows.last().locator("td").first(), "border-bottom-width")).toBe("0px");
});

test("logo cloud: marks are 28px tall, centred in a wrapping row, in the hint colour", async ({ page }) => {
  await go(page);
  const logos = page.getByTestId("logos").locator("svg");
  for (const h of await logos.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) expect(h).toBe(28);
  expect(await css(page.getByTestId("logos").locator("li").first(), "color")).toBe(await token(page, "--color-text-hint"));
});

test("cta band: the accent band turns its primary button into the inverse pill, and its text into the accent's text colour", async ({ page }) => {
  await go(page);
  const band = page.getByTestId("cta-accent"), primary = page.getByTestId("cta-accent-primary");
  expect(await css(band, "background-color")).toBe(await token(page, "--color-accent"));
  expect(await css(band.locator(".cta-band-title"), "color")).toBe(await token(page, "--color-accent-text"));
  expect(await css(primary, "background-color")).toBe(await token(page, "--color-accent-text"));
  expect(await css(primary, "color")).toBe(await token(page, "--color-accent"));
  // Split from 768px: the actions beside the text.
  const content = await box(band.locator(".cta-band-content")), actions = await box(band.locator(".cta-band-actions"));
  expect(actions.x).toBeGreaterThan(content.x + content.width - 1);
  // The plain band is centred.
  expect(await css(page.getByTestId("cta"), "text-align")).toBe("center");
});

test("cta band, dark: the accent band is a deep accent mix, not the bright accent, with text, description and the pill at 4.5:1 or more", async ({ page }) => {
  await go(page);
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await settled(page);
  // Colours read back through a canvas pixel (color-mix() in oklab compares as plain sRGB); the band's colour is its
  // gradient's stops and its fill.
  const got = await page.getByTestId("cta-accent").evaluate((band) => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgb = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]; };
    const lum = (c: number[]) => {
      const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = "var(--color-accent)";
    const accent = rgb(getComputedStyle(probe).color);
    probe.remove();
    const cs = getComputedStyle(band);
    const stops = [...cs.backgroundImage.matchAll(/(?:oklab|oklch|rgba?|color)\([^()]*\)/g)].map((m) => rgb(m[0]));
    const fills = [rgb(cs.backgroundColor), ...stops];
    const primary = band.querySelector<HTMLElement>('[data-testid="cta-accent-primary"]')!;
    const text = rgb(getComputedStyle(band.querySelector(".cta-band-title")!).color);
    const desc = rgb(getComputedStyle(band.querySelector(".cta-band-description")!).color);
    return {
      stops: stops.length,
      darker: fills.every((f) => lum(f) < lum(accent) / 2),
      text: Math.min(...fills.map((f) => ratio(text, f))),
      // The description is translucent: blend it over each fill first.
      desc: Math.min(...fills.map((f) => ratio(desc.map((v, i) => v * 0.88 + f[i]! * 0.12), f))),
      pill: ratio(rgb(getComputedStyle(primary).color), rgb(getComputedStyle(primary).backgroundColor)),
    };
  });
  expect(got.stops).toBe(2);
  expect(got.darker).toBe(true);
  expect(got.text).toBeGreaterThanOrEqual(4.5);
  expect(got.desc).toBeGreaterThanOrEqual(4.5);
  expect(got.pill).toBeGreaterThanOrEqual(4.5);
});

test("decorative backgrounds: a grid and a glow behind the hero's content, gone in forced colours @chromium", async ({ page }) => {
  await go(page);
  const hero = page.getByTestId("hero");
  expect(await css(hero, "background-image", "::before")).toContain("linear-gradient");
  expect(await css(hero, "mask-image", "::before")).toContain("radial-gradient");
  expect(await css(hero, "background-image", "::after")).toContain("radial-gradient");
  expect(await css(hero, "z-index", "::before")).toBe("-1");
  expect(await css(hero, "isolation")).toBe("isolate");
  // Behind the content: the title is still what the pointer hits.
  const t = await box(page.getByTestId("hero-title"));
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest("[data-testid]")?.getAttribute("data-testid"), [t.x + t.width / 2, t.y + t.height / 2])).toBe("hero-title");
  expect(await css(page.getByTestId("cta-accent"), "background-image", "::before")).toContain("radial-gradient");
  await page.emulateMedia({ forcedColors: "active" });
  expect(await css(hero, "display", "::before")).toBe("none");
  expect(await css(hero, "display", "::after")).toBe("none");
});

test("reveal: what starts below the fold is hidden, then plays in once (rising, fading, children in turn) and ends plain @cross", async ({ page }) => {
  await go(page);
  const group = page.getByTestId("features");
  // The hero (on screen at load) is untouched; the feature grid (below) is armed and its children hidden.
  await expect(page.locator('[data-testid="hero"] [data-reveal], [data-testid="hero"][data-reveal]')).toHaveCount(0);
  await expect(group).toHaveAttribute("data-reveal", "hidden");
  expect(await css(group.locator(":scope > li").first(), "opacity")).toBe("0");
  // Slow the motion and spread the stagger so the middle of the entrance can be read.
  await stretch(page);
  await page.evaluate(() => document.documentElement.style.setProperty("--reveal-stagger", "800ms"));
  await group.scrollIntoViewIfNeeded();
  await expect(group).toHaveAttribute("data-reveal", "shown");
  expect(await seek(page, { ms: 2400 }, '[data-testid="features"]')).toBeGreaterThan(0);
  const read = () => group.locator(":scope > li").evaluateAll((els) => els.map((el) => {
    const s = getComputedStyle(el);
    return { opacity: Number(s.opacity), y: parseFloat(s.translate.split(" ")[1] ?? "0") || 0 };
  }));
  const mid = await read();
  // In flight: the first is part way, later ones are behind it (or not started), none past the end.
  expect(mid[0]!.opacity).toBeGreaterThan(0);
  expect(mid[0]!.opacity).toBeLessThan(1);
  expect(mid[0]!.y).toBeGreaterThan(0);
  expect(mid[0]!.y).toBeLessThan(12);
  for (let i = 1; i < mid.length; i++) expect(mid[i]!.opacity).toBeLessThanOrEqual(mid[i - 1]!.opacity);
  expect(mid.at(-1)!.opacity).toBeLessThan(mid[0]!.opacity);
  await release(page);
  await page.evaluate(() => document.documentElement.style.removeProperty("--reveal-stagger"));
  // Done: the mark is dropped and everything is plainly visible.
  await expect(group).not.toHaveAttribute("data-reveal");
  expect((await read()).every((r) => r.opacity === 1 && r.y === 0)).toBe(true);
  // Scrolling away and back doesn't play it again.
  await page.evaluate(() => scrollTo(0, 0));
  await group.scrollIntoViewIfNeeded();
  await expect(group).not.toHaveAttribute("data-reveal");
});

test("reveal: a manual --reveal-i staggers separate blocks", async ({ page }) => {
  await go(page);
  const delays = await page.locator('[data-testid^="reveal-"]').evaluateAll((els) => els.map((el) => getComputedStyle(el).getPropertyValue("--reveal-i").trim()));
  expect(delays).toEqual(["0", "1", "2"]);
  // Long enough that the entrance is still running (and the delay still set) when it is read.
  await stretch(page);
  await page.getByTestId("reveal-2").scrollIntoViewIfNeeded();
  await expect(page.getByTestId("reveal-2")).toHaveAttribute("data-reveal", "shown");
  const delay = (id: string) => page.getByTestId(id).evaluate((el) => parseFloat(getComputedStyle(el).animationDelay));
  expect(await delay("reveal-0")).toBe(0);
  expect(await delay("reveal-2")).toBeGreaterThan(await delay("reveal-1"));
  expect(await delay("reveal-1")).toBeGreaterThan(0);
  await release(page);
});

for (const how of ["media", "attr"] as const) {
  test(`reveal under reduced motion (${how}): nothing is ever hidden`, async ({ page }) => {
    if (how === "media") await page.emulateMedia({ reducedMotion: "reduce" });
    else {
      // Set before the page mounts: open another page, mark <html>, then switch pages (no reload, so the mark stays).
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto("/#button");
      await page.evaluate(() => void (document.documentElement.dataset.motion = "reduce"));
    }
    await go(page);
    await expect(page.locator("[data-reveal]")).toHaveCount(0);
    expect(await css(page.getByTestId("features").locator(":scope > li").last(), "opacity")).toBe("1");
  });
}

test("reveal is progressive: an element with the class but no script mark is visible, and printing shows hidden ones", async ({ page }) => {
  await go(page);
  const plain = await page.evaluate(() => {
    const el = document.body.appendChild(document.createElement("div"));
    el.className = "reveal";
    el.textContent = "스크립트 없이";
    const s = getComputedStyle(el);
    const r = [s.opacity, s.translate];
    el.remove();
    return r;
  });
  expect(plain).toEqual(["1", "none"]);
  await expect(page.getByTestId("features")).toHaveAttribute("data-reveal", "hidden");
  await page.emulateMedia({ media: "print" });
  expect(await css(page.getByTestId("features").locator(":scope > li").first(), "opacity")).toBe("1");
});

test("no axe violations @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await go(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});

test("landing page (all blocks together): no axe violations, and the reveal leaves nothing hidden once scrolled through @chromium", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#landing");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('[data-reveal="hidden"]').first()).toBeAttached();
  // Scroll to the bottom in steps, as a reader would.
  // (A frame or two at each step: the observer reports once per frame, and a block skipped between frames stays hidden
  // until it is scrolled back to.)
  for (let y = 0; y < 8000; y += 400) await page.evaluate((y) => new Promise((r) => { scrollTo(0, y); requestAnimationFrame(() => requestAnimationFrame(r)); }), y);
  await expect(page.locator('[data-reveal="hidden"]')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});
