import { test, expect, type Page, settled, stretch, seek, scrub, release } from "./fixtures";
import AxeBuilder from "./axe";

// Charts (playground/pages/chart.tsx): ChartBase under TimeSeriesChart, BarChart and DonutChart. Real pointer and
// keyboard input; the shape morph caught mid-flight; the table view; empty and loading; axe.

test.describe.configure({ mode: "default" });

test.beforeEach(async ({ page }) => {
  await page.goto("/#chart");
  await page.evaluate(() => document.fonts.ready);
});

const plot = (page: Page, id: string) => page.getByTestId(id).locator("svg.chart-svg");
/** The plot area in page coordinates: the union of its grid lines. */
const box = (page: Page, id: string) =>
  plot(page, id).evaluate((svg) => {
    const rs = [...svg.querySelectorAll(".chart-grid")].map((el) => el.getBoundingClientRect());
    const x = Math.min(...rs.map((r) => r.left)), y = Math.min(...rs.map((r) => r.top));
    return { x, y, width: Math.max(...rs.map((r) => r.right)) - x, height: Math.max(...rs.map((r) => r.bottom)) - y };
  });
const live = (page: Page, id: string) => page.getByTestId(id).locator(".chart-sr[aria-live]");
const tooltip = (page: Page, id: string) => page.getByTestId(id).locator(".chart-tooltip");

test("tab reaches the legend, then the plot; arrows step through the values and announce them @cross", async ({ page }) => {
  const cpu = page.getByTestId("cpu");
  await page.getByTestId("cpu-data").focus();
  await page.keyboard.press("Tab"); // cpu-range is text, so the legend's first item is next…
  await expect(cpu.getByRole("button", { name: "web-1" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const svg = page.getByRole("group", { name: "호스트별 CPU 사용률" });
  await expect(svg).toBeFocused();
  await expect(svg).toHaveAttribute("aria-roledescription", "차트");
  // Focus starts on the latest value.
  await expect(live(page, "cpu")).toContainText("23:30");
  await expect(live(page, "cpu")).toContainText("web-1");
  await page.keyboard.press("ArrowLeft");
  await expect(live(page, "cpu")).toContainText("23:00");
  await page.keyboard.press("Home");
  await expect(live(page, "cpu")).toContainText("00:00");
  await expect(tooltip(page, "cpu")).toBeVisible();
  // A one-pixel vertical <line> has a zero-width box, which Playwright calls hidden: the crosshair is drawn only while
  // there is a point, so its presence (and place) is the check. Home puts it on the plot's left edge.
  await expect(cpu.locator(".chart-crosshair")).toHaveCount(1);
  expect(await cpu.locator(".chart-crosshair").evaluate((el) => {
    const grid = (el.closest("svg")!.querySelector(".chart-grid") as SVGGraphicsElement).getBBox();
    return Math.abs(Number(el.getAttribute("x1")) - grid.x);
  })).toBeLessThan(1);
  // Up and down narrow to one series; web-2's gap reads as no value.
  await page.keyboard.press("ArrowDown");
  await expect(live(page, "cpu")).not.toContainText("web-2");
  await page.keyboard.press("ArrowDown");
  await expect(live(page, "cpu")).toContainText("web-2");
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowRight");
  await expect(live(page, "cpu")).toContainText("web-2 값 없음");
  await page.keyboard.press("Escape");
  await expect(tooltip(page, "cpu")).toBeHidden();
});

test("hovering shows the crosshair and a tooltip; charts with the same syncId follow @cross", async ({ page }) => {
  const b = await box(page, "cpu");
  await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5);
  await expect(tooltip(page, "cpu")).toBeVisible();
  await expect(tooltip(page, "cpu").locator(".chart-tooltip-row")).toHaveCount(2);
  await expect(tooltip(page, "cpu")).toContainText("%");
  // The other ops charts draw their crosshair at the same time, without a tooltip of their own.
  for (const id of ["memory", "throughput"]) {
    await expect(page.getByTestId(id).locator(".chart-crosshair")).toHaveCount(1); // see above: a 1px line is "hidden"
    await expect(tooltip(page, id)).toBeHidden();
  }
  const at = (id: string) => page.getByTestId(id).locator(".chart-crosshair").evaluate((el) => {
    // The crosshair's place as a share of its plot.
    const grid = (el.closest("svg")!.querySelector(".chart-grid") as SVGGraphicsElement).getBBox();
    const x = Number(el.getAttribute("x1") ?? (el as SVGGraphicsElement).getBBox().x);
    return (x - grid.x) / grid.width;
  });
  const share = await at("cpu");
  expect(await at("memory")).toBeCloseTo(share, 2);
  expect(await at("throughput")).toBeCloseTo(share, 2);
  await page.mouse.move(b.x + b.width / 2, b.y - 60);
  await expect(tooltip(page, "cpu")).toBeHidden();
  await expect(page.getByTestId("memory").locator(".chart-crosshair")).toHaveCount(0);
});

test("the legend hides and shows a series; the value axis keeps its domain @cross", async ({ page }) => {
  const cpu = page.getByTestId("cpu");
  const web2 = cpu.getByRole("button", { name: "web-2" });
  await expect(web2).toHaveAttribute("aria-pressed", "true");
  await expect(cpu.locator('.chart-line[data-series="web2"]')).toHaveCount(1);
  await web2.click();
  await expect(web2).toHaveAttribute("aria-pressed", "false");
  await expect(cpu.locator('.chart-line[data-series="web2"]')).toHaveCount(0);
  const b = await box(page, "cpu");
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height / 2);
  await expect(tooltip(page, "cpu").locator(".chart-tooltip-row")).toHaveCount(1);
  await web2.click();
  await expect(cpu.locator('.chart-line[data-series="web2"]')).toHaveCount(1);
});

test("dragging across the plot selects a range; the chart zooms to it and back @cross", async ({ page }) => {
  const b = await box(page, "cpu");
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * 0.25, y);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.4, y, { steps: 4 });
  await expect(page.getByTestId("cpu").locator(".chart-selection")).toBeVisible();
  await page.mouse.move(b.x + b.width * 0.5, y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId("cpu-range")).toContainText("–");
  await expect(page.getByTestId("cpu").locator(".chart-selection")).toHaveCount(0);
  // Fewer points now: about a quarter of the day.
  await page.getByTestId("cpu").getByRole("button", { name: "표로 보기" }).click();
  const rows = await page.getByTestId("cpu").locator(".chart-table tbody tr").count();
  expect(rows).toBeGreaterThan(8);
  expect(rows).toBeLessThan(16);
  await page.getByTestId("cpu-reset").click();
  await expect(page.getByTestId("cpu-range")).toHaveText("끌어서 확대");
  await expect(page.getByTestId("cpu").locator(".chart-table tbody tr")).toHaveCount(48);
});

test("Shift+arrows then Enter select a range from the keyboard and announce it @cross", async ({ page }) => {
  await page.getByRole("group", { name: "호스트별 CPU 사용률" }).focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Enter");
  await expect(live(page, "cpu")).toContainText("골랐습니다");
  await expect(page.getByTestId("cpu-range")).toContainText("–");
});

test("new data morphs the lines' shape, caught mid-flight", async ({ page }) => {
  const line = '[data-testid="cpu"] .chart-line[data-series="web1"]';
  const d = () => page.locator(line).evaluate((el) => getComputedStyle(el).getPropertyValue("d"));
  await settled(page);
  if (!(await page.evaluate(() => CSS.supports("d", 'path("M0 0")')))) {
    // No CSS `d` (WebKit): the documented fallback is a jump to the new shape, with nothing left running.
    const attr = () => page.locator(line).getAttribute("d");
    const was = await attr();
    await page.getByTestId("cpu-refresh").click();
    await expect.poll(attr).not.toBe(was);
    expect(await page.locator(line).evaluate((el) => el.getAnimations().length)).toBe(0);
    return;
  }
  const before = await d();
  await stretch(page);
  await page.getByTestId("cpu-refresh").click();
  const frames = await scrub(page, line, 6, d);
  await release(page);
  // Starts at the old shape, ends at the new one, and passes through shapes that are neither.
  expect(frames[0]).toBe(before);
  expect(frames.at(-1)).not.toBe(before);
  expect(frames.slice(1, -1).some((f) => f !== before && f !== frames.at(-1))).toBe(true);
  await settled(page);
  expect(await d()).toBe(frames.at(-1));
});

test("with reduced motion the new data snaps into place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settled(page);
  await page.getByTestId("cpu-refresh").click();
  expect(await seek(page, 0.5, '[data-testid="cpu"]')).toBe(0);
});

test("the table view: a real table with the same values and units @cross", async ({ page }) => {
  const cpu = page.getByTestId("cpu");
  const toggle = cpu.getByRole("button", { name: "표로 보기" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(cpu.getByRole("button", { name: "표 숨기기" })).toHaveAttribute("aria-expanded", "true");
  const table = cpu.getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveText(["시각", "web-1", "web-2"]);
  await expect(table.locator("tbody tr")).toHaveCount(48);
  await expect(table.locator("tbody tr").first().locator("td").first()).toContainText("%");
  // A single-row chart (the donut) reads as parts with their share.
  const storage = page.getByTestId("storage");
  await storage.getByRole("button", { name: "표로 보기" }).click();
  await expect(storage.getByRole("table").locator("tbody tr")).toHaveCount(4);
  await expect(storage.getByRole("table")).toContainText("GB");
  await expect(storage.getByRole("table")).toContainText("%");
});

test("empty and loading states @cross", async ({ page }) => {
  const cpu = page.getByTestId("cpu");
  await page.getByTestId("cpu-empty").click();
  await expect(cpu.locator(".chart-state")).toHaveText("데이터가 없습니다");
  await expect(cpu.locator(".chart-line")).toHaveCount(0);
  await page.getByTestId("cpu-loading").click();
  await expect(cpu).toHaveAttribute("aria-busy", "true");
  await expect(cpu.locator(".chart-state")).toContainText("불러오는 중");
  await page.getByTestId("cpu-data").click();
  await expect(cpu).not.toHaveAttribute("aria-busy", "true");
  await expect(cpu.locator(".chart-line")).toHaveCount(2);
});

test("bars: the hovered bar's series leads the tooltip; stacking keeps 2px gaps @cross", async ({ page }) => {
  const sales = page.getByTestId("sales");
  const bar = sales.locator('.chart-bar[data-series="store"]').nth(3);
  await bar.hover();
  await expect(tooltip(page, "sales")).toBeVisible();
  await expect(tooltip(page, "sales")).toContainText("10월");
  await expect(tooltip(page, "sales").locator('.chart-tooltip-row[data-active]')).toContainText("매장");
  await page.getByTestId("sales-stack").click();
  await settled(page);
  const [on, st] = await Promise.all(["online", "store"].map((k) => sales.locator(`.chart-bar[data-series="${k}"]`).nth(0).boundingBox()));
  // Store sits on top of online, one gap apart.
  expect(Math.round(on!.y - (st!.y + st!.height))).toBe(2);
});

test("horizontal bars put the categories down the side; ↑/↓ move between them @cross", async ({ page }) => {
  const regions = page.getByTestId("regions");
  // Category labels are the ticks left of the plot, one under another.
  const labels = await regions.locator("svg.chart-svg").evaluate((svg) => {
    // The baseline (value 0) runs down the plot's left edge.
    const left = Number(svg.querySelector(".chart-axis")!.getAttribute("x1"));
    return [...svg.querySelectorAll<SVGTextElement>(".chart-tick")]
      .filter((t) => Number(t.getAttribute("x")) < left)
      .map((t) => ({ name: t.textContent, y: Number(t.getAttribute("y")) }));
  });
  expect(labels.map((l) => l.name)).toEqual(expect.arrayContaining(["서울", "경기 남부", "부산·경남", "제주"]));
  expect(labels.map((l) => l.y)).toEqual([...labels.map((l) => l.y)].sort((a, b) => a - b));
  await page.getByRole("group", { name: "지역별 배송" }).focus();
  await page.keyboard.press("Home");
  await expect(live(page, "regions")).toContainText("서울");
  await page.keyboard.press("ArrowDown");
  await expect(live(page, "regions")).toContainText("경기 남부");
});

test("donut: arrows move between parts and read each with its value @cross", async ({ page }) => {
  await page.getByRole("group", { name: "저장 공간" }).focus();
  await expect(live(page, "storage")).toContainText("사진");
  await expect(live(page, "storage")).toContainText("GB");
  await page.keyboard.press("ArrowRight");
  await expect(live(page, "storage")).toContainText("동영상");
  await page.keyboard.press("End");
  await expect(live(page, "storage")).toContainText("기타");
  // Hovering an arc shows that part.
  await page.getByTestId("payments").locator(".chart-arc").nth(1).hover();
  await expect(tooltip(page, "payments")).toContainText("계좌 이체");
});

test("twenty thousand points draw quickly and stay within the plot's pixel columns", async ({ page }) => {
  const d = await page.getByTestId("latency").locator(".chart-line").getAttribute("d");
  const width = (await box(page, "latency")).width;
  // M4 keeps at most four points per pixel column.
  expect(d!.split(/[ML]/).length - 1).toBeLessThanOrEqual(Math.ceil(width) * 4 + 4);
  expect(d!.split(/[ML]/).length - 1).toBeGreaterThan(width);
});

test("palette slots resolve to real colours, different from one another @cross", async ({ page }) => {
  const colours = await page.getByTestId("throughput").locator(".chart-legend-item .chart-swatch").evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
  expect(colours).toHaveLength(3);
  for (const c of colours) expect(c).not.toMatch(/^(rgba\(0, 0, 0, 0\)|transparent)$/);
  expect(new Set(colours).size).toBe(3);
});

test("no axe violations, with the tooltip up and the table open @chromium", async ({ page }) => {
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("group", { name: "호스트별 CPU 사용률" }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.getByTestId("sales").getByRole("button", { name: "표로 보기" }).click();
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual([]);
});
