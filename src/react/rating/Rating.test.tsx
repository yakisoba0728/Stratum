import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Field } from "../form/index.js";
import { LocaleProvider } from "../locale/index.js";
import { Rating } from "./Rating.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const checked = () => screen.queryAllByRole("radio").find((r) => (r as HTMLInputElement).checked)?.getAttribute("value") ?? null;
const fills = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".rating-star")].map((s) => Number(s.style.getPropertyValue("--rating-fill")));

describe("Rating", () => {
  it("is a radio group of native radios, one per star, named by its label and each choice", () => {
    const { container } = render(<Rating label="배송 만족도" defaultValue={3} data-testid="r" className="extra" />);
    const group = screen.getByRole("radiogroup", { name: "배송 만족도" });
    expect(group).toHaveClass("rating", "extra");
    expect(group).toHaveAttribute("data-testid", "r");
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("aria-label"))).toEqual(["1점", "2점", "3점", "4점", "5점"]);
    expect(screen.getByRole("radio", { name: "3점" })).toBeChecked();
    expect(fills(container)).toEqual([1, 1, 1, 0, 0]);
  });

  it("a click chooses; the chosen value again clears it to 0 (unless not clearable)", async () => {
    const onValueChange = vi.fn();
    const { container, rerender } = render(<Rating aria-label="평점" onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "4점" }));
    expect(onValueChange).toHaveBeenLastCalledWith(4);
    expect(checked()).toBe("4");
    expect(fills(container)).toEqual([1, 1, 1, 1, 0]);
    // The clearing click is not cancelled: a cancelled click has the browser re-check the radio after React has
    // rendered 0 (jsdom runs React's update later, so only the event itself shows it here).
    expect(fireEvent.click(screen.getByRole("radio", { name: "4점" }))).toBe(true);
    expect(onValueChange).toHaveBeenLastCalledWith(0);
    expect(checked()).toBeNull();
    rerender(<Rating key="b" aria-label="평점" onValueChange={onValueChange} clearable={false} defaultValue={2} />);
    onValueChange.mockClear();
    await userEvent.click(screen.getByRole("radio", { name: "2점" }));
    await userEvent.click(screen.getByRole("radio", { name: "5점" }));
    await userEvent.click(screen.getByRole("radio", { name: "5점" }));
    expect(onValueChange.mock.calls).toEqual([[5]]);
  });

  it("keys: ←/→ and ↑/↓ step without wrapping, Home/End go to the ends, ← past the first clears; mirrored right to left", () => {
    render(<Rating aria-label="평점" defaultValue={2} />);
    const group = screen.getByRole("radiogroup");
    fireEvent.keyDown(screen.getByRole("radio", { name: "2점" }), { key: "ArrowRight" });
    expect(checked()).toBe("3");
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "3점" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(checked()).toBe("5");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(checked()).toBe("5"); // no wrapping to the first
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(checked()).toBe("1");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(checked()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "1점" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(checked()).toBeNull();
    group.style.direction = "rtl";
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(checked()).toBe("1");
  });

  it("half stars: two radios a star, keys step by a half, the star fills by half", () => {
    const { container } = render(<Rating aria-label="평점" allowHalf defaultValue={2.5} />);
    expect(screen.getAllByRole("radio")).toHaveLength(10);
    expect(screen.getByRole("radio", { name: "2.5점" })).toBeChecked();
    expect(fills(container)).toEqual([1, 1, 0.5, 0, 0]);
    fireEvent.keyDown(screen.getByRole("radio", { name: "2.5점" }), { key: "ArrowRight" });
    expect(checked()).toBe("3");
    // The half radio covers the star's inline-start half.
    expect(container.querySelector(".rating-hit[data-half] input")).toHaveAttribute("value", "0.5");
  });

  it("the pointer previews the value it would choose and reports it; leaving puts the value back", () => {
    const onHoverChange = vi.fn();
    const { container } = render(<Rating aria-label="평점" defaultValue={1} onHoverChange={onHoverChange} />);
    const group = screen.getByRole("radiogroup");
    fireEvent.pointerMove(screen.getByRole("radio", { name: "4점" }), { pointerType: "mouse" });
    expect(onHoverChange).toHaveBeenLastCalledWith(4);
    expect(group).toHaveAttribute("data-hovering");
    expect(fills(container)).toEqual([1, 1, 1, 1, 0]);
    expect(checked()).toBe("1"); // only a preview
    fireEvent.pointerLeave(group, { pointerType: "mouse" });
    expect(onHoverChange).toHaveBeenLastCalledWith(null);
    expect(fills(container)).toEqual([1, 0, 0, 0, 0]);
  });

  it("controlled: follows value and reports changes only", async () => {
    function Controlled() {
      const [v, setV] = useState(2);
      return <><Rating aria-label="평점" value={v} onValueChange={setV} /><output data-testid="o">{v}</output></>;
    }
    render(<Controlled />);
    await userEvent.click(screen.getByRole("radio", { name: "5점" }));
    expect(screen.getByTestId("o")).toHaveTextContent("5");
    const fixed = vi.fn();
    render(<Rating aria-label="고정" value={3} onValueChange={fixed} />);
    await userEvent.click(screen.getAllByRole("radio", { name: "1점" })[1]!);
    expect(fixed).toHaveBeenCalledWith(1);
    expect(screen.getAllByRole("radio", { name: "3점" })[1]).toBeChecked();
  });

  it("submits its value under `name`, nothing when none; a reset goes back to the default", async () => {
    render(
      <form data-testid="f">
        <Rating aria-label="평점" name="score" defaultValue={2} />
        <Rating aria-label="이름 없음" defaultValue={4} />
        <button type="reset">초기화</button>
      </form>,
    );
    const form = screen.getByTestId("f") as HTMLFormElement;
    // jsdom doesn't fire `formdata` when a FormData is built, as browsers do; send it the way they would.
    const data = () => {
      const formData = new FormData(form);
      form.dispatchEvent(Object.assign(new Event("formdata"), { formData }));
      return formData;
    };
    expect([...data().entries()]).toEqual([["score", "2"]]);
    await userEvent.click(screen.getAllByRole("radio", { name: "5점" })[0]!);
    expect(data().get("score")).toBe("5");
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "초기화" }));
    act(() => void vi.runAllTimers());
    vi.useRealTimers();
    expect(screen.getAllByRole("radio", { name: "2점" })[0]).toBeChecked();
    await userEvent.click(screen.getAllByRole("radio", { name: "2점" })[0]!); // clears
    expect(data().has("score")).toBe(false);
  });

  it("in a Field: labelled by it, required and disabled from it, described by its hint", () => {
    render(<Field label="상품 평가" description="별을 눌러 주세요" required disabled><Rating name="stars" /></Field>);
    const group = screen.getByRole("radiogroup", { name: "상품 평가" });
    expect(group).toHaveAccessibleDescription("별을 눌러 주세요");
    expect(group).toHaveAttribute("aria-required", "true");
    expect(group).toHaveAttribute("data-disabled");
    for (const r of screen.getAllByRole("radio")) {
      expect(r).toBeRequired();
      expect(r).toBeDisabled();
    }
  });

  it("read only: an image named by the value out of the count, fractions drawn as they are; no radios", () => {
    const { container } = render(<Rating readOnly value={3.7} />);
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    expect(screen.getByRole("img", { name: "5점 만점에 3.7점" })).toHaveAttribute("data-readonly");
    expect(fills(container).map((f) => Math.round(f * 10) / 10)).toEqual([1, 1, 1, 0.7, 0]);
  });

  it("count, custom icons and the English names", () => {
    const heart = <svg data-testid="heart" aria-hidden />;
    render(<LocaleProvider locale="en-US"><Rating count={3} icon={heart} defaultValue={1} /></LocaleProvider>);
    expect(screen.getByRole("radiogroup", { name: "Rating" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio").map((r) => r.getAttribute("aria-label"))).toEqual(["1 star", "2 stars", "3 stars"]);
    expect(screen.getAllByTestId("heart")).toHaveLength(6); // the empty and the filled layer of each
  });
});
