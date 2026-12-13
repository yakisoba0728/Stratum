import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { ChartBase, useChart } from "./ChartBase.js";
import { TimeSeriesChart } from "./TimeSeriesChart.js";
import { BarChart } from "./BarChart.js";
import { DonutChart } from "./DonutChart.js";
import { Sparkline } from "./Sparkline.js";
import { Heatmap } from "./Heatmap.js";
import { arcPath, barPath, linePath } from "./paths.js";

const t0 = Date.UTC(2026, 11, 14, 0, 0);
const hours = (n: number, f: (i: number) => Record<string, number | null>) => Array.from({ length: n }, (_, i) => ({ time: t0 + i * 36e5, ...f(i) }));
const cpu = hours(6, (i) => ({ web: 10 * (i + 1), api: i === 3 ? null : 5 * (i + 1) }));
const series = [{ key: "web", label: "웹" }, { key: "api", label: "API" }];
const chart = () => screen.getByRole("group", { name: "CPU" });
/** Focus a chart's plot as Tab would (the legend comes first in tab order). */
const focus = (name = "CPU") => act(() => screen.getByRole("group", { name }).focus());

describe("ChartBase", () => {
  it("one tab stop named by its label, a summary, a hint and the role description", () => {
    render(<TimeSeriesChart label="CPU" data={cpu} series={series} unit="percent" x={{ key: "time", utc: true }} thresholds={[{ value: 80, label: "경고", tone: "warning" }]} />);
    const g = chart();
    expect(g.tagName.toLowerCase()).toBe("svg");
    expect(g).toHaveAttribute("tabindex", "0");
    expect(g).toHaveAttribute("aria-roledescription", "차트");
    expect(g).toHaveAccessibleDescription(/웹, API\. 12월 14일 00:00부터 12월 14일 05:00까지 값 6개\. 기준선: 경고 80%\. 화살표 키로 값을 하나씩 들어 봅니다\./);
    // Value ticks in the unit, the threshold's label at its line.
    expect([...g.querySelectorAll(".chart-tick")].map((t) => t.textContent)).toEqual(expect.arrayContaining(["0%", "40%", "80%"]));
    expect(g.querySelector(".chart-threshold text")).toHaveTextContent("경고 80%");
  });

  it("keyboard: focus starts at the latest value; arrows move and announce; ↑/↓ pick a series; Esc clears", async () => {
    const user = userEvent.setup();
    const onActiveChange = vi.fn();
    const { container } = render(<TimeSeriesChart label="CPU" data={cpu} series={series} unit="percent" x={{ key: "time", utc: true }} onActiveChange={onActiveChange} />);
    const live = container.querySelector("[aria-live]")!;
    // Tab order: the legend's buttons, then the plot.
    await user.tab();
    expect(screen.getByRole("button", { name: "웹" })).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(chart()).toHaveFocus();
    expect(live).toHaveTextContent("12월 14일 05:00: 웹 60%, API 30%");
    expect(container.querySelector(".chart-tooltip")).toHaveTextContent("12월 14일 05:00");
    expect(container.querySelector(".chart-crosshair")).not.toBeNull();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(live).toHaveTextContent("12월 14일 03:00: 웹 40%, API 값 없음");
    await user.keyboard("{ArrowDown}");
    expect(live).toHaveTextContent("12월 14일 03:00: 웹 40%");
    expect(live).not.toHaveTextContent("API");
    expect(container.querySelector('.chart-line[data-series="api"]')).toHaveAttribute("data-dim");
    await user.keyboard("{Home}");
    expect(live).toHaveTextContent("12월 14일 00:00: 웹 10%");
    expect(onActiveChange).toHaveBeenLastCalledWith({ index: 0, series: "web", source: "keyboard" });
    await user.keyboard("{Escape}");
    expect(container.querySelector(".chart-tooltip")).toBeNull();
    expect(onActiveChange).toHaveBeenLastCalledWith(null);
  });

  it("the pointer moves the crosshair to the nearest point; leaving hides it", () => {
    const { container } = render(<TimeSeriesChart label="CPU" data={cpu} series={series} width={600} height={240} x={{ key: "time", utc: true }} />);
    const g = chart();
    const plot = { left: Number(container.querySelector(".chart-grid")!.getAttribute("x1")), right: Number(container.querySelector(".chart-grid")!.getAttribute("x2")) };
    const at = (i: number) => plot.left + ((plot.right - plot.left) * i) / 5;
    fireEvent.pointerMove(g, { clientX: at(2) + 10, clientY: 100 });
    expect(container.querySelector(".chart-tooltip-title")).toHaveTextContent("12월 14일 02:00");
    expect(Number(container.querySelector(".chart-crosshair")!.getAttribute("x1"))).toBeCloseTo(at(2), 0);
    fireEvent.pointerLeave(g);
    expect(container.querySelector(".chart-tooltip")).toBeNull();
  });

  it("legend: a toggle button per series hides and shows it (uncontrolled and controlled)", async () => {
    const user = userEvent.setup();
    const onHidden = vi.fn();
    const { container, rerender } = render(<TimeSeriesChart label="CPU" data={cpu} series={series} onHiddenSeriesChange={onHidden} />);
    const legend = screen.getByRole("group", { name: "범례" });
    const api = within(legend).getByRole("button", { name: "API" });
    expect(api).toHaveAttribute("aria-pressed", "true");
    await user.click(api);
    expect(api).toHaveAttribute("aria-pressed", "false");
    expect(onHidden).toHaveBeenLastCalledWith(["api"]);
    expect(container.querySelectorAll(".chart-line")).toHaveLength(1);
    rerender(<TimeSeriesChart label="CPU" data={cpu} series={series} hiddenSeries={["web"]} onHiddenSeriesChange={onHidden} />);
    expect(within(legend).getByRole("button", { name: "웹" })).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector('.chart-line[data-series="api"]')).not.toBeNull();
    // One series: no legend.
    rerender(<TimeSeriesChart label="CPU" data={cpu} series={[series[0]!]} />);
    expect(screen.queryByRole("group", { name: "범례" })).toBeNull();
  });

  it("show as table: every datum with every series, in the unit; the toggle says which way it goes", async () => {
    const user = userEvent.setup();
    render(<TimeSeriesChart label="CPU" data={cpu} series={series} unit="percent" x={{ key: "time", label: "시각", utc: true }} />);
    const toggle = screen.getByRole("button", { name: "표로 보기" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAccessibleName("표 숨기기");
    const table = screen.getByRole("table", { name: "CPU" });
    expect(within(table).getAllByRole("columnheader").map((c) => c.textContent)).toEqual(["시각", "웹", "API"]);
    expect(within(table).getAllByRole("row")).toHaveLength(7);
    expect(within(table).getByRole("rowheader", { name: "12월 14일 03:00" }).parentElement).toHaveTextContent("40%값 없음");
  });

  it("empty and loading states", () => {
    const { container, rerender } = render(<TimeSeriesChart label="CPU" data={[]} series={series} />);
    const root = container.querySelector(".chart")!;
    expect(root).toHaveAttribute("data-empty");
    expect(container.querySelector(".chart-state")).toHaveTextContent("데이터가 없습니다");
    expect(chart()).not.toHaveAttribute("tabindex");
    expect(screen.queryByRole("button", { name: "표로 보기" })).toBeNull();
    rerender(<TimeSeriesChart label="CPU" data={cpu} series={series} loading emptyLabel="없음" />);
    expect(root).toHaveAttribute("aria-busy", "true");
    expect(container.querySelector(".chart-state")).toHaveTextContent("불러오는 중");
    rerender(<TimeSeriesChart label="CPU" data={[]} series={series} emptyLabel="이번 주 배포 없음" />);
    expect(container.querySelector(".chart-state")).toHaveTextContent("이번 주 배포 없음");
  });

  it("syncId: the other chart shows the crosshair at the same time, without a tooltip", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <TimeSeriesChart label="CPU" data={cpu} series={series} syncId="ops" />
        <TimeSeriesChart label="메모리" data={cpu} series={series} syncId="ops" />
      </>,
    );
    focus();
    await user.keyboard("{ArrowLeft}");
    const [a, b] = container.querySelectorAll(".chart");
    expect(a!.querySelector(".chart-crosshair")!.getAttribute("x1")).toBe(b!.querySelector(".chart-crosshair")!.getAttribute("x1"));
    expect(a!.querySelector(".chart-tooltip")).not.toBeNull();
    expect(b!.querySelector(".chart-tooltip")).toBeNull();
    expect(b!.querySelectorAll(".chart-dot[data-active]")).toHaveLength(2);
    focus("메모리"); // into the next chart: the first lets go
    expect(a!.querySelector(".chart-tooltip")).toBeNull();
    expect(b!.querySelector(".chart-tooltip")).not.toBeNull();
  });

  it("range: Shift+arrows mark it, Enter picks it (Dates from TimeSeriesChart) and it is announced", async () => {
    const user = userEvent.setup();
    const onRangeSelect = vi.fn();
    const { container } = render(<TimeSeriesChart label="CPU" data={cpu} series={series} onRangeSelect={onRangeSelect} x={{ key: "time", utc: true }} />);
    expect(chart()).toHaveAccessibleDescription(/Shift와 화살표로 구간을 고르고 Enter로 확대합니다/);
    focus();
    await user.keyboard("{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}");
    expect(container.querySelector(".chart-selection")).not.toBeNull();
    await user.keyboard("{Enter}");
    expect(onRangeSelect).toHaveBeenCalledWith({ start: new Date(t0 + 3 * 36e5), end: new Date(t0 + 5 * 36e5) });
    expect(container.querySelector(".chart-selection")).toBeNull();
    expect(container.querySelector("[aria-live]")).toHaveTextContent("12월 14일 03:00부터 12월 14일 05:00까지 골랐습니다.");
  });

  it("range: dragging with a mouse picks the times under the pointer", () => {
    const onRangeSelect = vi.fn();
    const { container } = render(<TimeSeriesChart label="CPU" data={cpu} series={series} width={600} onRangeSelect={onRangeSelect} />);
    const g = chart();
    const grid = container.querySelector(".chart-grid")!;
    const left = Number(grid.getAttribute("x1")), right = Number(grid.getAttribute("x2"));
    const x = (i: number) => left + ((right - left) * i) / 5;
    fireEvent.pointerDown(g, { clientX: x(1), clientY: 100, button: 0, pointerType: "mouse", pointerId: 1 });
    fireEvent.pointerMove(g, { clientX: x(2), clientY: 100, pointerType: "mouse", pointerId: 1 });
    expect(container.querySelector(".chart-selection")).not.toBeNull();
    fireEvent.pointerUp(g, { clientX: x(4), clientY: 100, pointerType: "mouse", pointerId: 1 });
    const { start, end } = onRangeSelect.mock.calls[0]![0] as { start: Date; end: Date };
    expect(Math.abs(start.getTime() - (t0 + 36e5))).toBeLessThan(60e3);
    expect(Math.abs(end.getTime() - (t0 + 4 * 36e5))).toBeLessThan(60e3);
  });

  it("annotations: a band with its name; the tooltip names it inside", async () => {
    const { container } = render(<TimeSeriesChart label="CPU" data={cpu} series={series} annotations={[{ start: t0 + 4 * 36e5, end: t0 + 5 * 36e5, label: "배포 v2.3", tone: "accent" }]} />);
    expect(container.querySelector(".chart-annotation-label")).toHaveTextContent("배포 v2.3");
    focus();
    expect(container.querySelector(".chart-tooltip")).toHaveTextContent("배포 v2.3");
    expect(container.querySelector("[aria-live]")).toHaveTextContent("배포 v2.3");
  });

  it("LocaleProvider: English text and number formats", async () => {
    render(<LocaleProvider locale="en-US"><TimeSeriesChart label="CPU" data={cpu} series={series} unit="percent" x={{ key: "time", utc: true }} /></LocaleProvider>);
    expect(chart()).toHaveAttribute("aria-roledescription", "chart");
    expect(screen.getByRole("button", { name: "Show as table" })).toBeInTheDocument();
    focus();
    expect(document.querySelector("[aria-live]")).toHaveTextContent("Dec 14, 05:00: 웹 60%, API 30%");
  });

  it("custom marks read the chart through useChart (or a render function)", () => {
    function Dots() {
      const c = useChart<{ x: string; n: number }>();
      return <>{c.data.map((d, i) => <circle key={d.x} className="my-dot" cx={c.point(i, d.n)[0]} cy={c.point(i, d.n)[1]} r={3} />)}</>;
    }
    const data = [{ x: "a", n: 1 }, { x: "b", n: 3 }];
    const { container } = render(<ChartBase label="점" data={data} series={[{ key: "n", label: "개수" }]} x={{ key: "x", type: "band" }}><Dots /></ChartBase>);
    expect(container.querySelectorAll(".my-dot")).toHaveLength(2);
    const { container: c2 } = render(<ChartBase label="점" data={data} series={[{ key: "n", label: "개수" }]} x={{ key: "x", type: "band" }}>{(c) => <text className="w">{c.width}</text>}</ChartBase>);
    expect(c2.querySelector(".w")).toHaveTextContent("600");
    expect(() => render(<Dots />)).toThrow(/inside ChartBase/);
  });

  it("marks morph on new data but not on a new size (the first measurement or a resize redraws in place)", () => {
    const seen: boolean[] = [];
    const Probe = () => { seen.push(useChart().animate); return null; };
    const data = [{ x: "a", n: 1 }, { x: "b", n: 3 }];
    const chart = (width: number, d = data) => <ChartBase label="점" data={d} series={[{ key: "n", label: "개수" }]} x={{ key: "x", type: "band" }} width={width}><Probe /></ChartBase>;
    const { rerender } = render(chart(400));
    expect(seen.at(-1)).toBe(true);
    rerender(chart(300));
    expect(seen.at(-1)).toBe(false);
    rerender(chart(300, [{ x: "a", n: 2 }, { x: "b", n: 1 }]));
    expect(seen.at(-1)).toBe(true);
  });

  it("formatValue wins over the unit in the tooltip and table; native props reach the root", async () => {
    render(<TimeSeriesChart label="CPU" data={cpu} series={series} unit="percent" formatValue={(v) => `${v} pts`} data-testid="root" className="mine" />);
    expect(screen.getByTestId("root")).toHaveClass("chart", "mine");
    focus();
    expect(document.querySelector("[aria-live]")).toHaveTextContent("웹 60 pts");
  });
});

describe("TimeSeriesChart", () => {
  it("a null breaks the line; areas close to zero; stacked areas pile up", () => {
    const { container, rerender } = render(<TimeSeriesChart label="CPU" data={cpu} series={series} />);
    const api = container.querySelector('.chart-line[data-series="api"]')!.getAttribute("d")!;
    expect(api.match(/M/g)).toHaveLength(2);
    rerender(<TimeSeriesChart label="CPU" data={cpu} series={series} variant="area" />);
    expect(container.querySelectorAll(".chart-area")).toHaveLength(2);
    expect(container.querySelector('.chart-area[data-series="api"]')!.getAttribute("d")!.match(/Z/g)).toHaveLength(2);
    rerender(<TimeSeriesChart label="CPU" data={cpu} series={series} variant="stacked" />);
    expect(container.querySelector(".chart-area[data-stacked]")).not.toBeNull();
    // The value axis covers the sum (60 + 30 at the last point).
    expect([...container.querySelectorAll(".chart-tick")].map((t) => t.textContent)).toContain("100");
  });

  it("thousands of points draw as a few per pixel", () => {
    const many = Array.from({ length: 20000 }, (_, i) => ({ time: t0 + i * 1000, v: Math.sin(i / 300) * 50 + 50 }));
    const { container } = render(<TimeSeriesChart label="CPU" data={many} series={[{ key: "v", label: "값" }]} width={400} />);
    const d = container.querySelector(".chart-line")!.getAttribute("d")!;
    expect(d.split("L").length).toBeLessThan(400 * 4 + 10);
    expect(container.querySelectorAll(".chart-dot:not([data-active])")).toHaveLength(0); // too many for dots
  });

  it("curves: monotone uses cubics, step uses right angles", () => {
    expect(linePath([[0, 0], [10, 10], [20, 5]], "monotone")).toMatch(/^M0,0C/);
    expect(linePath([[0, 0], [10, 10]], "step")).toBe("M0,0H10V10");
    expect(linePath([[0, 0], null, [20, 5]])).toBe("M0,0h0.01M20,5h0.01");
  });
});

describe("BarChart", () => {
  const sales = [{ m: "1월", a: 120, b: 80 }, { m: "2월", a: 140, b: null }, { m: "3월", a: 90, b: 110 }];
  const ab = [{ key: "a", label: "온라인" }, { key: "b", label: "매장" }];
  it("grouped bars, one per value; stacked pieces with a gap; horizontal swaps the axes", () => {
    const { container, rerender } = render(<BarChart label="매출" data={sales} series={ab} x="m" />);
    expect(container.querySelectorAll(".chart-bar")).toHaveLength(5);
    expect([...container.querySelectorAll(".chart-tick")].map((t) => t.textContent)).toEqual(expect.arrayContaining(["1월", "2월", "3월"]));
    rerender(<BarChart label="매출" data={sales} series={ab} x="m" stacked />);
    expect(container.querySelectorAll(".chart-bar")).toHaveLength(5);
    rerender(<BarChart label="매출" data={sales} series={ab} x="m" orientation="horizontal" />);
    expect(container.querySelector(".chart")).toHaveAttribute("data-orientation", "horizontal");
    const first = container.querySelector(".chart-bar")!.getAttribute("d")!;
    expect(first).toMatch(/^M[\d.]+,[\d.]+H/); // runs across
  });

  it("the pointer over a bar picks its series; ↓ moves along the categories when horizontal", async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(<BarChart label="매출" data={sales} series={ab} x="m" />);
    const bar = container.querySelector('.chart-bar[data-series="b"]')!;
    fireEvent.pointerMove(bar, { clientX: 300, clientY: 120 });
    expect(container.querySelector('.chart-tooltip-row[data-active]')).toHaveTextContent("매장");
    rerender(<BarChart label="매출" data={sales} series={ab} x="m" orientation="horizontal" />);
    fireEvent.pointerLeave(screen.getByRole("group", { name: "매출" }));
    focus("매출");
    await user.keyboard("{ArrowUp}");
    expect(container.querySelector("[aria-live]")).toHaveTextContent("2월: 온라인 140, 매장 값 없음");
  });

  it("a time axis: each bar spans its interval", () => {
    const { container } = render(<BarChart label="배송" data={cpu} series={[series[0]!]} x={{ key: "time", type: "time", utc: true }} />);
    const ds = [...container.querySelectorAll(".chart-bar")].map((b) => Number(b.getAttribute("d")!.match(/^M([\d.]+)/)![1]));
    expect(ds).toHaveLength(6);
    const gaps = ds.slice(1).map((x, i) => x - ds[i]!);
    for (const g of gaps) expect(g).toBeCloseTo(gaps[0]!, 1);
  });

  it("barPath: a rounded end, a square base, the same commands at any size", () => {
    expect(barPath(10, 20, 100, 40, 4)).toBe("M10,100V44A4,4 0 0 1 14,40H26A4,4 0 0 1 30,44V100Z");
    expect(barPath(10, 20, 100, 100, 4).replace(/[\d.\s,-]/g, "")).toBe(barPath(10, 20, 100, 40, 4).replace(/[\d.\s,-]/g, ""));
  });
});

describe("DonutChart", () => {
  const parts = [{ key: "photo", label: "사진", value: 30 }, { key: "doc", label: "문서", value: 10 }, { key: "etc", label: "기타", value: 0 }];
  it("arcs for parts with a value, the total in the middle, arrows move between parts and announce the share", async () => {
    const user = userEvent.setup();
    const { container } = render(<DonutChart label="저장 공간" data={parts} unit="bytes" />);
    expect(container.querySelectorAll(".chart-arc")).toHaveLength(2);
    expect(container.querySelector(".chart-donut-total")).toHaveTextContent("40byte");
    expect(container.querySelector(".chart-donut-caption")).toHaveTextContent("합계");
    focus("저장 공간");
    expect(container.querySelector("[aria-live]")).toHaveTextContent("사진: 30byte");
    expect(container.querySelector(".chart-tooltip")).toHaveTextContent("75%");
    await user.keyboard("{ArrowRight}");
    expect(container.querySelector("[aria-live]")).toHaveTextContent("문서: 10byte");
    expect(container.querySelector('.chart-arc[data-series="photo"]')).toHaveAttribute("data-dim");
    await user.click(screen.getByRole("button", { name: "표로 보기" }));
    const table = screen.getByRole("table", { name: "저장 공간" });
    expect(within(table).getByRole("rowheader", { name: "사진" }).parentElement).toHaveTextContent("사진30byte75%");
  });
  it("hiding a part closes the gap; pie draws to the centre", async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(<DonutChart label="저장 공간" data={parts} />);
    await user.click(screen.getByRole("button", { name: "문서" }));
    expect(container.querySelectorAll(".chart-arc")).toHaveLength(1);
    rerender(<DonutChart label="저장 공간" data={parts} variant="pie" />);
    expect(container.querySelector(".chart-donut-total")).toBeNull();
    expect(arcPath(50, 50, 40, 0, 0, Math.PI)).toContain("L50,50");
  });
});

describe("Sparkline", () => {
  it("decorative by default (hidden), an image with a summary when named", () => {
    const { container, rerender } = render(<Sparkline data={[3, 5, 4, 8]} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.querySelector(".sparkline-dot")).not.toBeNull();
    rerender(<Sparkline data={[3, 5, 4, 8]} label="주간 방문자" unit="percent" />);
    expect(screen.getByRole("img", { name: "주간 방문자: 최저 3%, 최고 8%, 마지막 8%" })).toBeInTheDocument();
  });
  it("area, bars (the last one marked), min and max, a gap for null", () => {
    const { container, rerender } = render(<Sparkline data={[3, null, 4, 8, 1]} variant="area" showMinMax width={100} />);
    expect(container.querySelector(".sparkline-line")!.getAttribute("d")!.match(/M/g)).toHaveLength(2);
    expect(container.querySelectorAll(".sparkline-extreme")).toHaveLength(2);
    expect(container.querySelector("svg")).toHaveAttribute("width", "100");
    rerender(<Sparkline data={[3, null, 4, 8]} variant="bar" tone="success" />);
    expect(container.querySelectorAll(".sparkline-bar")).toHaveLength(3);
    expect(container.querySelector(".sparkline-bar[data-last]")).not.toBeNull();
    expect(container.querySelector("svg")).toHaveAttribute("data-tone", "success");
    expect(container.querySelector(".sparkline-dot")).toBeNull();
  });
});

describe("Heatmap", () => {
  const rows = ["web-1", "web-2", "db-1"];
  const cols = [t0, t0 + 36e5, t0 + 72e5, t0 + 108e5];
  const values = [[10, 50, 90, null], [20, 30, 40, 50], [80, 85, 99, 70]];
  it("a grid named by its label with the full counts; one focusable cell that reads its row, column and value", () => {
    render(<Heatmap label="CPU 사용률" rows={rows} columns={cols} values={values} unit="percent" utc />);
    const grid = screen.getByRole("grid", { name: "CPU 사용률" });
    expect(grid).toHaveAttribute("aria-rowcount", "4");
    expect(grid).toHaveAttribute("aria-colcount", "5");
    const cell = within(grid).getByRole("gridcell");
    expect(cell).toHaveAttribute("tabindex", "0");
    expect(cell).toHaveTextContent("10%");
    expect(within(grid).getByRole("rowheader")).toHaveTextContent("web-1");
    expect(within(grid).getByRole("columnheader")).toHaveTextContent("12월 14일 00:00");
  });

  it("arrows, Home/End, Ctrl+End move the cell; Enter reports it; a missing value says so", async () => {
    const user = userEvent.setup();
    const onCellClick = vi.fn();
    const onActive = vi.fn();
    const { container } = render(<Heatmap label="CPU" rows={rows} columns={cols} values={values} unit="percent" utc onCellClick={onCellClick} onActiveCellChange={onActive} />);
    await user.tab();
    const cell = () => screen.getByRole("gridcell");
    expect(cell()).toHaveFocus();
    expect(container.querySelector(".chart-tooltip")).toHaveTextContent("web-1");
    await user.keyboard("{ArrowRight}{ArrowDown}");
    expect(cell()).toHaveFocus();
    expect(cell()).toHaveTextContent("30%");
    expect(cell()).toHaveAttribute("aria-colindex", "3");
    expect(cell().parentElement).toHaveAttribute("aria-rowindex", "3");
    await user.keyboard("{End}");
    expect(cell()).toHaveTextContent("50%");
    await user.keyboard("{Control>}{Home}{/Control}{End}");
    expect(cell()).toHaveTextContent("값 없음");
    await user.keyboard("{Enter}");
    expect(onCellClick).toHaveBeenCalledWith(expect.objectContaining({ rowIndex: 0, columnIndex: 3, value: null, row: { key: "web-1", label: "web-1" } }));
    expect(onActive).toHaveBeenLastCalledWith(expect.objectContaining({ rowIndex: 0, columnIndex: 3 }));
    await user.keyboard("{Control>}{End}{/Control}");
    expect(cell()).toHaveTextContent("70%");
  });

  it("a click focuses its cell, yet the tip stays the pointer's: leaving the cells hides it", () => {
    const onCellClick = vi.fn();
    const { container } = render(<Heatmap label="CPU" rows={rows} columns={cols} values={values} unit="percent" utc cellHeight={20} minCellWidth={30} onCellClick={onCellClick} />);
    const box = container.querySelector<HTMLElement>(".heatmap-cells")!;
    const at = { clientX: 5, clientY: 20 * 1.5 }; // jsdom's box sits at 0,0: web-2, first column
    fireEvent.pointerMove(box, at);
    fireEvent.click(box, at);
    expect(onCellClick).toHaveBeenCalledWith(expect.objectContaining({ rowIndex: 1, columnIndex: 0 }));
    expect(screen.getByRole("gridcell")).toHaveFocus();
    expect(container.querySelector(".chart-tooltip")).toHaveTextContent("web-2");
    fireEvent.pointerLeave(box);
    expect(container.querySelector(".chart-tooltip")).toBeNull();
  });

  it("cells mix the ramp by value, missing ones are hatched; the legend shows the scale", () => {
    const { container } = render(<Heatmap label="CPU" rows={rows} columns={cols} values={values} unit="percent" />);
    const cells = container.querySelectorAll(".heatmap-cell");
    expect(cells).toHaveLength(12);
    expect((cells[0] as SVGElement).style.getPropertyValue("--t")).toBe("0.100");
    expect(container.querySelectorAll(".heatmap-cell-missing")).toHaveLength(1);
    expect(container.querySelector(".heatmap-cell-missing")!.getAttribute("fill")).toMatch(/^url\(#/);
    expect([...container.querySelectorAll(".heatmap-scale-ticks span")].map((s) => s.textContent)).toEqual(["0%", "50%", "100%"]);
    expect(container.querySelector(".heatmap-missing-key")).toHaveTextContent("값 없음");
  });

  it("a click focuses that cell and reports it", () => {
    const onCellClick = vi.fn();
    const { container } = render(<Heatmap label="CPU" rows={rows} columns={["a", "b", "c", "d"]} values={values} onCellClick={onCellClick} cellHeight={20} />);
    const box = container.querySelector(".heatmap-cells")!;
    const cw = Number(container.querySelector(".heatmap-cell + .heatmap-cell")!.getAttribute("x"));
    act(() => void fireEvent.click(box, { clientX: cw * 2 + 1, clientY: 20 * 2 + 1 }));
    expect(onCellClick).toHaveBeenCalledWith(expect.objectContaining({ rowIndex: 2, columnIndex: 2, column: "c", value: 99 }));
    expect(screen.getByRole("gridcell")).toHaveFocus();
  });
});
