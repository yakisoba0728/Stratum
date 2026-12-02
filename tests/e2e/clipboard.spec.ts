import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

// CopyButton and CodeBlock. Nothing here differs between engines (the fallback path is covered by unit tests), so it runs
// in Chromium by default; `--full` runs it everywhere. Only Chromium lets Playwright grant clipboard permissions
// (Firefox and WebKit reject "clipboard-read"/"clipboard-write"), so the clipboard is engine-aware:
// - Chromium: the real Clipboard API, read back with readText.
// - Firefox, WebKit: navigator.clipboard.writeText is replaced before the page loads by one that keeps the text, so a
//   copy is still verified (what the component wrote) without a permission the engine can't give.
test.describe.configure({ timeout: 60_000 });

let realClipboard = false;
test.beforeEach(async ({ page, context, browserName }) => {
  realClipboard = browserName === "chromium";
  if (realClipboard) await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  else {
    await page.addInitScript(() => {
      const w = window as unknown as { __copied: string[] };
      w.__copied = [];
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async (t: string) => void w.__copied.push(t), readText: async () => w.__copied.at(-1) ?? "" },
      });
    });
  }
  await page.goto("/#clipboard");
  await page.evaluate(() => document.fonts.ready);
});

/** What the last copy put on the clipboard (the real one in Chromium, the recorded write elsewhere). */
const clipboardText = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
/** Empties the clipboard between copies of the same text. */
const clearClipboard = (page: Page) =>
  page.evaluate((real) => (real ? navigator.clipboard.writeText("") : void ((window as unknown as { __copied: string[] }).__copied = [])), realClipboard);
const live = (testId: string) => `[data-testid="${testId}"] + .copy-btn-live`;
/** Opacity and scale of each of a copy button's three icons. */
const icons = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((b) =>
    Object.fromEntries(["copy", "check", "failed"].map((k) => {
      const cs = getComputedStyle(b.querySelector(`.copy-btn-${k}`)!);
      return [k, { o: Number(cs.opacity), s: cs.scale === "none" ? 1 : Number(cs.scale.split(" ")[0]) }];
    })) as Record<"copy" | "check" | "failed", { o: number; s: number }>,
  );

test("copies with a real click, morphs to a check, reads the result, and comes back", async ({ page }) => {
  const b = page.getByTestId("copy-icon");
  await expect(b).toHaveAccessibleName("초대 코드 복사");
  await b.click();
  await expect(b).toHaveAttribute("data-state", "copied");
  expect(await clipboardText(page)).toBe("TEAM-2026-ALPHA");
  await expect(page.locator(live("copy-icon"))).toHaveText("복사했습니다");
  await expect(page.getByTestId("copies")).toContainText("복사 1번");
  // The name never changes while the check shows.
  await expect(b).toHaveAccessibleName("초대 코드 복사");
  await settled(page);
  const on = await icons(page, "copy-icon");
  expect(on.check).toEqual({ o: 1, s: 1 });
  expect(on.copy.o).toBe(0);
  // Back to the copy icon after the timeout (1.5s).
  await expect(b).toHaveAttribute("data-state", "idle", { timeout: 4000 });
});

test("the icon morph: the copy icon shrinks out while the check pops in (spring), mid-way both are partial", async ({ page }) => {
  // copy-hold keeps the check for a minute. With the usual 1.5s, a slower engine's scrub outlasts the real timer: the
  // state flips back to idle mid-scrub and the reverse transition replaces the one being read.
  const b = page.getByTestId("copy-hold");
  await stretch(page);
  await b.click();
  await expect(b).toHaveAttribute("data-state", "copied");
  const s = await scrub(page, '[data-testid="copy-hold"]', 10, () => icons(page, "copy-hold"));
  await expect(b).toHaveAttribute("data-state", "copied");
  await release(page);
  // The check grows from small and fades in; somewhere it overshoots its size a little (the spring).
  expect(s[0]!.check.s).toBeLessThan(0.8);
  expect(s.some((x) => x.check.o > 0.05 && x.check.o < 0.95)).toBe(true);
  expect(Math.max(...s.map((x) => x.check.s))).toBeGreaterThan(1);
  // The copy icon leaves faster than the check arrives: it is gone while the check is still coming.
  const gone = s.findIndex((x) => x.copy.o === 0);
  expect(gone).toBeGreaterThan(0);
  expect(s[gone]!.check.s).not.toBe(1);
  expect(s.at(-1)!.check).toEqual({ o: 1, s: 1 });
});

test("rapid presses never stack: one check, one message, and the check stays for the timeout after the last press", async ({ page }) => {
  const b = page.getByTestId("copy-icon");
  for (let i = 0; i < 4; i++) await b.click();
  await expect(b).toHaveAttribute("data-state", "copied");
  await expect(page.locator(live("copy-icon"))).toHaveText("복사했습니다");
  await settled(page);
  const on = await icons(page, "copy-icon");
  expect([on.copy.o, on.check.o, on.failed.o]).toEqual([0, 1, 0]);
  await expect(b).toHaveAttribute("data-state", "idle", { timeout: 4000 });
});

test("the labelled form keeps its width while the label switches, and copies a fresh value each time", async ({ page }) => {
  const b = page.getByTestId("copy-text");
  const w = (await b.boundingBox())!.width;
  await b.click();
  await expect(b.locator(".copy-btn-labels > [data-current]")).toHaveText("복사했습니다");
  expect((await b.boundingBox())!.width).toBeCloseTo(w, 0);
  expect(await clipboardText(page)).toBe("https://example.com/invite/1");
  await expect(b).toHaveAttribute("data-state", "idle", { timeout: 4000 });
  await b.click();
  await expect.poll(() => clipboardText(page)).toBe("https://example.com/invite/2");
});

test("a failure shows the warning mark, says what to do, and puts it in the title", async ({ page }) => {
  const b = page.getByTestId("copy-fail");
  await b.click();
  await expect(b).toHaveAttribute("data-state", "failed");
  await expect(page.locator(live("copy-fail"))).toHaveText("복사하지 못했습니다. 직접 선택해 복사하세요");
  await expect(b).toHaveAttribute("title", "복사하지 못했습니다. 직접 선택해 복사하세요");
  await settled(page);
  expect((await icons(page, "copy-fail")).failed.o).toBe(1);
});

test("in a frame whose permissions policy refuses clipboard-write, the copy command runs inside the click @chromium", async ({ page }) => {
  // The Clipboard API would be refused there, and the copy command run after that await, outside the click: only
  // Chromium's few seconds of activation let it through. The policy says so up front, so the command runs in the click.
  await page.evaluate(() => {
    const f = document.createElement("iframe");
    f.id = "policy-frame";
    f.allow = "clipboard-write 'none'";
    f.src = "/#clipboard";
    f.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647;border:0;background:white";
    document.body.append(f);
  });
  const frame = (await (await page.locator("#policy-frame").elementHandle())!.contentFrame())!;
  await frame.waitForFunction(() => document.documentElement.dataset.page === "clipboard");
  const allowed = await frame.evaluate(() => {
    const w = window as unknown as { __log: string[] };
    w.__log = [];
    const exec = document.execCommand.bind(document);
    document.execCommand = (cmd: string, ...rest: [boolean?, string?]) => {
      w.__log.push(`${cmd} in ${window.event?.type ?? "no event"}`);
      return exec(cmd, ...rest);
    };
    const write = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (t: string) => (w.__log.push("writeText"), write(t));
    const d = document as Document & { featurePolicy?: { allowsFeature(f: string): boolean } };
    return d.featurePolicy?.allowsFeature("clipboard-write");
  });
  expect(allowed).toBe(false);
  const b = frame.getByTestId("copy-icon");
  await b.click();
  await expect(b).toHaveAttribute("data-state", "copied");
  expect(await frame.evaluate(() => (window as unknown as { __log: string[] }).__log)).toEqual(["copy in click"]);
  expect(await frame.evaluate(() => navigator.clipboard.readText())).toBe("TEAM-2026-ALPHA");
});

test("keyboard: Enter and Space copy, and focus stays on the button", async ({ page }) => {
  await page.getByTestId("copy-icon").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("copy-icon")).toHaveAttribute("data-state", "copied");
  expect(await clipboardText(page)).toBe("TEAM-2026-ALPHA");
  await clearClipboard(page);
  await expect(page.getByTestId("copy-icon")).toHaveAttribute("data-state", "idle", { timeout: 4000 });
  await page.keyboard.press("Space");
  await expect(page.getByTestId("copy-icon")).toHaveAttribute("data-state", "copied");
  expect(await clipboardText(page)).toBe("TEAM-2026-ALPHA");
  // Focus never left the button.
  await expect(page.getByTestId("copy-icon")).toBeFocused();
});

test("CodeBlock: tokens take the block's colour variables, which follow the theme", async ({ page }) => {
  const block = page.getByTestId("code-tsx");
  const read = () => block.evaluate((el) => {
    const probe = document.createElement("i");
    el.append(probe);
    const want = (v: string) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
    const got = (sel: string) => getComputedStyle(el.querySelector(sel)!).color;
    const r = {
      keyword: [got(".tok-keyword"), want("--color-accent")], string: [got(".tok-string"), want("--color-success")],
      tag: [got(".tok-tag"), want("--color-accent")], comment: [got(".tok-comment"), want("--color-text-hint")],
      italic: getComputedStyle(el.querySelector(".tok-comment")!).fontStyle,
    };
    probe.remove();
    return r;
  });
  const light = await read();
  for (const k of ["keyword", "string", "tag", "comment"] as const) expect(light[k][0]).toBe(light[k][1]);
  expect(light.italic).toBe("italic");
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await settled(page);
  const dark = await read();
  for (const k of ["keyword", "string", "tag", "comment"] as const) expect(dark[k][0]).toBe(dark[k][1]);
  expect(dark.keyword[0]).not.toBe(light.keyword[0]);
});

test("CodeBlock: every token colour reads at 4.5:1 or more on the block, light and dark; none is the danger red", async ({ page }) => {
  // Colours are read back through a canvas pixel, so color-mix() and oklab() values compare as plain sRGB.
  const read = () => page.evaluate(() => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgb = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]; };
    const lum = (c: number[]) => {
      const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
    const probe = document.createElement("i");
    document.body.append(probe);
    probe.style.color = "var(--color-danger)";
    const danger = rgb(getComputedStyle(probe).color);
    probe.remove();
    const out: Record<string, { ratio: number; danger: boolean }> = {};
    for (const block of document.querySelectorAll<HTMLElement>(".code-block")) {
      const bg = rgb(getComputedStyle(block).backgroundColor);
      for (const t of block.querySelectorAll<HTMLElement>("[class^='tok-']")) {
        const c = rgb(getComputedStyle(t).color);
        out[t.className] = { ratio: Math.min(out[t.className]?.ratio ?? Infinity, ratio(c, bg)), danger: c.join() === danger.join() };
      }
    }
    return out;
  });
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await settled(page);
    const got = await read();
    expect(Object.keys(got).length, theme).toBeGreaterThanOrEqual(6);
    for (const [k, v] of Object.entries(got)) {
      expect(v.ratio, `${theme} ${k}`).toBeGreaterThanOrEqual(4.5);
      expect(v.danger, `${theme} ${k}`).toBe(false);
    }
  }
});

test("CodeBlock: the copy button copies the code exactly, without line numbers; numbers sit in a right-aligned gutter", async ({ page }) => {
  const block = page.getByTestId("code-tsx");
  await block.getByRole("button", { name: "코드 복사" }).click();
  const text = await clipboardText(page);
  expect(text.startsWith('import { Button, toast } from "@yakihyuk0728/stratum-ui";\n\n// 결제 수단을')).toBe(true);
  expect(text).not.toMatch(/^\s*\d+\s*import/);
  // Selecting the whole block doesn't pick up the numbers either.
  const selected = await block.locator("code").evaluate((code) => {
    const r = document.createRange();
    r.selectNodeContents(code);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(r);
    return getSelection()!.toString();
  });
  // A hand selection copies the same lines, one break each (Firefox needs the real newline at each line's end; Chromium
  // and WebKit must not add a second one for the line's block).
  expect(selected.trimEnd()).toBe(text.trimEnd());
  // Line 9's number ends where line 10's does (right-aligned), and the code starts after the gutter on every line.
  const g = await block.evaluate((el) => {
    const lines = [...el.querySelectorAll<HTMLElement>(".code-line")];
    const num = (i: number) => { const cs = getComputedStyle(lines[i]!, "::before"); return { content: cs.content, right: parseFloat(cs.left) + parseFloat(cs.width) }; };
    return {
      n9: num(8), n10: num(9), pad: parseFloat(getComputedStyle(lines[0]!).paddingLeft), count: lines.length,
      // The newline at a line's end draws no extra row: every line, empty or not, is one 20px row.
      heights: [...new Set(lines.map((l) => Math.round(l.getBoundingClientRect().height)))],
    };
  });
  expect(g.n9.right).toBe(g.n10.right);
  expect(g.pad).toBeGreaterThan(16);
  expect(g.count).toBe(15);
  expect(g.heights).toEqual([20]);
});

test("CodeBlock: a block that scrolls is a named, focusable region a keyboard can scroll", async ({ page, browserName }) => {
  const long = page.getByTestId("code-long").locator("pre");
  await expect(long).toHaveAttribute("role", "region");
  await expect(long).toHaveAttribute("aria-label", "회의실 예약 기록");
  expect((await long.boundingBox())!.height).toBeLessThanOrEqual(241);
  await long.focus();
  await expect(long).toBeFocused();
  // Scrolling a focused box by key is the browser's own behaviour: checked in Chromium, where it is certain.
  if (browserName !== "chromium") return;
  await page.keyboard.press("PageDown");
  await expect.poll(() => long.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});

test("CodeBlock: wrap keeps long lines inside; without it the block scrolls sideways and becomes a region", async ({ page }) => {
  // Narrow, so the long line can't fit on one row whatever the playground's layout (at 1280px it did fit).
  await page.setViewportSize({ width: 600, height: 900 });
  const pre = page.getByTestId("code-json").locator("pre");
  const over = () => pre.evaluate((el) => el.scrollWidth - el.clientWidth);
  const line = page.getByTestId("code-json").locator(".code-line").nth(-2);
  await expect(line).toContainText('"description"');
  // Wrapped: two rows or more of the 20px line height, and nothing sticks out sideways.
  await expect.poll(async () => (await line.boundingBox())!.height).toBeGreaterThanOrEqual(40);
  expect(await over()).toBeLessThanOrEqual(1);
  // The continuation rows stay clear of the gutter: every text row starts at or after the line's start padding.
  const rows = await line.evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    const start = el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft);
    return [...r.getClientRects()].map((x) => x.left - start);
  });
  expect(Math.min(...rows)).toBeGreaterThanOrEqual(-0.5);
  await page.getByTestId("wrap").uncheck({ force: true });
  await expect.poll(over).toBeGreaterThan(50);
  await expect(pre).toHaveAttribute("role", "region");
  await expect(pre).toHaveAttribute("tabindex", "0");
});

test("CodeBlock without a bar: the copy button sits in the top end corner and the code keeps clear of it", async ({ page }) => {
  const block = page.getByTestId("code-sh");
  const b = (await block.getByRole("button", { name: "코드 복사" }).boundingBox())!;
  const box = (await block.boundingBox())!;
  expect(box.x + box.width - (b.x + b.width)).toBeCloseTo(6, 0);
  expect(b.y - box.y).toBeCloseTo(6, 0);
  const pad = await block.locator("pre").evaluate((el) => parseFloat(getComputedStyle(el).paddingRight));
  expect(pad).toBeGreaterThanOrEqual(b.width);
});

test("RTL: the code stays left to right; the bar's copy button moves to the left end", async ({ page }) => {
  await page.goto("/?dir=rtl#clipboard");
  await page.evaluate(() => document.fonts.ready);
  const block = page.getByTestId("code-tsx");
  expect(await block.locator("pre").evaluate((el) => getComputedStyle(el).direction)).toBe("ltr");
  const b = (await block.getByRole("button", { name: "코드 복사" }).boundingBox())!;
  const title = (await block.locator(".code-block-title").boundingBox())!;
  expect(b.x).toBeLessThan(title.x);
  // Numbers still on the left of the code.
  const pad = await block.locator(".code-line").first().evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft));
  expect(pad).toBeGreaterThan(16);
});

test("reduced motion: the icons cross-fade without changing size", async ({ page }) => {
  await page.evaluate(() => (document.documentElement.dataset.motion = "reduce"));
  await stretch(page);
  await page.getByTestId("copy-hold").click(); // held: no timer flipping it back while it is read
  await expect(page.getByTestId("copy-hold")).toHaveAttribute("data-state", "copied");
  expect(await seek(page, 0.5, '[data-testid="copy-hold"]')).toBeGreaterThan(0);
  const mid = await icons(page, "copy-hold");
  await release(page);
  expect(mid.check.s).toBe(1);
  expect(mid.copy.s).toBe(1);
});

test("inline .code: mono, tinted, and a long identifier breaks instead of overflowing", async ({ page }) => {
  const code = page.getByTestId("inline-code");
  const r = await code.evaluate((el) => ({ font: getComputedStyle(el).fontFamily, bg: getComputedStyle(el).backgroundColor, rects: el.getClientRects().length, parent: el.parentElement!.getBoundingClientRect().right, right: Math.max(...[...el.getClientRects()].map((x) => x.right)) }));
  expect(r.font).toMatch(/mono/i);
  expect(r.bg).not.toBe("rgba(0, 0, 0, 0)");
  expect(r.right).toBeLessThanOrEqual(r.parent + 1);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await code.evaluate((el) => el.getClientRects().length)).toBeGreaterThan(1);
});

test("no axe violations on the page @chromium", async ({ page }) => {
  await page.getByTestId("copy-icon").click();
  await settled(page);
  const r = await new AxeBuilder({ page }).include("main").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
