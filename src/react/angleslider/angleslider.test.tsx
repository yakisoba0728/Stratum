import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../form/Field.js";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { AngleSlider } from "./AngleSlider.js";

const slider = (name = "각도") => screen.getByRole("slider", { name });

describe("AngleSlider", () => {
  it("an APG slider: 0–359, the value in degrees, one tab stop", () => {
    render(<AngleSlider defaultValue={45} />);
    const s = slider();
    expect(s).toHaveAttribute("tabindex", "0");
    expect(s).toHaveAttribute("aria-valuemin", "0");
    expect(s).toHaveAttribute("aria-valuemax", "359");
    expect(s).toHaveAttribute("aria-valuenow", "45");
    expect(s).toHaveAttribute("aria-valuetext", "45°");
  });

  it("arrows by 1°, Shift by 15°, PageUp/PageDown by 15°, Home/End; wrapping past 0 and 360", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn(), onCommit = vi.fn();
    render(<AngleSlider defaultValue={358} onValueChange={onChange} onValueCommit={onCommit} />);
    act(() => slider().focus());
    await user.keyboard("{ArrowRight}");
    expect(slider()).toHaveAttribute("aria-valuenow", "359");
    await user.keyboard("{ArrowUp}");
    expect(slider()).toHaveAttribute("aria-valuenow", "0");
    await user.keyboard("{ArrowLeft}");
    expect(slider()).toHaveAttribute("aria-valuenow", "359");
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(slider()).toHaveAttribute("aria-valuenow", "14");
    await user.keyboard("{PageDown}");
    expect(slider()).toHaveAttribute("aria-valuenow", "359");
    await user.keyboard("{Home}");
    expect(slider()).toHaveAttribute("aria-valuenow", "0");
    await user.keyboard("{End}");
    expect(slider()).toHaveAttribute("aria-valuenow", "359");
    expect(onCommit).toHaveBeenLastCalledWith(359);
    expect(onChange).toHaveBeenCalledTimes(7);
  });

  it("the drawn angle turns the short way across 0", async () => {
    const user = userEvent.setup();
    const { container } = render(<AngleSlider defaultValue={359} />);
    act(() => slider().focus());
    await user.keyboard("{ArrowRight}");
    expect((container.firstChild as HTMLElement).style.getPropertyValue("--angle")).toBe("360deg");
    await user.keyboard("{ArrowRight}");
    expect((container.firstChild as HTMLElement).style.getPropertyValue("--angle")).toBe("361deg");
  });

  it("dragging sets the angle under the pointer, 0 at the top and clockwise; near a mark it snaps", () => {
    const onCommit = vi.fn();
    const { container } = render(<AngleSlider marks onValueCommit={onCommit} />);
    const dial = container.querySelector<HTMLElement>(".angle-dial")!;
    dial.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON() {} });
    fireEvent.pointerDown(dial, { button: 0, clientX: 100, clientY: 50, pointerId: 1 });
    expect(slider()).toHaveAttribute("aria-valuenow", "90");
    expect(slider()).toHaveFocus();
    fireEvent.pointerMove(dial, { clientX: 50, clientY: 100, pointerId: 1 });
    expect(slider()).toHaveAttribute("aria-valuenow", "180");
    // 47° is within 4° of the 45° mark.
    const a = (47 * Math.PI) / 180;
    fireEvent.pointerMove(dial, { clientX: 50 + 40 * Math.sin(a), clientY: 50 - 40 * Math.cos(a), pointerId: 1 });
    expect(slider()).toHaveAttribute("aria-valuenow", "45");
    const b = (60 * Math.PI) / 180;
    fireEvent.pointerMove(dial, { clientX: 50 + 40 * Math.sin(b), clientY: 50 - 40 * Math.cos(b), pointerId: 1 });
    expect(slider()).toHaveAttribute("aria-valuenow", "60");
    fireEvent.pointerUp(dial, { pointerId: 1 });
    expect(onCommit).toHaveBeenCalledOnce();
    expect(onCommit).toHaveBeenCalledWith(60);
  });

  it("step and format; marks with labels", async () => {
    const user = userEvent.setup();
    const { container } = render(<AngleSlider defaultValue={90} step={5} format={(v) => `${v}도`} marks={[{ value: 0, label: "N" }, { value: 90, label: "E" }]} aria-label="풍향" />);
    act(() => slider("풍향").focus());
    await user.keyboard("{ArrowRight}");
    expect(slider("풍향")).toHaveAttribute("aria-valuetext", "95도");
    expect(slider("풍향")).toHaveAttribute("aria-valuemax", "355");
    expect([...container.querySelectorAll(".angle-mark-label")].map((l) => l.textContent)).toEqual(["N", "E"]);
  });

  it("in a form: a hidden input, a reset back to the first value; in a Field: labelled and described", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    render(
      <form data-testid="f">
        <Field label="회전" description="이미지를 돌립니다">
          <AngleSlider name="rotate" defaultValue={30} />
        </Field>
      </form>,
    );
    const s = slider("회전");
    expect(s).toHaveAccessibleDescription("이미지를 돌립니다");
    fireEvent.keyDown(s, { key: "ArrowRight" });
    expect(new FormData(screen.getByTestId("f") as HTMLFormElement).get("rotate")).toBe("31");
    fireEvent.reset(screen.getByTestId("f"));
    act(() => vi.runAllTimers());
    expect(s).toHaveAttribute("aria-valuenow", "30");
    vi.useRealTimers();
  });

  it("disabled: no keys, no dragging, out of the tab order, no form value", () => {
    const { container } = render(<form data-testid="f"><AngleSlider name="a" defaultValue={10} disabled /></form>);
    fireEvent.keyDown(slider(), { key: "ArrowRight" });
    fireEvent.pointerDown(container.querySelector(".angle-dial")!, { button: 0, clientX: 0, clientY: 0, pointerId: 1 });
    expect(slider()).toHaveAttribute("aria-valuenow", "10");
    expect(slider()).toHaveAttribute("tabindex", "-1");
    expect(new FormData(screen.getByTestId("f") as HTMLFormElement).get("a")).toBeNull();
  });

  it("English label and number format; native props on the root", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(<LocaleProvider locale="en-US"><AngleSlider ref={ref} className="mine" data-x="1" defaultValue={1234.5 % 360} step={0.5} /></LocaleProvider>);
    expect(slider("Angle")).toHaveAttribute("aria-valuetext", "154.5°");
    expect(ref.current).toHaveClass("angle", "mine");
    expect(ref.current).toHaveAttribute("data-x", "1");
  });
});
