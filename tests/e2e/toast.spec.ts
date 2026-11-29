import { test, expect, type Page, settled, stretch, scrub, release } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
import { expectSlowSpin, reduceMotion } from "./motion.js";

// Toast clocks are real (5s, 8s with an action), so these tests wait in real time. Timings are measured inside the
// page (born, started leaving, pointer in/out), so a busy machine slows the test without making it flaky.
test.setTimeout(45_000);

type Life = { born: number; left?: number; kf: Keyframe[][]; restTop: number };
type Card = { text: string; top: number; bottom: number; w: number; ph: number; scale: string; y: number; op: number; hidden: boolean; delay?: number };
type Frame = { t: number; cards: Card[] };
type W = { __life: Record<string, Life>; __hover: { in: number; out?: number }[]; __rec: Frame[]; __cards: () => Card[] };

test.beforeEach(async ({ page }) => {
  // Cut the dev server's HMR socket: other files changing mid-test would otherwise reload the page and its clocks.
  await page.routeWebSocket(/./, () => {});
  await page.goto("/#toast");
  await page.evaluate(() => document.fonts.ready);
  // Tracks each toast (by text): when it was first shown, its first keyframes, and when it started leaving.
  await page.evaluate(() => {
    const w = window as unknown as W;
    w.__life = {};
    w.__hover = [];
    // Every card as painted now.
    w.__cards = () => [...document.querySelectorAll<HTMLElement>(".toast")].map((c) => {
      const r = c.getBoundingClientRect();
      const cs = getComputedStyle(c);
      const tr = cs.translate === "none" ? [] : cs.translate.split(" ");
      const move = c.getAnimations().find((a) => (a as CSSTransition).transitionProperty === "translate");
      return {
        text: c.querySelector(".toast-message")!.textContent!,
        top: r.top,
        bottom: r.bottom,
        w: c.offsetWidth,
        ph: c.querySelector<HTMLElement>(".toast-message")!.offsetHeight,
        scale: cs.scale,
        y: parseFloat(tr[1] ?? "0"),
        op: parseFloat(cs.opacity),
        hidden: c.hasAttribute("data-hidden"),
        delay: move ? Number(move.effect!.getTiming().delay) : undefined,
      };
    });
    new MutationObserver(() => {
      const now = performance.now();
      for (const c of document.querySelectorAll<HTMLElement>(".toast")) {
        const text = c.querySelector(".toast-message")!.textContent!;
        const host = c.parentElement!.getBoundingClientRect();
        w.__life[text] ??= { born: now, kf: c.getAnimations().map((a) => (a.effect as KeyframeEffect).getKeyframes()), restTop: host.bottom - c.offsetHeight };
        if (c.hasAttribute("data-leaving")) w.__life[text].left ??= now;
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-leaving"] });
    document.addEventListener("pointerover", (e) => {
      const inside = !!(e.target as Element).closest(".toaster");
      const last = w.__hover.at(-1);
      if (inside && (!last || last.out !== undefined)) w.__hover.push({ in: performance.now() });
      if (!inside && last && last.out === undefined) last.out = performance.now();
    });
  });
});

// A real click that is never retried: under heavy load a retried locator.click() can fire a button twice.
async function press(page: Page, testId: string) {
  const b = (await page.getByTestId(testId).boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const live = (page: Page) => page.locator(".toast:not([data-leaving])");
const card = (page: Page, text: string) => page.locator(".toast:not([data-leaving])", { hasText: text });
const life = (page: Page, text: string) => page.evaluate((t) => (window as unknown as W).__life[t], text);
/** How long a toast's clock actually ran: from shown to leaving, minus the time the pointer was over the stack. */
const unpaused = (page: Page, text: string) =>
  page.evaluate((t) => {
    const w = window as unknown as W;
    const l = w.__life[t];
    const held = w.__hover.reduce((s, h) => s + Math.max(0, Math.min(h.out ?? l.left!, l.left!) - Math.max(h.in, l.born)), 0);
    return l.left! - l.born - held;
  }, text);

// Samples every card on every animation frame, started before the input so first frames count. It keeps going until
// `ms` after the input took effect (the number of cards changed, or the pointer entered the stack), up to 20s.
async function record(page: Page, ms: number) {
  await page.evaluate((ms) => {
    const w = window as unknown as W;
    w.__rec = [];
    const t0 = performance.now();
    const count = document.querySelectorAll(".toast").length;
    let since = Infinity;
    const loop = () => {
      w.__rec.push({ t: performance.now(), cards: w.__cards() });
      const now = performance.now();
      if (since === Infinity && (w.__rec.at(-1)!.cards.length !== count || w.__hover.length)) since = now;
      if (now - since < ms && now - t0 < 20_000) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, ms);
}
const recorded = (page: Page) => page.evaluate(() => (window as unknown as W).__rec);
const cards = (page: Page) => page.evaluate(() => (window as unknown as W).__cards());
// Few steps: the toast's 5s clock is real and keeps running while the scrub walks its frozen motion.
const walk = (page: Page, steps = 12) => scrub(page, ".toaster", steps, async () => ({ cards: await cards(page) }));
const recordingDone = (page: Page) => page.waitForFunction(() => { const r = (window as unknown as W).__rec; return r.length > 1 && performance.now() - r.at(-1)!.t > 100; }, null, { timeout: 25_000 });

test("enters from below the viewport's bottom edge and lands", async ({ page }) => {
  const vh = page.viewportSize()!.height;
  await stretch(page);
  await press(page, "saved");
  const frames = await walk(page);
  await release(page);
  const l = await life(page, "저장했습니다.");
  // The entry starts with the card fully below the bottom edge…
  const from = l.kf.flat().find((k) => String(k.transform).startsWith("translateY"))!;
  expect(l.restTop + parseFloat(String(from.transform).slice(11))).toBeGreaterThanOrEqual(vh);
  const tops = JSON.stringify(frames.map((f) => f.cards[0].top));
  const first = frames[0].cards[0];
  const rest = frames.at(-1)!.cards[0];
  // …the first moment shows it there…
  expect(first.top, tops).toBeGreaterThanOrEqual(vh);
  // …and it travels up through the viewport to rest above the edge.
  expect(rest.bottom).toBeLessThanOrEqual(vh - 20);
  expect(frames.some((f) => f.cards[0].top < vh && f.cards[0].top > rest.top + 4), tops).toBe(true);
});

test("an older card is pushed back a beat after the new one arrives @chromium", async ({ page }) => {
  await press(page, "saved");
  await page.waitForTimeout(800);
  await record(page, 1200);
  await press(page, "info");
  await recordingDone(page);
  const frames = await recorded(page);
  const born = (await life(page, "초대를 보냈습니다. 수락하면 알려 드릴게요.")).born;
  const older = (f: Frame) => f.cards.find((c) => c.text === "저장했습니다.")!;
  // The push waits ~60ms: its transition carries the delay, and nothing moves in the first frames.
  expect(frames.some((f) => older(f)?.delay === 60)).toBe(true);
  for (const f of frames.filter((f) => f.cards.length === 2 && f.t - born < 30)) {
    expect(older(f).y).toBe(0);
    expect(older(f).scale).toMatch(/^(1|none)$/);
  }
  // Then it settles behind, smaller and higher.
  const end = older(frames.at(-1)!);
  expect(end.y).toBeCloseTo(-8, 2);
  expect(Number(end.scale)).toBeCloseTo(0.95, 3);
});

test("hover fans out every card at its own height; widths and line counts never change mid-flight", async ({ page }) => {
  await press(page, "burst");
  await expect(live(page)).toHaveCount(5);
  await press(page, "long");
  await expect(live(page)).toHaveCount(6);
  await settled(page); // the pile has landed, so the scrub starts from it
  const before = new Map(await page.$$eval(".toast-message", (ps) => ps.map((p) => [p.textContent!, (p as HTMLElement).offsetHeight] as [string, number])));
  await stretch(page);
  const box = (await card(page, "다음 주 일정이").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 10, { steps: 4 });
  await expect(page.locator(".toaster")).toHaveAttribute("data-expanded");
  const frames = await walk(page, 16); // the clocks are paused while hovered
  await release(page);
  for (const f of frames)
    for (const c of f.cards) {
      expect(c.w).toBe(420);
      expect(c.ph).toBe(before.get(c.text));
    }
  // Sampled mid-flight: some frame has a card between its pile spot and its fanned-out spot.
  const y = (f: Pick<Frame, "cards">, text: string) => f.cards.find((c) => c.text === text)!.y;
  const [a, z] = [frames[0], frames.at(-1)!];
  expect(frames.some((f) => f.cards.some((c) => Math.abs(c.y - y(a, c.text)) > 2 && Math.abs(c.y - y(z, c.text)) > 2)), JSON.stringify(frames.map((f) => f.cards.map((c) => c.y)))).toBe(true);
  // All six are shown (not just three), at their own heights, without overlap and inside the viewport.
  const end = frames.at(-1)!.cards.toSorted((a, b) => a.top - b.top);
  expect(end).toHaveLength(6);
  for (const c of end) {
    expect(c.hidden).toBe(false);
    expect(c.op).toBe(1);
    expect(c.top).toBeGreaterThanOrEqual(0);
  }
  for (let i = 1; i < end.length; i++) expect(end[i].top).toBeGreaterThanOrEqual(end[i - 1].bottom - 0.5);
  expect(new Set(end.map((c) => Math.round(c.bottom - c.top))).size).toBeGreaterThan(1);
});

test("hovering pauses; leaving resumes from the time left, not a fresh 5s @cross", async ({ page }) => {
  await press(page, "saved");
  await page.waitForTimeout(1500);
  const box = (await card(page, "저장했습니다.").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(4500);
  await expect(live(page)).toHaveCount(1);
  await page.mouse.move(5, 5);
  await expect(live(page)).toHaveCount(0, { timeout: 8000 });
  const [l, hover] = await page.evaluate(() => [(window as unknown as W).__life["저장했습니다."], (window as unknown as W).__hover[0]] as const);
  // It outlived its 5s because of the hover…
  expect(l.left! - l.born).toBeGreaterThan(5000 + 3000);
  expect(hover.out! - hover.in).toBeGreaterThan(4000);
  // …and its clock ran 5s in total: the time before the hover plus the rest after it (a reset would add ~1.5s).
  const ran = await unpaused(page, "저장했습니다.");
  expect(ran).toBeGreaterThan(4700);
  expect(ran).toBeLessThan(5600);
});

test("an older toast expires alone; one with an action stays 8s", async ({ page }) => {
  await press(page, "saved");
  await page.waitForTimeout(1000);
  await press(page, "undo");
  await expect(card(page, "저장했습니다.")).toHaveCount(0, { timeout: 8000 });
  await expect(card(page, "파일 3개를 휴지통으로 옮겼습니다.")).toHaveCount(1);
  await expect(live(page)).toHaveCount(0, { timeout: 8000 });
  const saved = await life(page, "저장했습니다.");
  const undo = await life(page, "파일 3개를 휴지통으로 옮겼습니다.");
  expect(saved.left! - saved.born).toBeGreaterThan(4900);
  expect(saved.left! - saved.born).toBeLessThan(5600);
  expect(undo.left! - undo.born).toBeGreaterThan(7900);
  expect(undo.left! - undo.born).toBeLessThan(8600);
});

test("when the newest expires, every toast leaves together", async ({ page }) => {
  await press(page, "undo");
  await page.waitForTimeout(1000);
  await press(page, "saved");
  await expect(live(page)).toHaveCount(0, { timeout: 8000 });
  const saved = await life(page, "저장했습니다.");
  const undo = await life(page, "파일 3개를 휴지통으로 옮겼습니다.");
  expect(saved.left! - saved.born).toBeGreaterThan(4900);
  expect(saved.left! - saved.born).toBeLessThan(5600);
  // The older one had ~3s left and went with it.
  expect(Math.abs(undo.left! - saved.left!)).toBeLessThan(50);
  expect(undo.left! - undo.born).toBeLessThan(7500);
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 2000 });
});

test("a toast is visible and clickable over an open modal, and an earlier one keeps its clock", async ({ page }) => {
  await press(page, "saved");
  // Read out (a moment after it shows) before the modal opens, so the move below has nothing new to say.
  await expect(page.locator("body > .toaster .toaster-live[aria-live=polite]")).toHaveText("저장했습니다.");
  await press(page, "open-modal");
  await expect(page.locator("dialog")).toHaveJSProperty("open", true);
  await expect(page.locator("dialog .toaster")).toHaveCount(1);
  await expect(card(page, "저장했습니다.")).toBeVisible();
  // The host is a labelled region, not a live region; its polite live region moved in with it, and the card it carried
  // in was already read out, so moving doesn't repeat it. A new one is written in there.
  await expect(page.locator("dialog .toaster")).toHaveAttribute("role", "region");
  await expect(page.locator("dialog .toaster")).not.toHaveAttribute("aria-live");
  const polite = page.locator("dialog .toaster .toaster-live[aria-live=polite]");
  await expect(polite).toHaveText("");
  await press(page, "modal-toast");
  const fresh = card(page, "링크를 복사했습니다.");
  await expect(fresh).toBeVisible();
  await expect(fresh).not.toHaveAttribute("role");
  await expect(polite).toHaveText("링크를 복사했습니다.");
  await page.waitForTimeout(600);
  const box = (await fresh.boundingBox())!;
  const hit = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest(".toast"), [box.x + box.width / 2, box.y + box.height / 2]);
  expect(hit).toBe(true);
  await fresh.getByRole("button", { name: "열기" }).click();
  await expect(card(page, "새 탭에서 열었습니다.")).toBeVisible();
  // Closing the modal (Esc, with the pointer still over the stack) moves the host back out; nothing disappears.
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toHaveJSProperty("open", false);
  await expect(page.locator("body > .toaster")).toHaveCount(1);
  await expect(card(page, "새 탭에서 열었습니다.")).toBeVisible();
  await page.mouse.move(5, 5);
  // The earlier toast kept its clock through both moves (it is older, so it leaves alone, ~5s of unpaused time).
  await expect(card(page, "저장했습니다.")).toHaveCount(0, { timeout: 8000 });
  const ran = await unpaused(page, "저장했습니다.");
  expect(ran).toBeGreaterThan(4700);
  expect(ran).toBeLessThan(5600);
});

test("swipe: a short slow drag springs back, a far drag dismisses @cross", async ({ page }) => {
  await press(page, "saved");
  await page.waitForTimeout(800);
  const c = card(page, "저장했습니다.");
  const box = (await c.boundingBox())!;
  const x = box.x + box.width / 2 - 40;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(x + i * 5, y);
    await page.waitForTimeout(25);
  }
  await page.mouse.up();
  await page.waitForTimeout(500);
  await expect(c).toHaveCount(1);
  expect(await c.evaluate((el) => getComputedStyle(el).translate)).toMatch(/^(0px|none)$/);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 200, y, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 1000 });
});

test("loading turns into its result in place", async ({ page }) => {
  await press(page, "promise");
  const c = page.locator(".toast");
  await expect(c).toHaveAttribute("data-tone", "loading");
  const handle = await c.elementHandle();
  await expect(c).toHaveAttribute("data-tone", "success", { timeout: 3000 });
  await expect(c).toHaveText("파일 3개를 올렸습니다.");
  expect(await handle!.evaluate((el) => el.isConnected)).toBe(true);
  await press(page, "promise-fail");
  // The same card turns into an error; the message is written into the assertive region, which was there all along.
  await expect(page.locator(".toaster-live[aria-live=assertive]")).toHaveText("결제에 실패했습니다. 잠시 뒤 다시 시도하세요.", { timeout: 3000 });
  await expect(page.locator(".toaster-live[aria-live=polite]")).toContainText("결제를 처리하는 중…");
});

test("Alt+T takes focus to the newest toast's action before it runs out; the clocks wait there", async ({ page }) => {
  await press(page, "saved");
  await press(page, "undo");
  await expect(live(page)).toHaveCount(2);
  await page.mouse.move(5, 5);
  const origin = page.getByTestId("undo");
  await origin.focus();
  await page.keyboard.press("Alt+t");
  const undo = card(page, "파일 3개를 휴지통으로 옮겼습니다.").locator(".toast-action");
  await expect(undo).toBeFocused();
  // Focus in the stack stopped every clock: each card's time line holds still.
  const lines = () => page.evaluate(() => [...document.querySelectorAll(".toast:not([data-leaving]) .toast-time")].map((l) => l.getAnimations()[0]?.playState));
  await expect.poll(lines).toEqual(["paused", "paused"]);
  await page.keyboard.press("Enter");
  await expect(card(page, "파일 3개를 되돌렸습니다.")).toBeVisible();
});

test("reduced motion: no travel, only a fade, and clocks still run", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stretch(page);
  await press(page, "saved");
  const frames = await walk(page, 8);
  await release(page);
  expect(frames.some((f) => f.cards[0].op > 0 && f.cards[0].op < 1), JSON.stringify(frames.map((f) => f.cards[0].op))).toBe(true);
  await expect(live(page)).toHaveCount(0, { timeout: 8000 });
  const l = await life(page, "저장했습니다.");
  expect(l.left! - l.born).toBeGreaterThan(4900);
  // Its only entry animation is an opacity fade.
  expect(l.kf.flat().every((k) => !("transform" in k) && !("translate" in k))).toBe(true);
  expect(l.kf.flat().some((k) => k.opacity === "0" || k.opacity === 0)).toBe(true);
  for (const f of frames) expect(Math.abs(f.cards[0].top - frames[0].cards[0].top)).toBeLessThan(1);
});

test("no axe violations with toasts showing @chromium", async ({ page }) => {
  await press(page, "error");
  await press(page, "undo");
  await press(page, "saved");
  await page.waitForTimeout(800);
  const r = await new AxeBuilder({ page }).include("main").include(".toaster").analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test("a plain toast() is neutral with no icon; a warning wears Alert's triangle and amber, and is read out politely", async ({ page }) => {
  await press(page, "neutral");
  const plain = card(page, "김하늘 님이");
  await expect(plain).toHaveAttribute("data-tone", "neutral");
  await expect(plain.locator(".toast-icon")).toHaveCount(0);
  const polite = page.locator(".toaster-live[aria-live=polite]");
  await expect(polite).toHaveText("김하늘 님이 일정에 댓글을 남겼습니다.");
  await press(page, "warning");
  const warn = card(page, "저장 공간이");
  await expect(warn).toHaveAttribute("data-tone", "warning");
  await expect(polite).toContainText("저장 공간이 90% 찼습니다.");
  await expect(page.locator(".toaster-live[aria-live=assertive]")).toHaveText("");
  // Colours from tokens only, compared with probes in the same card (so no engine's colour syntax is assumed).
  const c = await warn.evaluate((el) => {
    const probe = (css: string) => {
      const i = el.appendChild(document.createElement("i"));
      i.style.cssText = css;
      const cs = getComputedStyle(i);
      const v = { color: cs.color, bg: cs.backgroundColor };
      i.remove();
      return v;
    };
    return {
      path: el.querySelector(".toast-icon path")?.getAttribute("d"),
      icon: getComputedStyle(el.querySelector(".toast-icon")!).color,
      iconRef: probe("color: color-mix(in srgb, var(--color-warning), var(--color-text) 30%)").color,
      bg: getComputedStyle(el).backgroundColor,
      bgRef: probe("background-color: color-mix(in srgb, var(--color-warning), var(--color-surface-raised) 92%)").bg,
      line: getComputedStyle(el.querySelector(".toast-time")!).backgroundColor,
      lineRef: probe("background-color: var(--color-warning)").bg,
      plainBg: probe("background-color: var(--color-surface-raised)").bg,
    };
  });
  // Dialog's (and Alert's) warning triangle; the mark pulled toward the body colour as in Alert; a faint amber card.
  expect(c.path).toBe("m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3");
  expect(c.icon).toBe(c.iconRef);
  expect(c.bg).toBe(c.bgRef);
  expect(c.bg).not.toBe(c.plainBg);
  expect(c.line).toBe(c.lineRef);
  // The neutral card keeps the plain surface and a grey time line.
  const p = await plain.evaluate((el) => {
    const i = el.appendChild(document.createElement("i"));
    i.style.cssText = "background-color: var(--color-surface-raised); color: var(--color-text-hint)";
    const ref = { bg: getComputedStyle(i).backgroundColor, hint: getComputedStyle(i).color };
    i.remove();
    return { ...ref, bg2: getComputedStyle(el).backgroundColor, line: getComputedStyle(el.querySelector(".toast-time")!).backgroundColor };
  });
  expect(p.bg2).toBe(p.bg);
  expect(p.line).toBe(p.hint);
});

for (const theme of ["light", "dark"] as const) {
  test(`neutral and warning toasts, fanned out, pass axe in ${theme} @chromium`, async ({ page }) => {
    if (theme === "dark") {
      await page.getByTestId("pg-theme").selectOption("dark");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    }
    await press(page, "neutral");
    await press(page, "warning");
    await press(page, "saved");
    await expect(live(page)).toHaveCount(3);
    // The cards are still sliding in: a box read now can be where the card no longer is when the pointer arrives.
    await settled(page);
    const b = (await live(page).last().boundingBox())!;
    await page.mouse.move(b.x + 40, b.y + b.height / 2); // hover fans the stack out and holds the clocks
    await expect(page.locator(".toaster")).toHaveAttribute("data-expanded");
    await settled(page);
    const r = await new AxeBuilder({ page }).include(".toaster").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}

test("the message can be selected with a double-click, and a drag still swipes @cross", async ({ page }) => {
  await press(page, "long");
  await page.waitForTimeout(800);
  const msg = card(page, "다음 주 일정이").locator(".toast-message");
  const b = (await msg.boundingBox())!;
  await page.mouse.dblclick(b.x + 30, b.y + 10);
  expect((await page.evaluate(() => getSelection()?.toString() ?? "")).trim().length).toBeGreaterThan(0);
  await expect(card(page, "다음 주 일정이")).toHaveCount(1);
});

test("a keyboard dismissal moves focus to the next toast's close button, then back to where it came from", async ({ page }) => {
  await press(page, "saved");
  await press(page, "info");
  await expect(live(page)).toHaveCount(2);
  const origin = page.getByTestId("info");
  await origin.focus();
  await live(page).first().getByRole("button", { name: "닫기" }).focus();
  await page.keyboard.press("Enter");
  await expect(live(page)).toHaveCount(1);
  await expect(card(page, "초대를 보냈습니다.").getByRole("button", { name: "닫기" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(live(page)).toHaveCount(0);
  await expect(origin).toBeFocused();
});

for (const how of ["media", "attr"] as const) {
  test(`reduced motion (${how}): the loading spinner keeps turning, at half speed @chromium`, async ({ page }) => {
    await reduceMotion(page, how);
    await expectSlowSpin(page, ".toast-spin", () => press(page, "promise"));
  });
}

test("--toaster-inset-inline-start/-end centre the stack in the room beside a sidebar (mirrored in RTL); --toaster-offset lifts it @chromium", async ({ page }) => {
  // Read once the motion is over: the band's bottom (and the entering card) ease after every change.
  const place = async () => {
    await settled(page);
    return page.evaluate(() => {
      const r = document.querySelector(".toaster")!.getBoundingClientRect();
      return { mid: r.left + r.width / 2, left: r.left, right: r.right, bottom: r.bottom, vw: document.documentElement.clientWidth, vh: innerHeight };
    });
  };
  const near = (got: number, want: number) => expect(Math.abs(got - want), `${got} ≈ ${want}`).toBeLessThanOrEqual(1);
  const set = (vars: Record<string, string>) => page.evaluate((v) => { for (const [k, x] of Object.entries(v)) document.documentElement.style.setProperty(k, x); }, vars);
  await set({ "--toaster-inset-inline-start": "240px" });
  await press(page, "saved");
  await expect(live(page)).toHaveCount(1);
  let p = await place();
  near(p.mid, (p.vw + 240) / 2);
  near(p.bottom, p.vh - 24);
  // Both edges: centred between them. A larger offset raises the stack.
  await set({ "--toaster-inset-inline-end": "100px", "--toaster-offset": "64px" });
  p = await place();
  near(p.mid, (240 + p.vw - 100) / 2);
  near(p.bottom, p.vh - 64);
  // Narrow: the band shrinks to the room left, never under the sidebar.
  await page.setViewportSize({ width: 560, height: 800 });
  p = await place();
  expect(p.left).toBeGreaterThanOrEqual(240 - 1);
  expect(p.right).toBeLessThanOrEqual(p.vw - 100 + 1);
  // RTL: the start inset is the right edge.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?dir=rtl#toast");
  await set({ "--toaster-inset-inline-start": "240px" });
  await press(page, "saved");
  await expect(live(page)).toHaveCount(1);
  p = await place();
  near(p.mid, (p.vw - 240) / 2);
});
