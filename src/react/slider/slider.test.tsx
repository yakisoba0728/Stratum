import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act, createRef, useState } from "react";
import { Field } from "../form/index.js";
import { Slider } from "./index.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

/** jsdom has no layout: give the slider a 200px track at x=0. */
const layout = (el: HTMLElement) => (el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 28, right: 200, bottom: 28, x: 0, y: 0, toJSON() {} }));

describe("Slider", () => {
  it("is a native range input named by its Field, with value text", () => {
    render(<Field label="음량"><Slider defaultValue={40} format={(v) => `${v}%`} /></Field>);
    const s = screen.getByRole("slider", { name: "음량" });
    expect(s).toHaveValue("40");
    expect(s).toHaveAttribute("aria-valuetext", "40%");
  });

  it("steps with arrows, PageUp/PageDown, Shift and Home/End", async () => {
    const change = vi.fn();
    render(<Slider aria-label="밝기" defaultValue={50} onValueChange={change} />);
    const s = screen.getByRole("slider", { name: "밝기" });
    s.focus();
    const user = userEvent.setup();
    await user.keyboard("{ArrowRight}");
    expect(s).toHaveValue("51");
    await user.keyboard("{ArrowDown}");
    expect(s).toHaveValue("50");
    await user.keyboard("{PageUp}");
    expect(s).toHaveValue("60");
    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(s).toHaveValue("50");
    await user.keyboard("{End}");
    expect(s).toHaveValue("100");
    await user.keyboard("{ArrowRight}");
    expect(s).toHaveValue("100");
    await user.keyboard("{Home}");
    expect(s).toHaveValue("0");
    expect(change.mock.calls.map((c) => c[0])).toEqual([51, 50, 60, 50, 100, 0]);
  });

  it("right to left: mirrored, so → lowers the value and a press measures from the right", async () => {
    const change = vi.fn();
    const { container } = render(<div dir="rtl"><Slider aria-label="밝기" defaultValue={50} onValueChange={change} /></div>);
    const s = screen.getByRole("slider", { name: "밝기" });
    s.focus();
    const user = userEvent.setup();
    await user.keyboard("{ArrowRight}");
    expect(s).toHaveValue("49");
    await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowUp}");
    expect(s).toHaveValue("52");
    const root = container.querySelector<HTMLElement>(".slider")!;
    layout(root);
    fireEvent.pointerDown(root, { button: 0, clientX: 150, pointerId: 1 });
    expect(change).toHaveBeenLastCalledWith(25);
    fireEvent.pointerUp(root, { pointerId: 1 });
  });

  it("right to left leaves a vertical slider's keys alone", async () => {
    render(<div dir="rtl"><Slider aria-label="높이" orientation="vertical" defaultValue={50} /></div>);
    const s = screen.getByRole("slider");
    s.focus();
    await userEvent.setup().keyboard("{ArrowRight}");
    expect(s).toHaveValue("51");
  });

  it("keeps decimals on the step grid", async () => {
    render(<Slider aria-label="속도" defaultValue={1} min={0.5} max={2} step={0.25} />);
    const s = screen.getByRole("slider");
    s.focus();
    await userEvent.setup().keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(s).toHaveValue("1.75");
  });

  it("range: two named thumbs that cannot cross, both in the form data", async () => {
    const change = vi.fn();
    const { container } = render(
      <form>
        <Field label="가격"><Slider name="price" defaultValue={[20, 30]} onValueChange={change} /></Field>
      </form>,
    );
    const lo = screen.getByRole("slider", { name: "가격 최솟값" });
    const hi = screen.getByRole("slider", { name: "가격 최댓값" });
    lo.focus();
    const user = userEvent.setup();
    await user.keyboard("{End}");
    expect(lo).toHaveValue("30");
    hi.focus();
    await user.keyboard("{Home}");
    expect(hi).toHaveValue("30");
    await user.keyboard("{PageUp}");
    expect(change).toHaveBeenLastCalledWith([30, 40]);
    expect(new FormData(container.querySelector("form")!).getAll("price")).toEqual(["30", "40"]);
    // Each thumb reports the range it can move in: up to the other thumb (APG multi-thumb).
    expect([lo.getAttribute("min"), lo.getAttribute("max"), hi.getAttribute("min"), hi.getAttribute("max")]).toEqual(["0", "40", "30", "100"]);
  });

  it("the grid is min + k·step with the decimals of both; every step gets a mark, the last one too", async () => {
    const { container } = render(
      <>
        <Slider aria-label="평점" defaultValue={0.5} min={0.5} max={4.5} />
        <Slider aria-label="불투명도" defaultValue={0} max={0.7} step={0.1} marks />
      </>,
    );
    const [rating, opacity] = screen.getAllByRole("slider");
    rating!.focus();
    await userEvent.setup().keyboard("{ArrowRight}");
    expect(rating).toHaveValue("1.5");
    expect(container.querySelectorAll(".slider-mark")).toHaveLength(8);
    opacity!.focus();
    await userEvent.setup().keyboard("{End}");
    expect(opacity).toHaveValue("0.7");
  });

  it("the app's own pointer handlers run as well", () => {
    const seen: string[] = [];
    const log = (e: { type: string }) => seen.push(e.type);
    const ref = createRef<HTMLDivElement>();
    render(<Slider ref={ref} aria-label="음량" onPointerDown={log} onPointerMove={log} onPointerUp={log} onPointerCancel={log} onLostPointerCapture={log} />);
    layout(ref.current!);
    fireEvent.pointerDown(ref.current!, { button: 0, clientX: 50, pointerId: 1 });
    fireEvent.pointerMove(ref.current!, { clientX: 80, pointerId: 1 });
    fireEvent.pointerUp(ref.current!, { pointerId: 1 });
    fireEvent.pointerCancel(ref.current!, { pointerId: 1 });
    fireEvent(ref.current!, new Event("lostpointercapture", { bubbles: true }));
    expect(seen).toEqual(["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture"]);
    expect(screen.getByRole("slider")).toHaveValue("40");
  });

  it("pressing the track moves the nearest thumb there and dragging follows", () => {
    const change = vi.fn();
    const { container } = render(<Slider aria-label="기간" defaultValue={[20, 80]} onValueChange={change} />);
    const root = container.querySelector<HTMLElement>(".slider")!;
    layout(root);
    fireEvent.pointerDown(root, { button: 0, clientX: 140, pointerId: 1 });
    expect(change).toHaveBeenLastCalledWith([20, 70]);
    expect(screen.getByRole("slider", { name: "기간 최댓값" })).toHaveFocus();
    expect(root.querySelector('.slider-thumb[data-index="1"]')).toHaveAttribute("data-active");
    fireEvent.pointerMove(root, { clientX: 20, pointerId: 1 });
    expect(change).toHaveBeenLastCalledWith([20, 20]); // stops at the other thumb
    expect(root).toHaveAttribute("data-dragging");
    fireEvent.pointerUp(root, { pointerId: 1 });
    expect(root).not.toHaveAttribute("data-dragging");
    expect(root.querySelector("[data-active]")).toBeNull();
  });

  it("two thumbs on one value: the first move picks which one comes along", () => {
    const change = vi.fn();
    const { container } = render(<Slider aria-label="기간" defaultValue={[50, 50]} onValueChange={change} />);
    const root = container.querySelector<HTMLElement>(".slider")!;
    layout(root);
    const thumb = root.querySelector<HTMLElement>('.slider-thumb[data-index="0"]')!;
    thumb.getBoundingClientRect = () => ({ left: 92, width: 16 }) as DOMRect;
    fireEvent.pointerDown(thumb, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(root, { clientX: 140, pointerId: 1 });
    expect(change).toHaveBeenLastCalledWith([50, 70]);
    expect(screen.getByRole("slider", { name: "기간 최댓값" })).toHaveFocus();
  });

  it("onValueCommit: once per pointer release (if it moved) and per keyboard step", async () => {
    const commit = vi.fn();
    const change = vi.fn();
    const { container } = render(<Slider aria-label="음량" defaultValue={40} onValueChange={change} onValueCommit={commit} />);
    const root = container.querySelector<HTMLElement>(".slider")!;
    layout(root);
    fireEvent.pointerDown(root, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(root, { clientX: 120, pointerId: 1 });
    fireEvent.pointerMove(root, { clientX: 140, pointerId: 1 });
    expect(commit).not.toHaveBeenCalled();
    fireEvent.pointerUp(root, { pointerId: 1 });
    fireEvent(root, new Event("lostpointercapture", { bubbles: true })); // follows pointerup in browsers
    expect(commit.mock.calls).toEqual([[70]]);
    expect(change).toHaveBeenLastCalledWith(70);
    // Pressing a thumb and letting go without moving changes nothing: no commit.
    const thumb = root.querySelector<HTMLElement>(".slider-thumb")!;
    thumb.getBoundingClientRect = () => ({ left: 132, width: 16 }) as DOMRect;
    fireEvent.pointerDown(thumb, { button: 0, clientX: 140, pointerId: 1 });
    fireEvent.pointerUp(root, { pointerId: 1 });
    expect(commit).toHaveBeenCalledTimes(1);
    const s = screen.getByRole("slider");
    s.focus();
    await userEvent.setup().keyboard("{ArrowRight}{ArrowRight}{End}{End}");
    expect(commit.mock.calls.map((c) => c[0])).toEqual([70, 71, 72, 100]); // End at the max changes nothing
    fireEvent.change(s, { target: { value: "30" } }); // assistive technology sets the value
    expect(commit).toHaveBeenLastCalledWith(30);
  });

  it("vertical: aria-orientation, ↑/↓, and the pointer measured up from the bottom", async () => {
    const commit = vi.fn();
    const { container } = render(<Slider aria-label="높이" orientation="vertical" defaultValue={[20, 60]} onValueCommit={commit} />);
    const root = container.querySelector<HTMLElement>(".slider")!;
    expect(root).toHaveAttribute("data-orientation", "vertical");
    const [lo, hi] = screen.getAllByRole("slider");
    expect(lo).toHaveAttribute("aria-orientation", "vertical");
    hi!.focus();
    await userEvent.setup().keyboard("{ArrowUp}{ArrowUp}{ArrowDown}");
    expect(hi).toHaveValue("61");
    root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 28, height: 200, right: 28, bottom: 200, x: 0, y: 0, toJSON() {} });
    fireEvent.pointerDown(root, { button: 0, clientX: 14, clientY: 180, pointerId: 1 }); // 10%: nearer the low thumb
    fireEvent.pointerMove(root, { clientX: 14, clientY: 150, pointerId: 1 });
    fireEvent.pointerUp(root, { pointerId: 1 });
    expect(lo).toHaveValue("25");
    expect(commit).toHaveBeenLastCalledWith([25, 61]);
  });

  it("a form reset brings back the first value (uncontrolled and controlled)", async () => {
    const change = vi.fn();
    const Controlled = () => {
      const [v, setV] = useState(30);
      return <Slider aria-label="밝기" name="b" value={v} onValueChange={(n) => { change(n); setV(n); }} />;
    };
    const { container } = render(<form><Slider aria-label="음량" name="a" defaultValue={[10, 40]} /><Controlled /></form>);
    const form = container.querySelector("form")!;
    const [a0, , b] = screen.getAllByRole("slider");
    a0!.focus();
    await userEvent.setup().keyboard("{End}");
    b!.focus();
    await userEvent.setup().keyboard("{Home}");
    expect(new FormData(form).getAll("a")).toEqual(["40", "40"]);
    act(() => form.reset());
    await act(() => new Promise((r) => setTimeout(r)));
    expect(new FormData(form).getAll("a")).toEqual(["10", "40"]);
    expect(b).toHaveValue("30");
    expect(change).toHaveBeenLastCalledWith(30);
    // A prevented reset keeps the values.
    form.addEventListener("reset", (e) => e.preventDefault(), { once: true });
    a0!.focus();
    await userEvent.setup().keyboard("{ArrowRight}");
    act(() => form.reset());
    await act(() => new Promise((r) => setTimeout(r)));
    expect(a0).toHaveValue("11");
  });

  it("marks, disabled from its Field, ref on the root", () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<Field label="평점" disabled><Slider ref={ref} defaultValue={3} min={1} max={5} marks /></Field>);
    expect(container.querySelectorAll(".slider-mark")).toHaveLength(5);
    expect(container.querySelectorAll(".slider-mark[data-on]")).toHaveLength(3);
    expect(screen.getByRole("slider")).toBeDisabled();
    expect(ref.current).toHaveClass("slider");
    layout(ref.current!);
    fireEvent.pointerDown(ref.current!, { button: 0, clientX: 200, pointerId: 1 });
    expect(screen.getByRole("slider")).toHaveValue("3");
  });
});

describe("Slider in a disabled fieldset", () => {
  it("takes no press: its inputs are disabled by the fieldset, which React doesn't know", () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <fieldset disabled>
        <Slider aria-label="음량" defaultValue={50} onValueChange={onValueChange} />
      </fieldset>,
    );
    const root = container.querySelector<HTMLElement>(".slider")!;
    layout(root);
    expect(screen.getByRole("slider")).toBeDisabled();
    fireEvent.pointerDown(root, { button: 0, clientX: 180, pointerId: 1 });
    fireEvent.pointerMove(root, { clientX: 20, pointerId: 1 });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("slider")).toHaveValue("50");
  });

  it("a slider in the fieldset's legend stays enabled", () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <fieldset disabled>
        <legend><Slider aria-label="음량" defaultValue={50} onValueChange={onValueChange} /></legend>
      </fieldset>,
    );
    const root = container.querySelector<HTMLElement>(".slider")!;
    layout(root);
    fireEvent.pointerDown(root, { button: 0, clientX: 180, pointerId: 1 });
    expect(onValueChange).toHaveBeenLastCalledWith(90);
  });
});

describe("Slider moves between renders", () => {
  it("a move back to the rendered value before a re-render is still sent (50 → 60 → 50)", () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    const { container } = render(<Slider aria-label="음량" defaultValue={50} onValueChange={onValueChange} onValueCommit={onValueCommit} />);
    const root = container.querySelector<HTMLElement>(".slider")!;
    layout(root);
    fireEvent.pointerDown(root, { button: 0, clientX: 100, pointerId: 1 }); // on the value already: no change
    // Both moves land before React renders (one batch), as continuous events can.
    act(() => {
      root.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: 120, pointerId: 1 }));
      root.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: 100, pointerId: 1 }));
    });
    expect(onValueChange.mock.calls.map((c) => c[0])).toEqual([60, 50]);
    expect(screen.getByRole("slider")).toHaveValue("50");
    fireEvent.pointerUp(root, { pointerId: 1 });
    expect(onValueCommit).not.toHaveBeenCalled(); // back where it started: nothing to commit
  });
});
