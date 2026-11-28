import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

test.describe.configure({ mode: "default" });

test.beforeEach(async ({ page }) => {
  await page.goto("/#fileupload");
  await page.evaluate(() => document.fonts.ready);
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
  await stretch(page);
  await dropFiles(page, zone, ["여행.png"], { drop: false });
  const colors = await scrub(page, zone, 8, () => page.locator(zone).evaluate((el) => getComputedStyle(el).backgroundColor));
  await release(page);
  expect(new Set(colors).size, colors.join()).toBeGreaterThan(2); // from, several in-between frames, to
  await expect(page.locator(zone)).toHaveAttribute("data-over");
  await expect.poll(() => page.locator(`${zone} .dropzone-icon`).evaluate((el) => getComputedStyle(el).translate)).toBe("0px -6px");
  await dropFiles(page, zone, ["여행.png", "일정.txt"]);
  await expect(page.locator(zone)).not.toHaveAttribute("data-over");
  await expect(rows(page)).toHaveText(["여행.png"]);
  await expect(photos(page).locator("[role=alert]").first()).toContainText("일정.txt");
});

test("progress eases forward, done turns green, a failure offers retry", async ({ page }) => {
  await page.getByTestId("photos").setInputFiles([png("바다.png"), png("실패-산.png")]);
  await stretch(page); // before the first 20% step (300ms in)
  // The bar is a Progress: its fill slides in by `translate` (-100% empty, 0 full).
  const first = '[aria-labelledby="album-h"] .upload-item:nth-child(1) .upload-progress > .progress-bar';
  // Each 20% jump is eased: some moments land between the steps. Several are read, since the 300ms ticks keep
  // starting new (unfrozen) jumps from wherever the fill is held.
  await expect.poll(() => seek(page, 0, first), { timeout: 5000 }).toBeGreaterThan(0);
  const fills = await scrub(page, first, 8, () => page.locator(first).evaluate((el) => {
    const track = el.parentElement!.getBoundingClientRect();
    return (el.getBoundingClientRect().right - track.left) / track.width;
  }));
  await release(page);
  expect(fills.some((f) => Math.abs(f * 5 - Math.round(f * 5)) > 0.1), fills.join()).toBe(true);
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

const album = '[aria-labelledby="album-h"]';
const item = (n: number) => `${album} .upload-item:nth-child(${n})`;
/** The top of each named row (and its height), the top of what follows the upload, and how many rows are leaving. */
type Frame = { rows: Record<string, [number, number]>; below: number; leaving: number };
const frame = (page: Page) =>
  page.evaluate((album): Frame => {
    const rows: Record<string, [number, number]> = {};
    for (const li of document.querySelectorAll<HTMLElement>(`${album} .upload-item`)) {
      const r = li.getBoundingClientRect();
      rows[li.querySelector(".upload-item-name")!.textContent!] = [r.top, r.height];
    }
    return {
      rows,
      below: document.querySelector('[data-testid="photos-count"]')!.getBoundingClientRect().top,
      leaving: document.querySelectorAll(`${album} .upload-item[data-leaving]`).length,
    };
  }, album);
/** Sets off from `from`, rises only, and no step (1/48 of the run) covers a sixth of the whole rise: a whole row jumping
    at once would. */
const glides = (ys: number[], from: number) => {
  expect(Math.abs(ys[0] - from), JSON.stringify(ys.map(Math.round))).toBeLessThan(1);
  for (let i = 1; i < ys.length; i++) {
    expect(ys[i]).toBeLessThanOrEqual(ys[i - 1] + 0.5);
    expect(ys[i - 1] - ys[i], JSON.stringify(ys.map(Math.round))).toBeLessThan((ys[0] - ys.at(-1)!) / 6);
  }
};
/** Lets the folded animations under `selector` end (all of them when omitted), waits for `left` rows to be leaving, and
    checks that the rows going from the DOM moved nothing: they had already given up all of their room. */
const leaveInPlace = async (page: Page, left: number, selector?: string) => {
  const was = await frame(page);
  if (selector) await page.locator(selector).evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
  else await release(page);
  await expect(page.locator(`${album} .upload-item[data-leaving]`)).toHaveCount(left);
  const now = await frame(page);
  expect(Math.abs(now.below - was.below)).toBeLessThan(1);
  for (const [name, [top]] of Object.entries(now.rows)) expect(Math.abs(top - was.rows[name][0]), name).toBeLessThan(1);
};
const uploaded = async (page: Page) => {
  await expect(page.locator(`${album} .upload-item:not([data-state=done])`)).toHaveCount(0, { timeout: 10_000 });
  await settled(page); // the rows' own entrance and the bars' last step
};

test("a removed row folds away while the rows below rise into its room, also for two removals in a row", async ({ page }) => {
  await page.getByTestId("photos").setInputFiles([png("a.png"), png("b.png"), png("c.png"), png("d.png")]);
  await expect(rows(page)).toHaveCount(4);
  await uploaded(page);
  const start = await page.locator(`${album} .upload-item`).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  const belowStart = await page.getByTestId("photos-count").evaluate((el) => el.getBoundingClientRect().top);
  await stretch(page);
  await page.getByRole("button", { name: "b.png 삭제" }).click();
  await expect(page.getByRole("button", { name: "c.png 삭제" })).toBeFocused(); // focus skips the folding row
  await page.keyboard.press("Enter"); // c goes too, while b is still folding
  await expect(page.getByRole("button", { name: "d.png 삭제" })).toBeFocused();
  const f = await scrub(page, `${album} .upload-list`, 48, () => frame(page));

  // The folding row shrinks through many in-between heights and fades; the rows below and the line under the upload rise
  // smoothly, with no step when a folded row finally leaves the DOM (b first, then c).
  const bHeights = f.map((x) => x.rows["b.png"][1]);
  expect(new Set(bHeights.filter((h) => h > 1 && h < bHeights[0] - 1).map(Math.round)).size).toBeGreaterThan(4);
  for (let i = 1; i < bHeights.length; i++) expect(bHeights[i]).toBeLessThanOrEqual(bHeights[i - 1] + 0.5);
  glides(f.map((x) => x.rows["d.png"][0]), start[3]);
  glides(f.map((x) => x.below), belowStart);
  expect(f.some((x) => x.leaving === 2)).toBe(true);
  await leaveInPlace(page, 1, item(2));
  await leaveInPlace(page, 0);
  await expect(rows(page)).toHaveText(["a.png", "d.png"]);
  // Where it all lands: d where b stood, the text below up by exactly two rows' room.
  const end = await page.locator(`${album} .upload-item`).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect(end[0]).toBeCloseTo(start[0], 0);
  expect(end[1]).toBeCloseTo(start[1], 0);
  const belowEnd = await page.getByTestId("photos-count").evaluate((el) => el.getBoundingClientRect().top);
  expect(belowEnd).toBeCloseTo(belowStart - (start[2] - start[0]), 0);
});

test("removing the first row and then the last leaves no step behind", async ({ page }) => {
  const below = () => page.getByTestId("photos-count").evaluate((el) => el.getBoundingClientRect().top);
  const empty = await below();
  await page.getByTestId("photos").setInputFiles([png("a.png"), png("b.png")]);
  await expect(rows(page)).toHaveCount(2);
  await uploaded(page);
  const full = await below();
  await stretch(page);
  await page.getByRole("button", { name: "a.png 삭제" }).click();
  await expect(page.getByRole("button", { name: "b.png 삭제" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("photos")).toBeFocused();
  const f = await scrub(page, `${album} .upload-list`, 48, () => frame(page));
  glides(f.map((x) => x.below), full);
  await leaveInPlace(page, 1, item(1));
  await leaveInPlace(page, 0);
  await expect(page.locator(`${album} .upload-list`)).toHaveCount(0);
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
  const receipt = page.getByTestId("receipt");
  const box = '[aria-labelledby="expense-h"] .dropzone';
  await stretch(page);
  await page.getByRole("button", { name: "청구하기" }).click();
  const shake = await scrub(page, box, 12, () => page.locator(box).evaluate((el) => getComputedStyle(el).transform));
  await release(page);
  expect(shake.some((t) => t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)"), shake.join()).toBe(true);
  await expect(page.locator('[aria-labelledby="expense-h"] .field-reveal[data-open] [role=alert]')).not.toBeEmpty();
  await expect(receipt).toBeFocused();
  await receipt.setInputFiles([{ name: "택시.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") }]);
  await receipt.setInputFiles([{ name: "식대.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") }]); // replaces
  await expect(page.locator('[aria-labelledby="expense-h"] .upload-item-name')).toHaveText(["식대.pdf"]);
  await page.getByRole("button", { name: "청구하기" }).click();
  await expect(page.getByTestId("sent")).toHaveText("보냄: 식대.pdf");
});

test("a dropped file clears the required error; a form reset empties the list and the input @cross", async ({ page }) => {
  const expense = '[aria-labelledby="expense-h"]';
  const error = page.locator(`${expense} .field-reveal[data-tone=danger][data-open]`);
  await page.getByRole("button", { name: "청구하기" }).click();
  await expect(error).toHaveCount(1);
  // A drop fires no native input event; FileUpload announces it, so the Field re-checks and the error goes.
  await dropFiles(page, `${expense} .dropzone`, ["택시.pdf"]);
  await expect(page.locator(`${expense} .upload-item-name`)).toHaveText(["택시.pdf"]);
  await expect(error).toHaveCount(0);
  await expect.poll(() => page.getByTestId("receipt").evaluate((el: HTMLInputElement) => el.files?.length)).toBe(1);
  // A reset empties the input; the list follows it, and the form is missing its file again.
  await page.locator(`${expense} form`).evaluate((f: HTMLFormElement) => f.reset());
  await expect(page.locator(`${expense} .upload-item`)).toHaveCount(0);
  expect(await page.getByTestId("receipt").evaluate((el: HTMLInputElement) => el.files?.length)).toBe(0);
  await page.getByRole("button", { name: "청구하기" }).click();
  await expect(error).toHaveCount(1);
  await expect(page.getByTestId("sent")).toHaveText("");
});

test("reduced motion: rows appear without travel and go at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page);
  await page.getByTestId("photos").setInputFiles([png("a.png"), png("b.png")]);
  await expect(rows(page)).toHaveCount(2);
  await seek(page, 0.5, `${album} .upload-list`); // mid-entrance, if anything runs
  const tr = await page.locator(`${album} .upload-item`).evaluateAll((els) => els.map((el) => getComputedStyle(el).translate));
  expect(tr.every((v) => v === "none" || v === "0px"), tr.join()).toBe(true);
  await release(page);
  await page.getByRole("button", { name: "a.png 삭제" }).click();
  expect((await frame(page)).leaving).toBe(0); // gone in the same commit, no folding row kept
  await expect(rows(page)).toHaveText(["b.png"]);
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
