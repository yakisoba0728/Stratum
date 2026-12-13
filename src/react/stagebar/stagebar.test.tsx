import { describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { durationTicks, formatDuration } from "../chart/units.js";
import { StageBar, type StageBarRun, type StageBarStage } from "./StageBar.js";

const stages: StageBarStage[] = [
  { key: "queue", label: "대기", p95: 400 },
  { key: "build", label: "빌드", p95: 2000 },
  { key: "test", label: "시험", p95: 1500 },
  { key: "deploy", label: "배포" },
];
const runs: StageBarRun[] = [
  { id: "r1", label: "#1201", stages: [{ key: "queue", duration: 300 }, { key: "build", duration: 1800 }, { key: "test", duration: 1820 }, { key: "deploy", duration: 600 }] },
  // Tests run beside the build here (an explicit start), and deploy is skipped.
  { id: "r2", label: "#1202", stages: [{ key: "queue", duration: 120 }, { key: "build", duration: 2100 }, { key: "test", start: 500, duration: 900 }, { key: "deploy", duration: null }] },
];
const plot = () => screen.getByRole("group", { name: "배포 파이프라인" });
const seg = (name: RegExp) => screen.getByRole("img", { name });

describe("durations", () => {
  it("ms under a second, seconds under a minute, then minutes and seconds, in the locale", () => {
    expect(formatDuration(320)).toBe("320ms");
    expect(formatDuration(4210)).toBe("4.2초");
    expect(formatDuration(42_000)).toBe("42초");
    expect(formatDuration(125_000)).toBe("2분 5초");
    expect(formatDuration(120_000)).toBe("2분");
    expect(formatDuration(59_700 + 60_000)).toBe("2분");
    expect(formatDuration(3 * 36e5 + 6e4 * 4)).toBe("3시간 4분");
    expect(formatDuration(320, { signed: true })).toBe("+320ms");
    expect(formatDuration(4210, { locale: "en-US" })).toBe("4.2 sec");
    expect(formatDuration(125_000, { locale: "en-US" })).toBe("2 min 5 sec");
  });
  it("axis ticks in one unit", () => {
    const ms = durationTicks(820);
    expect(ms.unit).toBe("millisecond");
    expect(ms.ticks.map(ms.format)).toEqual(["0ms", "200ms", "400ms", "600ms", "800ms", "1,000ms"].slice(0, ms.ticks.length));
    const s = durationTicks(4520);
    expect(s.unit).toBe("second");
    expect(s.ticks.map(s.format)).toEqual(["0초", "1초", "2초", "3초", "4초", "5초"]);
    const half = durationTicks(1500, 4);
    expect(half.ticks.map(half.format)).toEqual(["0초", "0.5초", "1초", "1.5초"]);
    expect(durationTicks(185_000).unit).toBe("minute");
  });
});

describe("StageBar", () => {
  it("each stage at its start and length on one axis; the p95 mark; names that say it all", () => {
    render(<StageBar label="배포 파이프라인" stages={stages} runs={runs} />);
    expect(plot()).toHaveAttribute("aria-roledescription", "단계 막대");
    expect(plot()).toHaveAccessibleDescription(/화살표 키로 단계를 옮깁니다/);
    // Runs are groups named with their total (wall time: r2's test ran alongside the build).
    expect(screen.getByRole("group", { name: "#1201, 합계 4.5초" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "#1202, 합계 2.2초" })).toBeInTheDocument();
    // Axis to 5 s: build of #1201 starts at 300ms (6%) and runs 1800ms (36%).
    const build = seg(/^빌드: 1.8초/);
    expect(build.style.insetInlineStart).toBe("6%");
    expect(build.style.width).toBe("36%");
    expect(build).toHaveAccessibleName("빌드: 1.8초, 시작 +300ms, p95의 90%");
    expect([...document.querySelectorAll(".stagebar-tick")].map((t) => t.textContent)).toEqual(["0초", "1초", "2초", "3초", "4초", "5초"]);
    // Over p95: danger hatch from the p95 point, an icon, and the words.
    const test = seg(/^시험: 1.8초/);
    expect(test).toHaveAttribute("data-over", "");
    expect(test).toHaveAccessibleName("시험: 1.8초, 시작 +2.1초, p95 초과 +320ms");
    expect(test.style.getPropertyValue("--p95")).toMatch(/^82\.4/);
    expect(test.querySelector(".stagebar-overrun")).not.toBeNull();
    expect(test.querySelector(".stagebar-alert")).not.toBeNull();
    // A stage without p95 gets no mark; a skipped stage no bar.
    expect(within(screen.getByRole("group", { name: /^#1201/ })).getAllByRole("img")).toHaveLength(4);
    expect(within(screen.getByRole("group", { name: /^#1202/ })).getAllByRole("img")).toHaveLength(3);
    expect(document.querySelectorAll(".stagebar-p95")).toHaveLength(6);
    // Stage colours follow the palette by order; the legend lists p95s.
    expect(seg(/^대기: 300ms/).style.getPropertyValue("--series")).toBe("var(--chart-1)");
    expect(screen.getByRole("list", { name: "범례" })).toHaveTextContent("빌드p95 2초");
  });

  it("one tab stop; arrows walk a run's stages, up and down to the same stage in the next run", async () => {
    const user = userEvent.setup();
    const onActive = vi.fn();
    render(<StageBar label="배포 파이프라인" stages={stages} runs={runs} onActiveSegmentChange={onActive} />);
    const all = screen.getAllByRole("img");
    expect(all.filter((s) => s.tabIndex === 0)).toEqual([seg(/^대기: 300ms/)]);
    act(() => seg(/^대기: 300ms/).focus());
    await user.keyboard("{ArrowRight}");
    expect(seg(/^빌드: 1.8초/)).toHaveFocus();
    expect(document.querySelector(".stagebar-tooltip")).toHaveTextContent("#1201빌드1.8초시작 +300msp95의 90%");
    await user.keyboard("{ArrowDown}");
    expect(seg(/^빌드: 2.1초/)).toHaveFocus();
    expect(onActive).toHaveBeenLastCalledWith(expect.objectContaining({ duration: 2100, over: 100 }));
    expect(document.querySelector(".stagebar-tooltip")).toHaveTextContent("p95의 105% · p95 초과 +100ms");
    await user.keyboard("{End}");
    expect(seg(/^시험: 900ms/)).toHaveFocus(); // in start order: queue, build (120ms), test (500ms)
    await user.keyboard("{Home}");
    expect(seg(/^대기: 120ms/)).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(seg(/^대기: 300ms/)).toHaveFocus();
    await user.keyboard("{Control>}{End}{/Control}");
    expect(screen.getByRole("group", { name: /^#1202/ }).contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    expect(document.querySelector(".stagebar-tooltip")).toBeNull();
  });

  it("segments are buttons when they can be clicked", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<StageBar label="배포 파이프라인" stages={stages} runs={runs} onSegmentClick={onClick} />);
    await user.click(screen.getByRole("button", { name: /^배포: 600ms/ }));
    expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ start: 3920, duration: 600 }));
  });

  it("ratio: each run as one full line of shares, no axis", () => {
    render(<StageBar label="배포 파이프라인" variant="ratio" stages={stages} runs={runs.slice(0, 1)} />);
    expect(document.querySelector(".stagebar-axis")).toBeNull();
    const parts = screen.getAllByRole("img");
    const widths = parts.map((p) => parseFloat(p.style.width));
    expect(widths.reduce((a, b) => a + b)).toBeCloseTo(100, 3);
    expect(seg(/^빌드/)).toHaveAccessibleName("빌드: 1.8초, 40%, p95의 90%");
    expect(parts.map((p) => p.querySelector(".stagebar-seg-label")!.textContent)).toEqual(["6.6%", "40%", "40%", "13%"]);
  });

  it("the table view lists every stage, the totals and the overruns in words", async () => {
    const user = userEvent.setup();
    render(<StageBar label="배포 파이프라인" stages={stages} runs={runs} />);
    await user.click(screen.getByRole("button", { name: "표로 보기" }));
    const table = screen.getByRole("table", { name: "배포 파이프라인" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["실행", "대기", "빌드", "시험", "배포", "합계"]);
    const r2 = within(table).getAllByRole("row")[2]!;
    expect(within(r2).getAllByRole("cell").map((c) => c.textContent)).toEqual(["120ms", "2.1초 (p95 초과 +100ms)", "900ms", "–", "2.2초"]);
  });

  it("English, an empty state, and native props on the root", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(<LocaleProvider locale="en-US"><StageBar ref={ref} id="sb" className="mine" label="Pipeline" stages={stages} runs={runs} /></LocaleProvider>);
    expect(screen.getByRole("img", { name: "시험: 1.8 sec, Start +2.1 sec, over p95 by +320 ms" })).toBeInTheDocument();
    expect(ref.current).toHaveClass("stagebar", "mine");
    expect(ref.current).toHaveAttribute("id", "sb");
    document.body.innerHTML = "";
    render(<StageBar label="빈 기록" stages={stages} runs={[]} />);
    expect(screen.getByText("실행 기록이 없습니다")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "빈 기록" })).toHaveAttribute("tabindex", "0");
    expect(screen.queryByRole("button", { name: "표로 보기" })).toBeNull();
  });
});
