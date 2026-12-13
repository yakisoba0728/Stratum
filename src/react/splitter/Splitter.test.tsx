import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Splitter, SplitterPanel } from "./Splitter.js";
import { LocaleProvider } from "../locale/index.js";

afterEach(() => vi.restoreAllMocks());

const grow = (el: HTMLElement) => Number(el.style.flexGrow);
const panels = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".splitter-panel")];

function Mail(props: Partial<Parameters<typeof Splitter>[0]>) {
  return (
    <Splitter aria-label="메일" {...props}>
      <Splitter.Panel label="폴더" defaultSize={20} minSize={10} maxSize={40} collapsible>폴더</Splitter.Panel>
      <Splitter.Panel label="목록" minSize={20}>받은편지함</Splitter.Panel>
      <Splitter.Panel defaultSize={40} minSize={25}>본문</Splitter.Panel>
    </Splitter>
  );
}

describe("Splitter", () => {
  it("a handle between each two panels: a window splitter named by the panel before it, valued in percent", () => {
    const { container } = render(<Mail data-testid="s" />);
    expect(screen.getByTestId("s")).toHaveClass("splitter");
    expect(screen.getByTestId("s")).toHaveAttribute("data-orientation", "horizontal");
    const [a, b] = screen.getAllByRole("separator");
    expect(screen.getAllByRole("separator")).toHaveLength(2);
    expect(a).toHaveAccessibleName("폴더");
    expect(b).toHaveAccessibleName("목록");
    expect(a).toHaveAttribute("aria-orientation", "vertical");
    expect(a).toHaveAttribute("tabindex", "0");
    expect(a).toHaveAttribute("aria-valuenow", "20");
    expect(a).toHaveAttribute("aria-valuetext", "20%");
    // Collapsible: its least is the collapsed size; its most is its maxSize.
    expect(a).toHaveAttribute("aria-valuemin", "0");
    expect(a).toHaveAttribute("aria-valuemax", "40");
    // The list's: at least 20, and at most what leaves the body its 25.
    expect(b).toHaveAttribute("aria-valuenow", "40");
    expect(b).toHaveAttribute("aria-valuemin", "20");
    expect(b).toHaveAttribute("aria-valuemax", "55");
    const p = panels(container);
    expect(p.map(grow)).toEqual([20, 40, 40]);
    expect(a).toHaveAttribute("aria-controls", p[0]!.id);
    expect(b).toHaveAttribute("aria-controls", p[1]!.id);
  });

  it("a handle without a label is named from the messages (Korean, or English under LocaleProvider)", () => {
    render(
      <>
        <Splitter><SplitterPanel>A</SplitterPanel><SplitterPanel>B</SplitterPanel></Splitter>
        <LocaleProvider locale="en"><Splitter><SplitterPanel>A</SplitterPanel><SplitterPanel>B</SplitterPanel></Splitter></LocaleProvider>
      </>,
    );
    const [ko, en] = screen.getAllByRole("separator");
    expect(ko).toHaveAccessibleName("크기 조절");
    expect(en).toHaveAccessibleName("Resize");
    expect(ko).toHaveAttribute("aria-valuenow", "50");
  });

  it("arrow keys move the handle (Shift five times as far), within both panels' limits; one commit per key run", () => {
    const change = vi.fn(), commit = vi.fn();
    render(<Mail onSizesChange={change} onSizesCommit={commit} />);
    const [, h] = screen.getAllByRole("separator");
    h!.focus();
    fireEvent.keyDown(h!, { key: "ArrowRight" });
    expect(change).toHaveBeenLastCalledWith([20, 42, 38]);
    fireEvent.keyDown(h!, { key: "ArrowRight", shiftKey: true });
    expect(change).toHaveBeenLastCalledWith([20, 52, 28]);
    fireEvent.keyDown(h!, { key: "ArrowRight" });
    expect(change).toHaveBeenLastCalledWith([20, 54, 26]);
    fireEvent.keyDown(h!, { key: "ArrowRight" }); // the body stops at 25
    expect(change).toHaveBeenLastCalledWith([20, 55, 25]);
    expect(commit).not.toHaveBeenCalled();
    fireEvent.keyUp(h!, { key: "ArrowRight" });
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith([20, 55, 25]);
    expect(h).toHaveAttribute("aria-valuenow", "55");
    fireEvent.keyDown(h!, { key: "ArrowLeft" });
    expect(h).toHaveAttribute("aria-valuenow", "53");
    fireEvent.blur(h!);
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it("Home and End take the panel before the handle to its least and most", () => {
    render(<Mail />);
    const [, h] = screen.getAllByRole("separator");
    fireEvent.keyDown(h!, { key: "Home" });
    expect(h).toHaveAttribute("aria-valuenow", "20");
    fireEvent.keyDown(h!, { key: "End" });
    expect(h).toHaveAttribute("aria-valuenow", "55");
  });

  it("Enter collapses a collapsible panel and brings it back where it was; collapsed at 0 it is inert", () => {
    const collapsed = vi.fn(), commit = vi.fn();
    const { container } = render(
      <Splitter onSizesCommit={commit}>
        <Splitter.Panel label="탐색기" defaultSize={30} minSize={15} collapsible onCollapsedChange={collapsed}><button>파일</button></Splitter.Panel>
        <Splitter.Panel>편집기</Splitter.Panel>
      </Splitter>,
    );
    const h = screen.getByRole("separator", { name: "탐색기" });
    fireEvent.keyDown(h, { key: "ArrowRight" });
    fireEvent.keyUp(h, { key: "ArrowRight" });
    fireEvent.keyDown(h, { key: "Enter" });
    fireEvent.keyUp(h, { key: "Enter" });
    const [explorer] = panels(container);
    expect(h).toHaveAttribute("aria-valuenow", "0");
    expect(explorer).toHaveAttribute("data-collapsed");
    expect(explorer).toHaveAttribute("inert");
    expect(collapsed).toHaveBeenLastCalledWith(true);
    expect(commit).toHaveBeenLastCalledWith([0, 100]);
    fireEvent.keyDown(h, { key: "Enter" });
    expect(h).toHaveAttribute("aria-valuenow", "32");
    expect(explorer).not.toHaveAttribute("data-collapsed");
    expect(explorer).not.toHaveAttribute("inert");
    expect(collapsed).toHaveBeenLastCalledWith(false);
    expect(collapsed).toHaveBeenCalledTimes(2);
  });

  it("Enter collapses the panel after the handle when only that one is collapsible", () => {
    render(
      <Splitter>
        <Splitter.Panel label="문서">문서</Splitter.Panel>
        <Splitter.Panel defaultSize={25} minSize={20} collapsible collapsedSize={5}>속성</Splitter.Panel>
      </Splitter>,
    );
    const h = screen.getByRole("separator");
    fireEvent.keyDown(h, { key: "Enter" });
    expect(h).toHaveAttribute("aria-valuenow", "95");
    fireEvent.keyDown(h, { key: "Enter" });
    expect(h).toHaveAttribute("aria-valuenow", "75");
  });

  it("right to left: ← grows the panel before the handle (it is on the right)", () => {
    render(<div dir="rtl"><Mail /></div>);
    const [h] = screen.getAllByRole("separator");
    fireEvent.keyDown(h!, { key: "ArrowLeft" });
    expect(h).toHaveAttribute("aria-valuenow", "22");
    fireEvent.keyDown(h!, { key: "ArrowRight" });
    expect(h).toHaveAttribute("aria-valuenow", "20");
  });

  it("vertical: stacked panels, ↑ ↓ move the handle", () => {
    render(
      <Splitter orientation="vertical" data-testid="s">
        <Splitter.Panel label="코드">코드</Splitter.Panel>
        <Splitter.Panel>터미널</Splitter.Panel>
      </Splitter>,
    );
    const h = screen.getByRole("separator");
    expect(screen.getByTestId("s")).toHaveAttribute("data-orientation", "vertical");
    expect(h).toHaveAttribute("aria-orientation", "horizontal");
    fireEvent.keyDown(h, { key: "ArrowDown" });
    expect(h).toHaveAttribute("aria-valuenow", "52");
    fireEvent.keyDown(h, { key: "ArrowRight" });
    expect(h).toHaveAttribute("aria-valuenow", "52");
    fireEvent.keyDown(h, { key: "ArrowUp" });
    expect(h).toHaveAttribute("aria-valuenow", "50");
  });

  it("dragging moves the handle with the pointer, measured against the panels' room; past half the minimum it snaps shut", () => {
    const change = vi.fn(), commit = vi.fn();
    const { container } = render(<Mail onSizesChange={change} onSizesCommit={commit} />);
    // 1000px of panels: 1% is 10px.
    for (const p of panels(container)) vi.spyOn(p, "getBoundingClientRect").mockReturnValue({ width: (grow(p) / 100) * 1000, height: 300 } as DOMRect);
    const [h] = screen.getAllByRole("separator");
    fireEvent.pointerDown(h!, { button: 0, clientX: 200, pointerId: 1 });
    expect(container.querySelector(".splitter")).toHaveAttribute("data-resizing");
    expect(h).toHaveAttribute("data-dragging");
    fireEvent.pointerMove(h!, { clientX: 300, pointerId: 1 });
    expect(change).toHaveBeenLastCalledWith([30, 30, 40]);
    fireEvent.pointerMove(h!, { clientX: 500, pointerId: 1 }); // 40 at most
    expect(change).toHaveBeenLastCalledWith([40, 20, 40]);
    fireEvent.pointerMove(h!, { clientX: 160, pointerId: 1 });
    expect(change).toHaveBeenLastCalledWith([16, 44, 40]);
    fireEvent.pointerMove(h!, { clientX: 70, pointerId: 1 }); // 7: under the minimum (10) but above half of it: the minimum
    expect(change).toHaveBeenLastCalledWith([10, 50, 40]);
    fireEvent.pointerMove(h!, { clientX: 40, pointerId: 1 }); // 4: below 5, shut
    expect(change).toHaveBeenLastCalledWith([0, 60, 40]);
    expect(commit).not.toHaveBeenCalled();
    fireEvent.pointerUp(h!, { pointerId: 1 });
    expect(commit).toHaveBeenCalledWith([0, 60, 40]);
    expect(container.querySelector(".splitter")).not.toHaveAttribute("data-resizing");
    expect(h).not.toHaveAttribute("data-dragging");
    // Brought back by Enter, to where it was before the drag.
    fireEvent.keyDown(h!, { key: "Enter" });
    expect(h).toHaveAttribute("aria-valuenow", "20");
  });

  it("a double-click puts the pair back to its default sizes (and commits)", () => {
    const commit = vi.fn();
    render(<Mail onSizesCommit={commit} />);
    const [, h] = screen.getAllByRole("separator");
    fireEvent.keyDown(h!, { key: "End" });
    fireEvent.keyUp(h!, { key: "End" });
    fireEvent.doubleClick(h!);
    expect(h).toHaveAttribute("aria-valuenow", "40");
    expect(commit).toHaveBeenLastCalledWith([20, 40, 40]);
  });

  it("defaultSizes (saved ones) win over the panels' defaults; sizes are normalised to 100", () => {
    const { container } = render(<Mail defaultSizes={[1, 2, 1]} />);
    expect(panels(container).map(grow)).toEqual([25, 50, 25]);
    // A double-click still returns the pair to the panels' own defaults (20 / 40 / 40 here: the pair's 75 split 40:40).
    fireEvent.doubleClick(screen.getAllByRole("separator")[1]!);
    expect(panels(container).map(grow)).toEqual([25, 37.5, 37.5]);
  });

  it("controlled: the parent's sizes show, and a change it refuses doesn't stick", () => {
    function Controlled({ accept }: { accept: boolean }) {
      const [sizes, setSizes] = useState([30, 70]);
      return (
        <Splitter sizes={sizes} onSizesChange={(s) => accept && setSizes(s)}>
          <Splitter.Panel>A</Splitter.Panel>
          <Splitter.Panel>B</Splitter.Panel>
        </Splitter>
      );
    }
    const { rerender } = render(<Controlled accept={false} />);
    const h = screen.getByRole("separator");
    expect(h).toHaveAttribute("aria-valuenow", "30");
    fireEvent.keyDown(h, { key: "ArrowRight" });
    expect(h).toHaveAttribute("aria-valuenow", "30");
    rerender(<Controlled accept />);
    fireEvent.keyDown(h, { key: "ArrowRight" });
    expect(h).toHaveAttribute("aria-valuenow", "32");
  });

  it("panels keep their own props; nested splitters work on their own", () => {
    render(
      <Splitter>
        <Splitter.Panel id="side" className="mine" data-testid="side">사이드</Splitter.Panel>
        <Splitter.Panel>
          <Splitter orientation="vertical">
            <Splitter.Panel label="편집기">편집기</Splitter.Panel>
            <Splitter.Panel>터미널</Splitter.Panel>
          </Splitter>
        </Splitter.Panel>
      </Splitter>,
    );
    expect(screen.getByTestId("side")).toHaveAttribute("id", "side");
    expect(screen.getByTestId("side")).toHaveClass("splitter-panel", "mine");
    const [outer, inner] = screen.getAllByRole("separator");
    expect(outer).toHaveAttribute("aria-controls", "side");
    fireEvent.keyDown(inner!, { key: "ArrowDown" });
    expect(inner).toHaveAttribute("aria-valuenow", "52");
    expect(outer).toHaveAttribute("aria-valuenow", "50");
  });

  it("a panel added later starts the sizes over from the defaults", () => {
    function Toggle({ three }: { three: boolean }) {
      return (
        <Splitter>
          <Splitter.Panel defaultSize={30}>A</Splitter.Panel>
          <Splitter.Panel>B</Splitter.Panel>
          {three && <Splitter.Panel defaultSize={20}>C</Splitter.Panel>}
        </Splitter>
      );
    }
    const { rerender, container } = render(<Toggle three={false} />);
    expect(panels(container).map(grow)).toEqual([30, 70]);
    rerender(<Toggle three />);
    expect(panels(container).map(grow)).toEqual([30, 50, 20]);
  });
});
