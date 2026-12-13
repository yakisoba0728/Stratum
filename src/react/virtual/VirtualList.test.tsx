import { act, fireEvent, render, screen } from "@testing-library/react";
import { createRef, useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VirtualList, type VirtualListHandle } from "./VirtualList.js";

// jsdom has no layout. The list's box is VIEW px; its items' box is where the scroller's scroll puts it; and items are
// measured only when a test says so (through the ResizeObserver stand-in below).
const VIEW = 200;
let observers: FakeObserver[] = [];
class FakeObserver {
  targets = new Set<Element>();
  constructor(public cb: ResizeObserverCallback) {
    observers.push(this);
  }
  observe(el: Element) {
    this.targets.add(el);
  }
  unobserve(el: Element) {
    this.targets.delete(el);
  }
  disconnect() {
    this.targets.clear();
  }
}
/** Items take these sizes, as the browser would report after a layout. */
function measure(sizes: Record<number, number>) {
  act(() => {
    for (const o of observers) {
      const entries = [...o.targets]
        .filter((t) => (t as HTMLElement).dataset.index !== undefined && Number((t as HTMLElement).dataset.index) in sizes)
        .map((t) => {
          const s = sizes[Number((t as HTMLElement).dataset.index)];
          return { target: t, borderBoxSize: [{ blockSize: s, inlineSize: s }] } as unknown as ResizeObserverEntry;
        });
      if (entries.length) o.cb(entries, o as unknown as ResizeObserver);
    }
  });
}

beforeEach(() => {
  observers = [];
  vi.stubGlobal("ResizeObserver", FakeObserver);
  const box = (axis: "h" | "w") =>
    function (this: HTMLElement) {
      return this.classList.contains("virtual-list") ? (axis === "h" ? VIEW : VIEW * 2) : 0;
    };
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: box("h") });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: box("w") });
  const rect = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (this.classList.contains("virtual-list-items")) {
      const sc = this.parentElement!;
      return { top: -sc.scrollTop - window.scrollY, left: -sc.scrollLeft, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} } as DOMRect;
    }
    return rect.call(this);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
});

const rows = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `r${i + from}`, text: `Row ${i + from}` }));
type Row = ReturnType<typeof rows>[number];
const getKey = (r: Row) => r.id;
const scroller = () => document.querySelector<HTMLElement>(".virtual-list")!;
const list = () => document.querySelector<HTMLElement>(".virtual-list-items")!;
const shown = () => [...document.querySelectorAll<HTMLElement>(".virtual-list-item")].map((el) => Number(el.dataset.index));
function scrollTo(top: number) {
  act(() => {
    scroller().scrollTop = top;
    fireEvent.scroll(scroller());
  });
}

describe("VirtualList", () => {
  it("renders only the items near the view, each with its place in the whole", () => {
    render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40} aria-label="Rows">{(r) => r.text}</VirtualList>);
    // 200px / 40px = 5 in view, and 4 more after (overscan); none before at the top.
    expect(shown()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveAttribute("aria-setsize", "1000");
    expect(items[3]).toHaveAttribute("aria-posinset", "4");
    expect(list().style.paddingBlockStart).toBe("0px");
    expect(list().style.paddingBlockEnd).toBe(`${(1000 - 9) * 40}px`);
    // Named: the scroller is a group (and a Tab stop), the list inside isn't named twice.
    expect(screen.getByRole("group", { name: "Rows" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("list")).not.toHaveAttribute("aria-label");
  });

  it("follows the scroll position", () => {
    render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40}>{(r) => r.text}</VirtualList>);
    scrollTo(4000); // item 100 at the top
    expect(shown()).toEqual([96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108]);
    expect(list().style.paddingBlockStart).toBe(`${96 * 40}px`);
    expect(screen.getByText("Row 100")).toBeInTheDocument();
  });

  it("renders the first few items before it is measured (the server)", () => {
    const html = renderToString(<VirtualList items={rows(1000)} estimateSize={40} initialCount={6}>{(r) => r.text}</VirtualList>);
    expect(html.match(/class="virtual-list-item"/g)).toHaveLength(6);
    expect(html).toContain("Row 5");
    expect(html).not.toContain("Row 6<");
    expect(html).toContain('aria-setsize="1000"');
    const end = renderToString(<VirtualList items={rows(100)} estimateSize={40} initialCount={3} initialAlign="end">{(r) => r.text}</VirtualList>);
    expect(end).toContain("Row 99");
    expect(end).toContain("Row 97");
    expect(end).not.toContain("Row 96<");
  });

  it("scrolls to an index: start, center, end, and auto (only as far as needed)", () => {
    const handle = createRef<VirtualListHandle>();
    render(<VirtualList items={rows(1000)} estimateSize={40} handleRef={handle}>{(r) => r.text}</VirtualList>);
    act(() => handle.current!.scrollToIndex(50, { align: "start" }));
    expect(scroller().scrollTop).toBe(2000);
    expect(shown()).toContain(50);
    act(() => handle.current!.scrollToIndex(50, { align: "center" }));
    expect(scroller().scrollTop).toBe(2000 + 20 - 100);
    act(() => handle.current!.scrollToIndex(50, { align: "end" }));
    expect(scroller().scrollTop).toBe(2040 - 200);
    // Already in view: auto leaves it.
    act(() => handle.current!.scrollToIndex(48, { align: "auto" }));
    expect(scroller().scrollTop).toBe(1840);
    // Below: auto brings it in at the end; above: at the start.
    act(() => handle.current!.scrollToIndex(60));
    expect(scroller().scrollTop).toBe(60 * 40 + 40 - 200);
    act(() => handle.current!.scrollToIndex(10));
    expect(scroller().scrollTop).toBe(400);
    // Past the end it stops at the last item; the list can't scroll beyond its length.
    act(() => handle.current!.scrollToIndex(5000, { align: "start" }));
    expect(scroller().scrollTop).toBe(1000 * 40 - 200);
  });

  it("measures items, and an item above the view that grows doesn't move what is in view", () => {
    render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40}>{(r) => r.text}</VirtualList>);
    scrollTo(4000);
    // Item 97 (above the view's top, 100) is really 100px: the view moves down 60px with it.
    measure({ 97: 100 });
    expect(scroller().scrollTop).toBe(4060);
    // Item 102 (in view) grows: the items under it move, the view stays.
    measure({ 102: 80 });
    expect(scroller().scrollTop).toBe(4060);
    expect(shown()).toEqual([96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107]);
    // 40000 + 60 + 40 in all, the last rendered (107) ending at 4060 + 8 × 40 + 40.
    expect(list().style.paddingBlockEnd).toBe(`${40100 - 4420}px`);
  });

  it("starts at the end, and keeps its place when older items are added before", () => {
    function Chat() {
      const [items, setItems] = useState(() => rows(50, 100));
      return (
        <>
          <button onClick={() => setItems((all) => [...rows(20, 80), ...all])}>older</button>
          <VirtualList items={items} getKey={getKey} estimateSize={40} initialAlign="end">{(r) => r.text}</VirtualList>
        </>
      );
    }
    render(<Chat />);
    expect(scroller().scrollTop).toBe(50 * 40 - 200);
    expect(shown().at(-1)).toBe(49);
    scrollTo(1000); // Row 125 at the top
    fireEvent.click(screen.getByText("older"));
    // 20 items of 40px came before it: the view moved down by as much, Row 125 still at the top.
    expect(scroller().scrollTop).toBe(1000 + 800);
    expect(shown()).toContain(45);
    expect(screen.getByText("Row 125")).toBeInTheDocument();
  });

  it("follows the end while at it, and stops when scrolled away", () => {
    function Log() {
      const [items, setItems] = useState(() => rows(30));
      return (
        <>
          <button onClick={() => setItems((all) => [...all, ...rows(5, all.length)])}>more</button>
          <VirtualList items={items} getKey={getKey} estimateSize={40} initialAlign="end" follow="end">{(r) => r.text}</VirtualList>
        </>
      );
    }
    render(<Log />);
    expect(scroller().scrollTop).toBe(30 * 40 - 200);
    fireEvent.click(screen.getByText("more"));
    expect(scroller().scrollTop).toBe(35 * 40 - 200);
    expect(screen.getByText("Row 34")).toBeInTheDocument();
    // A growing last item (streaming text) is followed too.
    measure({ 34: 120 });
    expect(scroller().scrollTop).toBe(34 * 40 + 120 - 200);
    scrollTo(200);
    fireEvent.click(screen.getByText("more"));
    expect(scroller().scrollTop).toBe(200);
  });

  it("asks for more at the end, once per length, with a busy row while loading", () => {
    const onEndReached = vi.fn();
    const { rerender } = render(
      <VirtualList items={rows(30)} estimateSize={40} onEndReached={onEndReached}>{(r) => r.text}</VirtualList>,
    );
    expect(onEndReached).not.toHaveBeenCalled();
    scrollTo(30 * 40 - 200);
    expect(onEndReached).toHaveBeenCalledTimes(1);
    scrollTo(30 * 40 - 210);
    expect(onEndReached).toHaveBeenCalledTimes(1);
    rerender(<VirtualList items={rows(30)} estimateSize={40} onEndReached={onEndReached} loading>{(r) => r.text}</VirtualList>);
    expect(screen.getByRole("status")).toHaveTextContent("더 불러오는 중");
    expect(scroller()).toHaveAttribute("aria-busy", "true");
    rerender(<VirtualList items={rows(40)} estimateSize={40} onEndReached={onEndReached}>{(r) => r.text}</VirtualList>);
    scrollTo(40 * 40 - 200);
    expect(onEndReached).toHaveBeenCalledTimes(2);
  });

  it("keeps the focused item rendered when it scrolls out of the range", () => {
    render(
      <VirtualList items={rows(1000)} getKey={getKey} estimateSize={40}>
        {(r) => <button>{r.text}</button>}
      </VirtualList>,
    );
    const b = screen.getByRole("button", { name: "Row 2" });
    act(() => b.focus());
    scrollTo(20000);
    expect(b).toBeInTheDocument();
    expect(b).toHaveFocus();
    const kept = b.closest<HTMLElement>(".virtual-list-item")!;
    expect(kept).toHaveAttribute("data-kept");
    expect(kept.style.position).toBe("absolute");
    expect(kept.style.insetBlockStart).toBe("80px");
    expect(kept).toHaveAttribute("aria-posinset", "3");
    // Focus left the list: it goes like any other.
    act(() => b.blur());
    fireEvent.focusOut(b, { relatedTarget: document.body });
    scrollTo(20040);
    expect(screen.queryByRole("button", { name: "Row 2" })).toBeNull();
  });

  it("lays items out in a row", () => {
    render(<VirtualList items={rows(100)} estimateSize={100} horizontal>{(r) => r.text}</VirtualList>);
    // 400px wide / 100 = 4 in view + 4.
    expect(shown()).toHaveLength(8);
    expect(scroller()).toHaveAttribute("data-orientation", "horizontal");
    expect(list().style.paddingInlineEnd).toBe(`${92 * 100}px`);
    act(() => {
      scroller().scrollLeft = 5000;
      fireEvent.scroll(scroller());
    });
    expect(shown()[0]).toBe(46);
  });

  it("scrolls with the page", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<VirtualList items={rows(1000)} estimateSize={40} window aria-label="Rows">{(r) => r.text}</VirtualList>);
    // The page's height (jsdom: 768) / 40 = 20 in view, + 4. Not a Tab stop of its own: the page scrolls.
    expect(shown()).toHaveLength(24);
    expect(scroller()).not.toHaveAttribute("tabindex");
    expect(screen.getByRole("list", { name: "Rows" })).toBeInTheDocument();
    vi.spyOn(window, "scrollY", "get").mockReturnValue(8000);
    act(() => void window.dispatchEvent(new Event("scroll")));
    expect(shown()[0]).toBe(196);
  });

  it("shows the empty state, and takes another role for the items", () => {
    const { rerender } = render(<VirtualList items={[]} empty="Nothing here">{() => null}</VirtualList>);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
    rerender(<VirtualList items={rows(3)} listRole="feed" aria-label="Events">{(r) => r.text}</VirtualList>);
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(screen.getAllByRole("article")[2]).toHaveAttribute("aria-posinset", "3");
  });
});
