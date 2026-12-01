import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { SplitView, useSplitView, useSplitViewNavigation } from ".";

const ITEMS = ["a", "b", "c"];

function Harness({ dirty: dirtyProp = false, onRequestClose, onDiscard, onSizeChange, onSizeCommit, shortcuts }: { dirty?: boolean; onRequestClose?: () => boolean | void; onDiscard?: () => void; onSizeChange?: (n: number) => void; onSizeCommit?: (n: number) => void; shortcuts?: boolean }) {
  const [current, setCurrent] = useState<string | null>(null);
  const [dirty, setDirty] = useState(dirtyProp);
  const nav = useSplitViewNavigation(ITEMS, current, setCurrent);
  return (
    <SplitView
      open={current !== null}
      onOpenChange={(o) => !o && setCurrent(null)}
      dirty={dirty}
      onRequestClose={onRequestClose}
      onDiscard={() => {
        setDirty(false);
        onDiscard?.();
      }}
      onSizeChange={onSizeChange}
      onSizeCommit={onSizeCommit}
      shortcuts={shortcuts}
      defaultSize={500}
      navigation={nav}
    >
      <SplitView.List>
        {ITEMS.map((id) => (
          <button key={id} aria-current={id === current || undefined} onClick={() => nav.go(id)}>
            항목 {id}
          </button>
        ))}
      </SplitView.List>
      <SplitView.Pane>
        {current && (
          <>
            <SplitView.PaneHeader title={`상세 ${current}`} />
            <SplitView.PaneBody>
              <input aria-label="메모" onChange={() => setDirty(true)} />
            </SplitView.PaneBody>
            <SplitView.PaneFooter>
              <button>저장</button>
            </SplitView.PaneFooter>
          </>
        )}
      </SplitView.Pane>
    </SplitView>
  );
}

const pane = () => screen.getByRole("region", { name: /상세/ });

describe("SplitView", () => {
  it("opens on an item, names the pane by its title and moves focus into it", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    expect(container.querySelector(".splitview")).toHaveAttribute("data-state", "closed");
    await user.click(screen.getByRole("button", { name: "항목 b" }));
    expect(container.querySelector(".splitview")).toHaveAttribute("data-state", "open");
    expect(pane()).toHaveAccessibleName("상세 b");
    expect(pane()).toHaveFocus();
  });

  it("Escape closes and focus returns to the current item", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    await user.keyboard("j");
    expect(pane()).toHaveAccessibleName("상세 b");
    await user.keyboard("{Escape}");
    expect(container.querySelector(".splitview")).toHaveAttribute("data-state", "closed");
    // The item that was open at close (b), not the one first clicked (a).
    expect(screen.getByRole("button", { name: "항목 b" })).toHaveFocus();
  });

  it("J / K and the header arrows move; the ends disable the arrows; J is ignored while typing", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    expect(screen.getByRole("button", { name: "이전 항목" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "다음 항목" }));
    expect(pane()).toHaveAccessibleName("상세 b");
    await user.keyboard("j");
    expect(pane()).toHaveAccessibleName("상세 c");
    expect(screen.getByRole("button", { name: "다음 항목" })).toBeDisabled();
    await user.keyboard("k");
    expect(pane()).toHaveAccessibleName("상세 b");
    await user.type(screen.getByRole("textbox", { name: "메모" }), "j");
    expect(pane()).toHaveAccessibleName("상세 b");
  });

  it("J / K work on a Hangul layout too (the key types ㅓ / ㅏ: the physical key counts)", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    fireEvent.keyDown(pane(), { key: "ㅓ", code: "KeyJ" });
    expect(pane()).toHaveAccessibleName("상세 b");
    fireEvent.keyDown(pane(), { key: "ㅏ", code: "KeyK" });
    expect(pane()).toHaveAccessibleName("상세 a");
    // Another Latin layout: the letter typed counts, not the key it sits on.
    fireEvent.keyDown(pane(), { key: "n", code: "KeyJ" });
    expect(pane()).toHaveAccessibleName("상세 a");
  });

  it("with unsaved changes a close asks in the footer; asking again shakes; keep editing restores focus", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    const field = screen.getByRole("textbox", { name: "메모" });
    await user.type(field, "x");
    await user.click(screen.getByRole("button", { name: "닫기" }));
    expect(container.querySelector(".splitview")).toHaveAttribute("data-state", "open");
    expect(screen.getByRole("alert")).toHaveTextContent("버리고 닫을까요");
    expect(screen.getByRole("button", { name: "계속 편집" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "닫기" }));
    expect(container.querySelector(".splitview-footer")).toHaveClass("splitview-shake");
    await user.click(screen.getByRole("button", { name: "계속 편집" }));
    expect(screen.queryByRole("button", { name: "계속 편집" })).toBeNull();
    // Back to where the attempt came from (the close button here).
    expect(screen.getByRole("button", { name: "닫기" })).toHaveFocus();
  });

  it("Escape while asking keeps editing; discard runs the pending close", async () => {
    const user = userEvent.setup();
    const onDiscard = vi.fn();
    const { container } = render(<Harness onDiscard={onDiscard} />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    await user.type(screen.getByRole("textbox", { name: "메모" }), "x");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "계속 편집" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "계속 편집" })).toBeNull();
    expect(screen.getByRole("textbox", { name: "메모" })).toHaveFocus();
    expect(container.querySelector(".splitview")).toHaveAttribute("data-state", "open");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "버리고 닫기" }));
    expect(onDiscard).toHaveBeenCalledOnce();
    expect(container.querySelector(".splitview")).toHaveAttribute("data-state", "closed");
  });

  it("a row click while dirty asks before moving, and discard moves", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    await user.type(screen.getByRole("textbox", { name: "메모" }), "x");
    await user.click(screen.getByRole("button", { name: "항목 c" }));
    expect(pane()).toHaveAccessibleName("상세 a");
    expect(screen.getByRole("alert")).toHaveTextContent("다른 항목으로");
    await user.click(screen.getByRole("button", { name: "버리고 이동" }));
    expect(pane()).toHaveAccessibleName("상세 c");
    expect(pane()).toHaveFocus(); // the move came from the list: into the new item's pane
  });

  it("discarding a move from the pane gives focus back to where it was (not the answer, which hides)", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    await user.type(screen.getByRole("textbox", { name: "메모" }), "x");
    await user.click(screen.getByRole("button", { name: "다음 항목" }));
    await user.keyboard("{Tab}{Enter}");
    expect(pane()).toHaveAccessibleName("상세 b");
    expect(screen.getByRole("button", { name: "다음 항목" })).toHaveFocus();
  });

  it("onRequestClose returning false refuses the close", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness onRequestClose={() => false} />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    await user.keyboard("{Escape}");
    expect(container.querySelector(".splitview")).toHaveAttribute("data-state", "open");
  });

  it("the handle is a separator with values; arrows, Shift, Home / End and double-click resize", async () => {
    const user = userEvent.setup();
    const onSizeChange = vi.fn();
    render(<Harness onSizeChange={onSizeChange} />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    const sep = screen.getByRole("separator", { name: "상세 칸 너비" });
    expect(sep).toHaveAttribute("aria-valuenow", "500");
    expect(sep).toHaveAttribute("aria-valuemin", "380");
    act(() => sep.focus());
    await user.keyboard("{ArrowLeft}");
    expect(sep).toHaveAttribute("aria-valuenow", "524");
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(sep).toHaveAttribute("aria-valuenow", "428");
    expect(sep).toHaveAttribute("aria-valuetext", "428px");
    // APG: Home → the minimum, End → the maximum (none here: jsdom has no layout, so End leaves it).
    await user.keyboard("{Home}");
    expect(sep).toHaveAttribute("aria-valuenow", "380");
    expect(onSizeChange).toHaveBeenLastCalledWith(380);
    await user.keyboard("{End}");
    expect(sep).toHaveAttribute("aria-valuenow", "380");
    fireEvent.doubleClick(sep);
    expect(sep).toHaveAttribute("aria-valuenow", "500");
  });

  it("right to left: the pane is on the left, so → widens it and ← narrows it", async () => {
    const user = userEvent.setup();
    render(<div dir="rtl"><Harness /></div>);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    const sep = screen.getByRole("separator", { name: "상세 칸 너비" });
    act(() => sep.focus());
    await user.keyboard("{ArrowRight}");
    expect(sep).toHaveAttribute("aria-valuenow", "524");
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(sep).toHaveAttribute("aria-valuenow", "476");
  });

  it("onSizeCommit reports once per resize: a held key when it comes up, a drag when it ends, a reset", async () => {
    const user = userEvent.setup();
    const onSizeChange = vi.fn(), onSizeCommit = vi.fn();
    render(<Harness onSizeChange={onSizeChange} onSizeCommit={onSizeCommit} />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    const sep = screen.getByRole("separator", { name: "상세 칸 너비" });
    act(() => sep.focus());
    // A held key repeats keydown, then comes up once.
    fireEvent.keyDown(sep, { key: "ArrowLeft" });
    fireEvent.keyDown(sep, { key: "ArrowLeft" });
    fireEvent.keyDown(sep, { key: "ArrowLeft" });
    expect(onSizeChange).toHaveBeenCalledTimes(3);
    expect(onSizeCommit).not.toHaveBeenCalled();
    fireEvent.keyUp(sep, { key: "ArrowLeft" });
    expect(onSizeCommit).toHaveBeenCalledTimes(1);
    expect(onSizeCommit).toHaveBeenLastCalledWith(572);
    // A key that changes nothing commits nothing.
    fireEvent.keyDown(sep, { key: "End" });
    fireEvent.keyUp(sep, { key: "End" });
    expect(onSizeCommit).toHaveBeenCalledTimes(1);
    // A drag (jsdom has no layout: any move lands on the minimum).
    fireEvent.pointerDown(sep, { button: 0, clientX: 200, pointerId: 1 });
    fireEvent.pointerMove(sep, { clientX: 150, pointerId: 1 });
    fireEvent.pointerMove(sep, { clientX: 100, pointerId: 1 });
    expect(onSizeCommit).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(sep, { pointerId: 1 });
    expect(onSizeCommit).toHaveBeenCalledTimes(2);
    expect(onSizeCommit).toHaveBeenLastCalledWith(380);
    fireEvent.doubleClick(sep);
    expect(onSizeCommit).toHaveBeenCalledTimes(3);
    expect(onSizeCommit).toHaveBeenLastCalledWith(500);
  });

  it("shortcuts={false} turns J / K off; Escape still closes", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness shortcuts={false} />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    await user.keyboard("j");
    expect(pane()).toHaveAccessibleName("상세 a");
    await user.keyboard("{Escape}");
    expect(container.querySelector(".splitview")).toHaveAttribute("data-state", "closed");
  });

  it("the discard question names the group of its two answers", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "항목 a" }));
    await user.type(screen.getByRole("textbox", { name: "메모" }), "x");
    await user.click(screen.getByRole("button", { name: "닫기" }));
    const group = screen.getByRole("group", { name: /버리고 닫을까요/ });
    expect(group).toContainElement(screen.getByRole("button", { name: "계속 편집" }));
    expect(group).toContainElement(screen.getByRole("button", { name: "버리고 닫기" }));
  });

  it("renders without matchMedia (a test environment without the polyfill)", () => {
    const mm = window.matchMedia;
    // @ts-expect-error: removed on purpose
    delete window.matchMedia;
    try {
      const { container } = render(<Harness />);
      expect(container.querySelector(".splitview")).toHaveAttribute("data-state", "closed");
    } finally {
      window.matchMedia = mm;
    }
  });

  it("without a current item, focus returns to the opener", async () => {
    const user = userEvent.setup();
    function Plain() {
      const [open, setOpen] = useState(false);
      return (
        <SplitView open={open} onOpenChange={setOpen}>
          <SplitView.List><button onClick={() => setOpen(true)}>열기</button></SplitView.List>
          <SplitView.Pane><SplitView.PaneHeader title="상세" /></SplitView.Pane>
        </SplitView>
      );
    }
    render(<Plain />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    expect(screen.getByRole("region", { name: "상세" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "열기" })).toHaveFocus();
  });
});

describe("SplitView list scrolling and the footer space", () => {
  const LONG = Array.from({ length: 30 }, (_, i) => `i${i}`);
  function Long({ listScrolls }: { listScrolls: boolean }) {
    const [current, setCurrent] = useState<string | null>(null);
    const rows = LONG.map((id) => <button key={id} aria-current={id === current || undefined} onClick={() => setCurrent(id)}>{id}</button>);
    return (
      <SplitView open={current !== null} onOpenChange={(o) => !o && setCurrent(null)}>
        {listScrolls ? (
          <SplitView.List data-testid="scroller" style={{ overflowY: "auto" }}>{rows}</SplitView.List>
        ) : (
          <SplitView.List><div data-testid="scroller" style={{ overflowY: "auto" }}>{rows}</div></SplitView.List>
        )}
        <SplitView.Pane>{current && <SplitView.PaneHeader title={current} />}</SplitView.Pane>
      </SplitView>
    );
  }
  for (const listScrolls of [false, true]) {
    it(`scrolls the current item into view (the scroller ${listScrolls ? "is SplitView.List" : "is inside SplitView.List"})`, async () => {
      const user = userEvent.setup();
      render(<Long listScrolls={listScrolls} />);
      const scroller = screen.getByTestId("scroller");
      Object.defineProperty(scroller, "scrollHeight", { value: 2000 });
      Object.defineProperty(scroller, "clientHeight", { value: 400 });
      const scrollTo = vi.fn();
      (scroller as unknown as { scrollTo: unknown }).scrollTo = scrollTo;
      const spy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const top = this === scroller ? 0 : this.textContent === "i25" ? 1000 : 0;
        return { x: 0, y: top, top, left: 0, right: 100, bottom: top + (this === scroller ? 400 : 32), width: 100, height: 32, toJSON() {} } as DOMRect;
      });
      await user.click(screen.getByRole("button", { name: "i25" }));
      expect(scrollTo).toHaveBeenCalledWith({ top: 1000 + 32 - 400 + 8, behavior: "smooth" });
      spy.mockRestore();
    });
  }

  it("keeps --splitview-footer-space while a footer stays open (pane content keyed by item)", () => {
    vi.useFakeTimers();
    // The pane reaches the viewport bottom; the footer's top is 60px above it.
    const spy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = this.classList.contains("splitview-footer") ? innerHeight - 60 : 0;
      return { x: 0, y: top, top, left: 0, right: 100, bottom: innerHeight, width: 100, height: 0, toJSON() {} } as DOMRect;
    });
    function Detail({ id }: { id: string }) {
      return (
        <>
          <SplitView.PaneHeader title={id} />
          <SplitView.PaneFooter><button>저장</button></SplitView.PaneFooter>
        </>
      );
    }
    const App = ({ current, open = true }: { current: string; open?: boolean }) => (
      <SplitView open={open} onOpenChange={() => {}}>
        <SplitView.List><button aria-current>{current}</button></SplitView.List>
        <SplitView.Pane><Detail key={current} id={current} /></SplitView.Pane>
      </SplitView>
    );
    const root = document.documentElement.style;
    try {
      const { rerender } = render(<App current="a" />);
      expect(root.getPropertyValue("--splitview-footer-space")).toBe("60px");
      rerender(<App current="b" />);
      act(() => vi.advanceTimersByTime(1000));
      expect(root.getPropertyValue("--splitview-footer-space")).toBe("60px");
      rerender(<App current="b" open={false} />);
      act(() => vi.advanceTimersByTime(1000));
      expect(root.getPropertyValue("--splitview-footer-space")).toBe("");
    } finally {
      spy.mockRestore();
      vi.useRealTimers();
    }
  });
});

describe("SplitView refs, ids and handlers", () => {
  it("every part takes a ref; the pane keeps a user id (the handle follows it), its role, focus target and swipe", async () => {
    const user = userEvent.setup();
    const refs = { root: createRef<HTMLDivElement>(), list: createRef<HTMLDivElement>(), pane: createRef<HTMLElement>(), footer: createRef<HTMLElement>() };
    const down = vi.fn();
    function Refs() {
      const [open, setOpen] = useState(false);
      return (
        <SplitView ref={refs.root} open={open} onOpenChange={setOpen} defaultSize={500}>
          <SplitView.List ref={refs.list}><button onClick={() => setOpen(true)}>열기</button></SplitView.List>
          <SplitView.Pane ref={refs.pane} id="detail" tabIndex={0} onPointerDown={down}>
            <SplitView.PaneHeader title="상세" />
            <SplitView.PaneFooter ref={refs.footer}><button>저장</button></SplitView.PaneFooter>
          </SplitView.Pane>
        </SplitView>
      );
    }
    render(<Refs />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    expect(refs.root.current).toHaveClass("splitview");
    expect(refs.list.current).toHaveClass("splitview-list");
    expect(refs.footer.current).toHaveClass("splitview-footer");
    const p = screen.getByRole("region", { name: "상세" });
    expect(refs.pane.current).toBe(p);
    expect(p).toHaveAttribute("id", "detail");
    expect(p).toHaveAttribute("tabindex", "-1");
    expect(p).toHaveFocus();
    expect(screen.getByRole("separator")).toHaveAttribute("aria-controls", "detail");
    fireEvent.pointerDown(p);
    expect(down).toHaveBeenCalledOnce();
    // The internal refs still work: Escape closes through the root, focus returns through the list.
    await user.keyboard("{Escape}");
    expect(refs.root.current).toHaveAttribute("data-state", "closed");
    expect(screen.getByRole("button", { name: "열기" })).toHaveFocus();
  });

  it('sheet="never" stays side by side at a phone width: no modal sheet, the list stays usable', () => {
    const mm = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes("max-width"), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      const ui = (sheet?: "auto" | "never") => (
        <SplitView open sheet={sheet} data-testid="sv">
          <SplitView.List data-testid="list"><button>항목</button></SplitView.List>
          <SplitView.Pane aria-label="상세"><p>내용</p></SplitView.Pane>
        </SplitView>
      );
      const { rerender } = render(ui());
      expect(screen.getByRole("dialog", { name: "상세" })).toHaveAttribute("aria-modal", "true");
      expect(screen.getByTestId("list")).toHaveAttribute("inert");
      expect(screen.getByTestId("sv")).not.toHaveAttribute("data-sheet");
      rerender(ui("never"));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByRole("region", { name: "상세" })).not.toHaveAttribute("aria-modal");
      expect(screen.getByTestId("list")).not.toHaveAttribute("inert");
      expect(screen.getByTestId("sv")).toHaveAttribute("data-sheet", "never");
    } finally {
      window.matchMedia = mm;
    }
  });

  it("the list keeps 320px of a wide frame, but 40% of a narrow one, where minSize gives way too", () => {
    let width = 1200;
    const cw = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("splitview") ? width : 0;
    });
    try {
      const ui = (minSize?: number) => (
        <SplitView open sheet="never" minSize={minSize} defaultSize={700} data-testid="sv">
          <SplitView.List><button>항목</button></SplitView.List>
          <SplitView.Pane aria-label="상세"><p>내용</p></SplitView.Pane>
        </SplitView>
      );
      const sep = () => screen.getByRole("separator");
      const w = () => screen.getByTestId("sv").style.getPropertyValue("--splitview-w");
      // 1200px: the list keeps 320, so the pane is at most 880 (700 fits); the minimum is minSize.
      let view = render(ui());
      expect(sep()).toHaveAttribute("aria-valuemax", "880");
      expect(sep()).toHaveAttribute("aria-valuemin", "380");
      expect(w()).toBe("700px");
      view.unmount();
      // 600px: the list keeps 40% (240), the pane up to 360; the 380 minimum gives way to it.
      width = 600;
      view = render(ui());
      expect(sep()).toHaveAttribute("aria-valuemax", "360");
      expect(sep()).toHaveAttribute("aria-valuemin", "360");
      expect(w()).toBe("360px");
      view.unmount();
      // A smaller minSize stays the minimum where it fits.
      render(ui(200));
      expect(sep()).toHaveAttribute("aria-valuemin", "200");
      expect(sep()).toHaveAttribute("aria-valuemax", "360");
    } finally {
      cw.mockRestore();
    }
  });

  it("a user role and aria-labelledby on the pane are kept outside the phone sheet", () => {
    render(
      <SplitView open>
        <SplitView.List />
        <SplitView.Pane role="complementary" aria-labelledby="t"><h2 id="t">메모</h2></SplitView.Pane>
      </SplitView>,
    );
    expect(screen.getByRole("complementary", { name: "메모" })).toBeInTheDocument();
  });
});

describe("SplitView uncontrolled", () => {
  function Rows() {
    const { openPane } = useSplitView();
    return <button onClick={openPane}>알림 열기</button>;
  }
  it("defaultOpen starts it open; Escape closes it; useSplitView().openPane opens it again", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { container } = render(
      <SplitView defaultOpen onOpenChange={onOpenChange}>
        <SplitView.List><Rows /></SplitView.List>
        <SplitView.Pane><SplitView.PaneHeader title="알림 상세" /></SplitView.Pane>
      </SplitView>,
    );
    const root = container.querySelector(".splitview")!;
    expect(root).toHaveAttribute("data-state", "open");
    act(() => screen.getByRole("region", { name: "알림 상세" }).focus());
    await user.keyboard("{Escape}");
    expect(root).toHaveAttribute("data-state", "closed");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await user.click(screen.getByRole("button", { name: "알림 열기" }));
    expect(root).toHaveAttribute("data-state", "open");
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });
});

describe("SplitView passthrough on the pane parts", () => {
  it("PaneHeader, PaneBody and Status take a ref, an id and a handler", () => {
    const parts = ["header", "body", "status"] as const;
    const refs = Object.fromEntries(parts.map((p) => [p, createRef<HTMLElement>()])) as Record<(typeof parts)[number], ReturnType<typeof createRef<HTMLElement>>>;
    const onClick = vi.fn();
    const props = (p: (typeof parts)[number]) => ({ ref: refs[p] as never, id: `x-${p}`, onClick: () => onClick(p) });
    render(
      <SplitView open>
        <SplitView.List />
        <SplitView.Pane>
          <SplitView.PaneHeader title="결제 내역" {...props("header")} />
          <SplitView.PaneBody {...props("body")} />
          <SplitView.PaneFooter><SplitView.Status {...props("status")}>저장됨</SplitView.Status></SplitView.PaneFooter>
        </SplitView.Pane>
      </SplitView>,
    );
    for (const p of parts) {
      expect(refs[p].current).toHaveAttribute("id", `x-${p}`);
      onClick.mockClear();
      fireEvent.click(refs[p].current!);
      expect(onClick).toHaveBeenCalledWith(p);
    }
  });
});
