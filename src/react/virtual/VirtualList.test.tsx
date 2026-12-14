import { act, fireEvent, render, screen } from "@testing-library/react";
import { createRef, useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VirtualList, type VirtualListHandle } from "./VirtualList.js";
import { installLayout, measure, resize, uninstallLayout } from "./test-layout.js";

// jsdom has no layout: the list's box is 200px, and items are measured only when a test says so.
beforeEach(() => installLayout({ scrollers: ["virtual-list"], lists: ["virtual-list-items"] }));
afterEach(uninstallLayout);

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

  it("at the end, items measured taller keep the end in view (End means the end)", () => {
    render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40}>{(r) => r.text}</VirtualList>);
    scrollTo(1000 * 40 - 200);
    measure({ 995: 80, 996: 80, 997: 80, 998: 80, 999: 80 });
    expect(scroller().scrollTop).toBe(1000 * 40 + 5 * 40 - 200);
  });

  it("End and Home on the focused scroller go to the real end and start (aimed again as the last items are measured)", () => {
    render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40} aria-label="Rows">{(r) => r.text}</VirtualList>);
    const aims: number[] = [];
    scroller().scrollTo = ((o: ScrollToOptions) => void aims.push(o.top!)) as typeof Element.prototype.scrollTo;
    fireEvent.keyDown(scroller(), { key: "End" });
    expect(aims).toEqual([1000 * 40 - 200]);
    // On the way: the scroll is aimed at the end as measured.
    scrollTo(30000);
    measure({ 750: 90 });
    expect(aims.at(-1)).toBe(1000 * 40 + 50 - 200);
    // There: the last items turn out taller, and the end stays in view.
    scrollTo(1000 * 40 + 50 - 200);
    measure({ 998: 90, 999: 90 });
    expect(scroller().scrollTop).toBe(1000 * 40 + 150 - 200);
    fireEvent.keyDown(scroller(), { key: "Home" });
    expect(aims.at(-1)).toBe(0);
    // Inside an item (a field, a button) the keys are the item's.
    fireEvent.keyDown(screen.getAllByRole("listitem")[0]!, { key: "End" });
    expect(aims.at(-1)).toBe(0);
  });

  it("a short list that turns out taller when measured stays at its top", () => {
    render(<VirtualList items={rows(4)} getKey={getKey} estimateSize={40}>{(r) => r.text}</VirtualList>);
    measure({ 0: 80, 1: 80, 2: 80, 3: 80 });
    expect(scroller().scrollTop).toBe(0);
  });

  it("a smooth scroll to the end is aimed again as items get measured on the way, and finishes at once if it stops short", () => {
    const handle = createRef<VirtualListHandle>();
    render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40} handleRef={handle}>{(r) => r.text}</VirtualList>);
    // The browser's smooth scroll: recorded, never arrives on its own.
    const aims: number[] = [];
    scroller().scrollTo = ((o: ScrollToOptions) => void aims.push(o.top!)) as typeof Element.prototype.scrollTo;
    act(() => handle.current!.scrollToEnd({ behavior: "smooth" }));
    expect(aims).toEqual([1000 * 40 - 200]);
    // Part way there: rows above the view and in it turn out taller. No instant correction (it would cancel the
    // smooth scroll); the scroll is aimed at the new end instead.
    scrollTo(2000);
    measure({ 47: 80, 50: 60, 51: 60 });
    expect(scroller().scrollTop).toBe(2000);
    expect(aims.at(-1)).toBe(1000 * 40 + 80 - 200);
    // It stopped short: the rest at once.
    act(() => void scroller().dispatchEvent(new Event("scrollend")));
    expect(scroller().scrollTop).toBe(1000 * 40 + 80 - 200);
    // Not seeking any more: a measurement above the view corrects again as usual.
    scrollTo(2000);
    measure({ 48: 80 });
    expect(scroller().scrollTop).toBe(2040);
  });

  it("starts at the end, and keeps its place when older items are added before", () => {
    function Chat() {
      const [items, setItems] = useState(() => rows(50, 100));
      return (
        <>
          <button onClick={() => setItems((all) => [...rows(20, Number(all[0]!.id.slice(1)) - 20), ...all])}>older</button>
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
    // At the very top (where a list asks for older items), the rows in view stay mounted through the change: rendered
    // for the old offset, the added rows would have taken their place for one commit.
    scrollTo(0);
    const top = screen.getByText("Row 80");
    fireEvent.click(screen.getByText("older"));
    expect(scroller().scrollTop).toBe(800);
    expect(screen.getByText("Row 80")).toBe(top);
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

  describe("put away (display: none: a tab panel, a collapsed section) and back", () => {
    // What the browser reports when the box goes: every item measures 0, then the scroller (its size and its scroll
    // position read 0). When it comes back, the items measure what they are, then the scroller.
    const away = (panel: HTMLElement, hidden: boolean, size: (i: number) => number = () => 40) => {
      act(() => {
        panel.hidden = hidden;
      });
      measure(Object.fromEntries(shown().map((i) => [i, hidden ? 0 : size(i)])));
      resize();
    };

    it("keeps its place: the sizes measured, the range, the scroll position", () => {
      render(
        <div data-testid="panel">
          <VirtualList items={rows(1000)} getKey={getKey} estimateSize={40}>{(r) => r.text}</VirtualList>
        </div>,
      );
      scrollTo(4000);
      measure({ 97: 100, 102: 80 });
      expect(scroller().scrollTop).toBe(4060);
      const range = shown(), after = list().style.paddingBlockEnd;
      const panel = screen.getByTestId("panel");
      away(panel, true);
      // Nothing taken from the 0s: the same items, laid out as before.
      expect(shown()).toEqual(range);
      expect(list().style.paddingBlockStart).toBe(`${96 * 40}px`);
      expect(list().style.paddingBlockEnd).toBe(after);
      away(panel, false, (i) => (i === 97 ? 100 : i === 102 ? 80 : 40));
      expect(scroller().scrollTop).toBe(4060);
      expect(shown()).toEqual(range);
      expect(list().style.paddingBlockEnd).toBe(after);
      // And it scrolls on from there as before.
      scrollTo(4100);
      expect(shown()[0]).toBe(97);
    });

    it("following the end, items that come meanwhile are followed: back at the new end", () => {
      function Log() {
        const [items, setItems] = useState(() => rows(30));
        return (
          <>
            <button onClick={() => setItems((all) => [...all, ...rows(5, all.length)])}>more</button>
            <div data-testid="panel">
              <VirtualList items={items} getKey={getKey} estimateSize={40} initialAlign="end" follow="end">{(r) => r.text}</VirtualList>
            </div>
          </>
        );
      }
      render(<Log />);
      expect(scroller().scrollTop).toBe(30 * 40 - 200);
      const panel = screen.getByTestId("panel");
      away(panel, true);
      fireEvent.click(screen.getByText("more"));
      expect(screen.getByText("Row 34")).toBeInTheDocument();
      away(panel, false);
      expect(scroller().scrollTop).toBe(35 * 40 - 200);
      // Still following.
      fireEvent.click(screen.getByText("more"));
      expect(scroller().scrollTop).toBe(40 * 40 - 200);
    });

    it("mounted put away (a tab not shown yet), it starts at the end once shown", () => {
      render(
        <div data-testid="panel" hidden>
          <VirtualList items={rows(50)} getKey={getKey} estimateSize={40} initialAlign="end">{(r) => r.text}</VirtualList>
        </div>,
      );
      away(screen.getByTestId("panel"), false);
      expect(scroller().scrollTop).toBe(50 * 40 - 200);
      expect(shown().at(-1)).toBe(49);
      expect(shown()[0]).toBeLessThanOrEqual(45);
    });

    it("the scroller can come back before its items report", () => {
      render(
        <div data-testid="panel">
          <VirtualList items={rows(1000)} getKey={getKey} estimateSize={40}>{(r) => r.text}</VirtualList>
        </div>,
      );
      scrollTo(4000);
      const range = shown();
      const panel = screen.getByTestId("panel");
      away(panel, true);
      act(() => {
        panel.hidden = false;
      });
      resize();
      expect(scroller().scrollTop).toBe(4000);
      expect(shown()).toEqual(range);
    });
  });

  describe("while the user scrolls (a wheel, a touch and its momentum)", () => {
    // Sizes the test has measured (by index), the estimate for the rest: where an item is on screen, from the scroll
    // position, the list's leading padding and the rendered items before it.
    let sizes: Record<number, number> = {};
    const grow = (s: Record<number, number>) => {
      sizes = { ...sizes, ...s };
      measure(s);
    };
    const onScreen = (index: number, est = 40) => {
      let y = -scroller().scrollTop + parseFloat(list().style.paddingBlockStart);
      for (const el of document.querySelectorAll<HTMLElement>(".virtual-list-item:not([data-kept])")) {
        const i = Number(el.dataset.index);
        if (i === index) return y;
        y += sizes[i] ?? est;
      }
      throw new Error(`${index} isn't rendered`);
    };
    /** Counts writes to the scroller's scrollTop (the scroll events the browser sends are set by `roll`, not counted). */
    let writes = 0;
    const counted = () => {
      const el = scroller(), desc = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop")!;
      Object.defineProperty(el, "scrollTop", {
        configurable: true,
        get: () => desc.get!.call(el),
        set: (v: number) => {
          writes++;
          desc.set!.call(el, v);
        },
      });
    };
    /** The browser's animation moves the scroll position (not a write of the list's) and sends a scroll event. */
    const roll = (top: number) =>
      act(() => {
        Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop")!.set!.call(scroller(), top);
        fireEvent.scroll(scroller());
      });
    const scrollEnd = () => act(() => void scroller().dispatchEvent(new Event("scrollend")));
    beforeEach(() => {
      sizes = {};
      writes = 0;
    });
    afterEach(() => vi.useRealTimers());

    it("holds a correction for items above the view without writing the scroll position, and writes it once when the scroll stops", () => {
      render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40}>{(r) => r.text}</VirtualList>);
      scrollTo(4000);
      counted();
      fireEvent.wheel(scroller(), { deltaY: -2000 });
      // The animation goes up; rows that come into the range above the view turn out taller.
      roll(3900);
      const top = onScreen(97);
      grow({ 94: 100, 95: 70 });
      expect(writes).toBe(0);
      expect(scroller().scrollTop).toBe(3900);
      // What is in view stays: the leading spacer gave up the 90px.
      expect(Math.abs(onScreen(97) - top)).toBeLessThanOrEqual(1);
      expect(list().style.paddingBlockStart).toBe(`${93 * 40 - 90}px`);
      roll(3800);
      const at = onScreen(96);
      grow({ 91: 60 });
      expect(writes).toBe(0);
      expect(Math.abs(onScreen(96) - at)).toBeLessThanOrEqual(1);
      // It stops: all of it at once, and the spacer is whole again. The row in view didn't move.
      scrollEnd();
      expect(writes).toBe(1);
      expect(scroller().scrollTop).toBe(3800 + 110);
      // Row 95 at the top (3880 in the whole), the range from row 91 (3640: nothing measured before it).
      expect(shown()[0]).toBe(91);
      expect(list().style.paddingBlockStart).toBe(`${91 * 40}px`);
      expect(Math.abs(onScreen(96) - at)).toBeLessThanOrEqual(1);
      // Not scrolling any more: corrected at once, as before.
      grow({ 93: 80 });
      expect(writes).toBe(2);
      expect(Math.abs(onScreen(96) - at)).toBeLessThanOrEqual(1);
    });

    it("without a scrollend, lets it go after a moment without scroll events; a finger on the list holds it until lifted", () => {
      vi.useFakeTimers();
      render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40}>{(r) => r.text}</VirtualList>);
      scrollTo(4000);
      counted();
      fireEvent.wheel(scroller(), { deltaY: -400 });
      roll(3900);
      grow({ 94: 100 });
      act(() => void vi.advanceTimersByTime(100));
      expect(writes).toBe(0);
      act(() => void vi.advanceTimersByTime(1000));
      expect(writes).toBe(1);
      expect(scroller().scrollTop).toBe(3960);
      // A touch: held while the finger is down, however long it stays still, and through the momentum after it.
      fireEvent.touchStart(scroller());
      roll(3800);
      const at = onScreen(95);
      grow({ 92: 90 });
      act(() => void vi.advanceTimersByTime(5000));
      expect(writes).toBe(1);
      fireEvent.touchEnd(scroller());
      roll(3700);
      expect(writes).toBe(1);
      scrollEnd();
      expect(writes).toBe(2);
      expect(scroller().scrollTop).toBe(3750);
      expect(Math.abs(onScreen(95) - (at + 100))).toBeLessThanOrEqual(1);
    });

    it("lets it go at once where it can't wait: near the start, and at the very end", () => {
      render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40}>{(r) => r.text}</VirtualList>);
      scrollTo(400);
      counted();
      fireEvent.wheel(scroller(), { deltaY: -400 });
      // 180px grown above the view: the 240px spacer above the range (rows 0–5) can take it.
      grow({ 6: 100, 7: 100, 8: 100 });
      expect(writes).toBe(0);
      expect(list().style.paddingBlockStart).toBe("60px");
      // Further up, the range starts at row 3 (120px above it): the rows above would have to start above the list.
      // Written at once (the view moved the 200px scrolled, no more), and the first row can be reached.
      const at = onScreen(7);
      roll(200);
      expect(writes).toBe(1);
      expect(scroller().scrollTop).toBe(380);
      expect(list().style.paddingBlockStart).toBe("120px");
      expect(Math.abs(onScreen(7) - (at + 200))).toBeLessThanOrEqual(1);
      scrollEnd();

      // Shrunk: the space it leaves above the first row would come into view near the top.
      fireEvent.wheel(scroller(), { deltaY: -400 });
      roll(800);
      // Rows 11–13 (above the view at 800) are 20px shorter each: 60px held, the spacer 60px longer.
      grow({ 11: 20, 12: 20, 13: 20 });
      expect(writes).toBe(1);
      expect(list().style.paddingBlockStart).toBe(`${(11 * 40 + 180) + 60}px`);
      // 60px of space above the first row now: still out of view at 100, in view (and written) at 70.
      roll(100);
      expect(writes).toBe(1);
      roll(70);
      expect(writes).toBe(2);
      expect(scroller().scrollTop).toBe(10);
      expect(list().style.paddingBlockStart).toBe("0px");
      scrollEnd();

      // At the very end (the scroll can't go on): at once, and the end stays in view.
      act(() => {
        scroller().scrollTop = 30000;
        fireEvent.scroll(scroller());
      });
      writes = 0;
      fireEvent.wheel(scroller(), { deltaY: 9000 });
      roll(39000);
      grow({ 970: 100 });
      expect(writes).toBe(0);
      // The end as laid out now: 40000, +180 and -60 measured before, +60 held (and laid out 60px before), less the view.
      const end = 1000 * 40 + 180 - 60 + 60 - 60 - 200;
      roll(end);
      expect(writes).toBe(1);
      expect(scroller().scrollTop).toBe(end + 60);
    });

    it("a key, or a scroll asked for, lets it go first", () => {
      const handle = createRef<VirtualListHandle>();
      render(<VirtualList items={rows(1000)} getKey={getKey} estimateSize={40} handleRef={handle}>{(r) => r.text}</VirtualList>);
      scrollTo(4000);
      fireEvent.wheel(scroller(), { deltaY: -400 });
      roll(3900);
      grow({ 94: 100 });
      expect(scroller().scrollTop).toBe(3900);
      fireEvent.keyDown(scroller(), { key: "ArrowUp" });
      expect(scroller().scrollTop).toBe(3960);
      // Keys are corrected at once.
      grow({ 93: 100 });
      expect(scroller().scrollTop).toBe(4020);
      fireEvent.wheel(scroller(), { deltaY: -400 });
      roll(3900);
      grow({ 92: 100 });
      expect(scroller().scrollTop).toBe(3900);
      // Measured offsets: row 200 at 200 × 40 + 180.
      act(() => handle.current!.scrollToIndex(200, { align: "start" }));
      expect(scroller().scrollTop).toBe(200 * 40 + 180);
      expect(list().style.paddingBlockStart).toBe(`${196 * 40 + 180}px`);
    });

    it("older items added before while a correction is held: the row read stays, then the held part goes when the scroll stops", () => {
      function Chat() {
        const [items, setItems] = useState(() => rows(50, 100));
        return (
          <>
            <button onClick={() => setItems((all) => [...rows(20, Number(all[0]!.id.slice(1)) - 20), ...all])}>older</button>
            <VirtualList items={items} getKey={getKey} estimateSize={40} initialAlign="end">{(r) => r.text}</VirtualList>
          </>
        );
      }
      render(<Chat />);
      scrollTo(1000);
      fireEvent.wheel(scroller(), { deltaY: -400 });
      roll(900);
      grow({ 19: 100 });
      expect(scroller().scrollTop).toBe(900);
      const at = onScreen(23);
      fireEvent.click(screen.getByText("older"));
      // Anchored at once (20 × 40 above), the 60px still held.
      expect(scroller().scrollTop).toBe(900 + 800);
      sizes = { 39: 100 };
      expect(Math.abs(onScreen(43) - at)).toBeLessThanOrEqual(1);
      scrollEnd();
      expect(scroller().scrollTop).toBe(900 + 800 + 60);
      expect(Math.abs(onScreen(43) - at)).toBeLessThanOrEqual(1);
    });

    it("in a row: the inline-start spacer holds it", () => {
      render(<VirtualList items={rows(100)} getKey={getKey} estimateSize={100} horizontal>{(r) => r.text}</VirtualList>);
      act(() => {
        scroller().scrollLeft = 5000;
        fireEvent.scroll(scroller());
      });
      fireEvent.wheel(scroller(), { deltaX: -400 });
      measure({ 47: 150 });
      expect(scroller().scrollLeft).toBe(5000);
      expect(list().style.paddingInlineStart).toBe(`${46 * 100 - 50}px`);
      scrollEnd();
      expect(scroller().scrollLeft).toBe(5050);
      expect(list().style.paddingInlineStart).toBe(`${46 * 100}px`);
    });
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
