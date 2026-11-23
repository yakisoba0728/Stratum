import { test, expect, type Page, settled } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.describe.configure({ mode: "default" });

test.beforeEach(async ({ page }) => {
  await page.goto("/#fileupload");
  await page.evaluate(() => document.fonts.ready);
});

/** Reads one computed property every frame until it has changed and then held still for 300ms (or `cap` ms pass unchanged). */
const sample = (page: Page, selector: string, prop: string, cap = 3000) =>
  page.evaluate(
    ([sel, p, max]) =>
      new Promise<string[]>((done) => {
        const out: string[] = [];
        const t0 = performance.now();
        let changedAt = 0;
        const tick = () => {
          const el = document.querySelector(sel as string);
          const v = el ? getComputedStyle(el).getPropertyValue(p as string) : "";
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
const slow = (page: Page) =>
  page.evaluate(() => {
    const s = document.documentElement.style;
    s.setProperty("--dur-fast", "480ms");
    s.setProperty("--dur", "720ms");
    s.setProperty("--dur-slow", "1280ms");
  });
const png = (name: string, size = 2000) => ({ name, mimeType: "image/png", buffer: Buffer.alloc(size) });
const photos = (page: Page) => page.locator("section").filter({ has: page.getByTestId("photos") });
const zone = '[aria-labelledby="album-h"] .dropzone';
const rows = (page: Page) => photos(page).locator(".upload-item-name");

/** Drags files (made in the page) onto an element with the same events a real drag fires. Playwright cannot drag files
    from the OS, so the DataTransfer is built in the page; the events and their order are the browser's own. */
const dropFiles = (page: Page, selector: string, names: string[], { drop = true } = {}) =>
  page.evaluate(
    ([sel, list, doDrop]) => {
      const el = document.querySelector(sel as string)!;
      const dt = new DataTransfer();
      for (const n of list as string[]) dt.items.add(new File([new Uint8Array(100)], n, { type: n.endsWith(".png") ? "image/png" : "text/plain" }));
      const fire = (type: string, target: Element = el) => target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
      fire("dragenter");
      fire("dragenter", el.querySelector(".dropzone-title")!); // moving over a child must not flicker
      fire("dragleave");
      fire("dragover", el.querySelector(".dropzone-title")!);
      if (doDrop) fire("drop", el.querySelector(".dropzone-title")!);
    },
    [selector, names, drop] as const,
  );

test("clicking the zone opens the picker; files are listed, bad ones explained @cross", async ({ page }) => {
  const chooser = page.waitForEvent("filechooser");
  await page.locator(zone).click();
  const fc = await chooser;
  expect(fc.isMultiple()).toBe(true);
  await fc.setFiles([png("바다.png"), png("노을.png"), { name: "메모.txt", mimeType: "text/plain", buffer: Buffer.from("x") }, png("큰사진.png", 6 * 1024 * 1024)]);
  await expect(rows(page)).toHaveText(["바다.png", "노을.png"]);
  const alert = photos(page).locator(".field-reveal[data-open] [role=alert]");
  await expect(alert).toContainText("메모.txt: 받을 수 없는 형식입니다.");
  await expect(alert).toContainText("큰사진.png: 5 MB보다 큽니다.");
  await expect(page.getByTestId("photos-count")).toHaveText("2장 · 거절 2건");
  // The 4-file limit counts what is already there.
  await page.getByTestId("photos").setInputFiles([png("a.png"), png("b.png"), png("c.png")]);
  await expect(rows(page)).toHaveCount(4);
  await expect(alert).toHaveText("c.png: 최대 4개까지 올릴 수 있습니다.");
});

// One picker per test: Firefox (under Playwright) sometimes ignores a key that would open a second picker right after one
// closed, so each key gets a fresh page.
for (const key of ["Enter", "Space"]) {
  test(`keyboard: Tab rings the zone, ${key} opens the picker @cross`, async ({ page, browserName }) => {
    await page.locator("main h1").evaluate((el) => { el.tabIndex = -1; el.focus(); });
    // Tab from the page title: the file input is the first stop. (WebKit's Tab skips non-text controls by default, as Safari does.)
    if (browserName === "webkit") await page.getByTestId("photos").focus();
    else await page.keyboard.press("Tab");
    await expect(page.getByTestId("photos")).toBeFocused();
    await expect.poll(() => page.locator(zone).evaluate((el) => getComputedStyle(el).outlineOffset)).toBe("2px");
    const chooser = page.waitForEvent("filechooser", { timeout: 3000 });
    await page.keyboard.press(key);
    await (await chooser).setFiles([png(`${key}.png`)]);
    await expect(rows(page)).toHaveText([`${key}.png`]);
  });
}

test("dragging files over the zone lights it up, mid-transition too, and dropping adds them @cross", async ({ page }) => {
  await slow(page);
  const bg = sample(page, zone, "background-color");
  await dropFiles(page, zone, ["여행.png"], { drop: false });
  const colors = await bg;
  expect(new Set(colors).size).toBeGreaterThan(2); // from, several in-between frames, to
  await expect(page.locator(zone)).toHaveAttribute("data-over");
  await expect.poll(() => page.locator(`${zone} .dropzone-icon`).evaluate((el) => getComputedStyle(el).translate)).toBe("0px -6px");
  await dropFiles(page, zone, ["여행.png", "일정.txt"]);
  await expect(page.locator(zone)).not.toHaveAttribute("data-over");
  await expect(rows(page)).toHaveText(["여행.png"]);
  await expect(photos(page).locator("[role=alert]").first()).toContainText("일정.txt");
});

test("progress eases forward, done turns green, a failure offers retry @chromium", async ({ page }) => {
  await slow(page);
  await page.getByTestId("photos").setInputFiles([png("바다.png"), png("실패-산.png")]);
  // The bar is a Progress: its fill slides in by `translate` (-100% empty, 0 full).
  const first = '[aria-labelledby="album-h"] .upload-item:nth-child(1) .upload-progress > .progress-bar';
  const shifts = (await sample(page, first, "translate", 6000)).map((t) => parseFloat(t) || 0);
  // Each 20% jump is eased: some frames land between the steps.
  const box = await page.locator(first).evaluate((el) => el.parentElement!.getBoundingClientRect().width);
  const widths = shifts.map((x) => box + x);
  expect(widths.some((w) => Math.abs((w / box) * 5 - Math.round((w / box) * 5)) > 0.1)).toBe(true);
  const items = photos(page).locator(".upload-item");
  await expect(items.nth(0)).toHaveAttribute("data-state", "done", { timeout: 10_000 });
  await expect(items.nth(0).getByRole("progressbar", { name: "바다.png 업로드" })).toHaveAttribute("aria-valuenow", "100");
  await expect(items.nth(1)).toHaveAttribute("data-state", "error", { timeout: 10_000 });
  await expect(items.nth(1).getByRole("alert")).toHaveText("연결이 끊겨 올리지 못했습니다.");
  await items.nth(1).getByRole("button", { name: "다시 시도" }).click();
  await expect(items.nth(1)).toHaveAttribute("data-state", "progress");
});

test("removing a file moves focus to the next row, then back to the input @cross", async ({ page }) => {
  await page.getByTestId("photos").setInputFiles([png("a.png"), png("b.png"), png("c.png")]);
  await page.getByRole("button", { name: "b.png 삭제" }).click();
  await expect(rows(page)).toHaveText(["a.png", "c.png"]);
  await expect(page.getByRole("button", { name: "c.png 삭제" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "a.png 삭제" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(rows(page)).toHaveCount(0);
  await expect(page.getByTestId("photos")).toBeFocused();
  await expect(page.getByTestId("photos-count")).toHaveText("0장 · 거절 0건");
});

/** Every frame until `stop`: the time, the top of each named row (and its height), the top of what follows the upload,
    and how many rows are leaving. */
type Frame = { t: number; rows: Record<string, [number, number]>; below: number; leaving: number };
const watch = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __f: Frame[]; __stop: boolean };
    w.__f = [];
    w.__stop = false;
    // Stamped with the frame's own time (what animations advance by), not the moment the callback got to run.
    const tick = (t: number) => {
      const rows: Record<string, [number, number]> = {};
      for (const li of document.querySelectorAll<HTMLElement>('[aria-labelledby="album-h"] .upload-item')) {
        const r = li.getBoundingClientRect();
        rows[li.querySelector(".upload-item-name")!.textContent!] = [r.top, r.height];
      }
      w.__f.push({
        t,
        rows,
        below: document.querySelector('[data-testid="photos-count"]')!.getBoundingClientRect().top,
        leaving: document.querySelectorAll('[aria-labelledby="album-h"] .upload-item[data-leaving]').length,
      });
      if (!w.__stop) requestAnimationFrame(tick);
    };
    tick(document.timeline.currentTime as number);
  });
const frames = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __f: Frame[]; __stop: boolean };
    w.__stop = true;
    return w.__f;
  });
/** Rises only, never faster than `max` px/ms between two frames: a smooth fold peaks near 0.25 at these timings, a whole
    row jumping in one frame is above 3. */
const glides = (ys: [number, number][], max = 0.6) => {
  for (let i = 1; i < ys.length; i++) {
    const [t0, y0] = ys[i - 1], [t1, y1] = ys[i];
    expect(y1).toBeLessThanOrEqual(y0 + 0.5);
    expect((y0 - y1) / Math.max(t1 - t0, 16)).toBeLessThan(max);
  }
};
/** The frame a folded row leaves the DOM moves nothing: it had already given up all of its room. */
const noStepOnLeave = (f: Frame[], read: (x: Frame) => number | undefined) => {
  let seen = 0;
  for (let i = 1; i < f.length; i++) {
    const a = read(f[i - 1]), b = read(f[i]);
    if (f[i].leaving >= f[i - 1].leaving || a === undefined || b === undefined) continue;
    seen++;
    expect(Math.abs(b - a)).toBeLessThan(1);
  }
  expect(seen).toBeGreaterThan(0);
};

test("a removed row folds away while the rows below rise into its room, also for two removals in a row @chromium", async ({ page }) => {
  await page.evaluate(() => document.documentElement.style.setProperty("--dur", "1500ms"));
  await page.getByTestId("photos").setInputFiles([png("a.png"), png("b.png"), png("c.png"), png("d.png")]);
  await expect(rows(page)).toHaveCount(4);
  await page.waitForTimeout(1700); // the rows' own entrance
  const start = await page.locator('[aria-labelledby="album-h"] .upload-item').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  const belowStart = await page.getByTestId("photos-count").evaluate((el) => el.getBoundingClientRect().top);
  await watch(page);
  await page.getByRole("button", { name: "b.png 삭제" }).click();
  await expect(page.getByRole("button", { name: "c.png 삭제" })).toBeFocused(); // focus skips the folding row
  await page.waitForTimeout(250);
  await page.keyboard.press("Enter"); // c goes too, while b is still folding
  await expect(page.getByRole("button", { name: "d.png 삭제" })).toBeFocused();
  await expect(page.locator('[aria-labelledby="album-h"] .upload-item[data-leaving]')).toHaveCount(0, { timeout: 5000 });
  await page.waitForTimeout(200);
  const f = await frames(page);
  await expect(rows(page)).toHaveText(["a.png", "d.png"]);

  // The folding row shrinks through many in-between heights and fades; the rows below and the line under the upload rise
  // smoothly, with no step when a folded row finally leaves the DOM.
  const bHeights = f.filter((x) => x.rows["b.png"]).map((x) => x.rows["b.png"][1]);
  expect(new Set(bHeights.filter((h) => h > 1 && h < bHeights[0] - 1).map(Math.round)).size).toBeGreaterThan(4);
  for (let i = 1; i < bHeights.length; i++) expect(bHeights[i]).toBeLessThanOrEqual(bHeights[i - 1] + 0.5);
  glides(f.filter((x) => x.rows["d.png"]).map((x) => [x.t, x.rows["d.png"][0]]));
  glides(f.map((x) => [x.t, x.below]));
  noStepOnLeave(f, (x) => x.below);
  noStepOnLeave(f, (x) => x.rows["d.png"]?.[0]);
  expect(f.some((x) => x.leaving === 2)).toBe(true);
  // Where it all lands: d where b stood, the text below up by exactly two rows' room.
  const end = await page.locator('[aria-labelledby="album-h"] .upload-item').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect(end[0]).toBeCloseTo(start[0], 0);
  expect(end[1]).toBeCloseTo(start[1], 0);
  const belowEnd = await page.getByTestId("photos-count").evaluate((el) => el.getBoundingClientRect().top);
  expect(belowEnd).toBeCloseTo(belowStart - (start[2] - start[0]), 0);
});

test("removing the first row and then the last leaves no step behind @chromium", async ({ page }) => {
  await page.evaluate(() => document.documentElement.style.setProperty("--dur", "1500ms"));
  const below = () => page.getByTestId("photos-count").evaluate((el) => el.getBoundingClientRect().top);
  const empty = await below();
  await page.getByTestId("photos").setInputFiles([png("a.png"), png("b.png")]);
  await expect(rows(page)).toHaveCount(2);
  await page.waitForTimeout(1700);
  await watch(page);
  await page.getByRole("button", { name: "a.png 삭제" }).click();
  await page.waitForTimeout(300);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("photos")).toBeFocused();
  await expect(page.locator('[aria-labelledby="album-h"] .upload-list')).toHaveCount(0, { timeout: 5000 });
  await page.waitForTimeout(200);
  const f = await frames(page);
  glides(f.map((x) => [x.t, x.below]));
  noStepOnLeave(f, (x) => x.below);
  expect(await below()).toBeCloseTo(empty, 0);
});

test("no axe violations while a row folds away @chromium", async ({ page }) => {
  await page.getByTestId("photos").setInputFiles([png("a.png"), png("b.png")]);
  await expect(rows(page)).toHaveCount(2);
  await settled(page); // past the rows' entrance (axe would read a half-faded row's contrast)
  await page.evaluate(() => document.documentElement.style.setProperty("--dur", "6000ms"));
  await page.locator('[aria-labelledby="album-h"] .upload-item:first-child .upload-remove').click();
  await expect(page.locator('[aria-labelledby="album-h"] .upload-item[data-leaving]')).toHaveAttribute("inert");
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
});

test("a required upload in a form: the message and a shake, then the chosen file is submitted @cross", async ({ page }) => {
  await slow(page);
  const receipt = page.getByTestId("receipt");
  const box = '[aria-labelledby="expense-h"] .dropzone';
  const shake = sample(page, box, "transform");
  await page.getByRole("button", { name: "청구하기" }).click();
  expect((await shake).some((t) => t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)")).toBe(true);
  await expect(page.locator('[aria-labelledby="expense-h"] .field-reveal[data-open] [role=alert]')).not.toBeEmpty();
  await expect(receipt).toBeFocused();
  await receipt.setInputFiles([{ name: "택시.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") }]);
  await receipt.setInputFiles([{ name: "식대.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") }]); // replaces
  await expect(page.locator('[aria-labelledby="expense-h"] .upload-item-name')).toHaveText(["식대.pdf"]);
  await page.getByRole("button", { name: "청구하기" }).click();
  await expect(page.getByTestId("sent")).toHaveText("보냄: 식대.pdf");
});

test("reduced motion: rows appear without travel and go at once @chromium", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const tr = sample(page, '[aria-labelledby="album-h"] .upload-item', "translate", 1500);
  await page.getByTestId("photos").setInputFiles([png("a.png"), png("b.png")]);
  expect((await tr).filter(Boolean).every((v) => v === "none" || v === "0px")).toBe(true);
  await watch(page);
  await page.getByRole("button", { name: "a.png 삭제" }).click();
  await expect(rows(page)).toHaveText(["b.png"]);
  await page.waitForTimeout(300);
  const f = await frames(page);
  expect(f.every((x) => x.leaving === 0)).toBe(true);
});

test("a disabled upload takes nothing", async ({ page }) => {
  const locked = page.getByLabel("계약서", { exact: true });
  await expect(locked).toBeDisabled();
  await dropFiles(page, '[aria-labelledby="locked-h"] .dropzone', ["a.png"]);
  await expect(page.locator('[aria-labelledby="locked-h"] .upload-item')).toHaveCount(0);
});

test("no axe violations, with files, errors and keyboard focus @chromium", async ({ page }) => {
  await page.getByTestId("photos").setInputFiles([png("바다.png"), png("실패-산.png"), { name: "메모.txt", mimeType: "text/plain", buffer: Buffer.from("x") }]);
  await expect(photos(page).locator(".upload-item[data-state=error]")).toHaveCount(1, { timeout: 10_000 });
  await page.getByTestId("photos").focus();
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
});
