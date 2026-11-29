import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Stepper, type StepperStep } from "./Stepper.js";

const steps: StepperStep[] = [
  { title: "계정", description: "이메일과 비밀번호" },
  { title: "팀 초대" },
  { title: "결제 정보" },
  { title: "확인" },
];
const items = () => within(screen.getByRole("list", { name: "진행 단계" })).getAllByRole("listitem");

describe("Stepper", () => {
  it("an ordered list; the current step is aria-current=step; statuses derive from the value and read as words", () => {
    const { container } = render(<Stepper steps={steps} value={2} />);
    const list = screen.getByRole("list", { name: "진행 단계" });
    expect(list.tagName).toBe("OL");
    const li = items();
    expect(li.map((l) => l.dataset.status)).toEqual(["complete", "complete", "current", "upcoming"]);
    expect(li[2]).toHaveAttribute("aria-current", "step");
    expect(li.filter((l) => l.hasAttribute("aria-current"))).toHaveLength(1);
    expect(li[0]).toHaveTextContent("계정, 완료");
    expect(li[2]).toHaveTextContent("결제 정보");
    expect(li[3].textContent).toBe("4확인"); // upcoming: no word
    // The indicator (number, tick) is hidden from assistive technology; the tick replaces the number.
    expect(li[0].querySelector(".stepper-indicator")).toHaveAttribute("aria-hidden", "true");
    expect(li[0].querySelector(".stepper-check")).not.toBeNull();
    // Display only (no onValueChange): no buttons.
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    // Lines: the ones after completed steps are filled.
    expect([...container.querySelectorAll(".stepper-connector")].map((c) => c.hasAttribute("data-filled"))).toEqual([true, true, false]);
  });

  it("error status, custom words, and a value past the end (all complete)", () => {
    const { rerender } = render(
      <Stepper steps={[steps[0], { ...steps[1], status: "error" }, { ...steps[2], status: "error" }, steps[3]]} value={2} statusLabels={{ complete: "done", error: "failed", current: "" }} />,
    );
    let li = items();
    expect(li.map((l) => l.dataset.status)).toEqual(["complete", "error", "error", "upcoming"]);
    expect(li[1]).toHaveTextContent("팀 초대, failed");
    expect(li[2]).toHaveAttribute("aria-current", "step");
    expect(li[2]).toHaveTextContent("결제 정보, failed");
    expect(li[0]).toHaveTextContent("계정, done");
    rerender(<Stepper steps={steps} value={4} />);
    li = items();
    expect(li.map((l) => l.dataset.status)).toEqual(["complete", "complete", "complete", "complete"]);
    expect(li.some((l) => l.hasAttribute("aria-current"))).toBe(false);
  });

  it("linear: only reached steps are buttons; going back keeps the way forward open up to the furthest reached", async () => {
    const onValueChange = vi.fn();
    function Demo() {
      const [v, setV] = useState(2);
      return <Stepper steps={steps} value={v} onValueChange={(i) => (onValueChange(i), setV(i))} />;
    }
    render(<Demo />);
    // Named by its content (label in name): title, status word, description. No aria-labelledby.
    const first = screen.getByRole("button", { name: "계정, 완료 이메일과 비밀번호" });
    expect(screen.getAllByRole("button")).toEqual([first, screen.getByRole("button", { name: "팀 초대, 완료" })]);
    expect(first).not.toHaveAttribute("aria-labelledby");
    await userEvent.click(first);
    expect(onValueChange).toHaveBeenLastCalledWith(0);
    expect(items()[0]).toHaveAttribute("aria-current", "step");
    // Step 3 was reached before: still a button; step 4 never was.
    expect(screen.getAllByRole("button").map((b) => b.textContent?.slice(0, 1))).toEqual(["2", "3"]);
    await userEvent.click(screen.getByRole("button", { name: /^결제 정보/ }));
    expect(onValueChange).toHaveBeenLastCalledWith(2);
  });

  it("non-linear: every step but the current and disabled ones; uncontrolled with defaultValue", async () => {
    const onValueChange = vi.fn();
    render(<Stepper steps={[...steps.slice(0, 3), { ...steps[3], disabled: true }]} defaultValue={0} linear={false} onValueChange={onValueChange} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent?.slice(0, 1))).toEqual(["2", "3"]);
    await userEvent.click(screen.getByRole("button", { name: /^결제 정보/ }));
    expect(onValueChange).toHaveBeenCalledWith(2);
    expect(items()[2]).toHaveAttribute("aria-current", "step");
    expect(items()[3].querySelector("[data-disabled]")).not.toBeNull();
  });

  it("orientation and the phone summary (step n of total, the current title, a bar)", () => {
    const { container, rerender } = render(<Stepper steps={steps} value={1} orientation="vertical" label="가입 단계" />);
    expect(container.firstElementChild).toHaveAttribute("data-orientation", "vertical");
    expect(screen.getByRole("list", { name: "가입 단계" })).toBeInTheDocument();
    const summary = container.querySelector(".stepper-summary")!;
    expect(summary).toHaveTextContent("단계 2/4 · 팀 초대");
    const bar = summary.querySelector<HTMLElement>(".progress")!;
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar.style.getPropertyValue("--progress")).toBe("0.5");
    rerender(<Stepper steps={steps} value={4} summaryLabel={(n, t) => `${n} of ${t}`} />);
    expect(container.querySelector(".stepper-summary")).toHaveTextContent("4 of 4 · 확인");
    expect(container.querySelector<HTMLElement>(".stepper-summary .progress")!.style.getPropertyValue("--progress")).toBe("1");
  });

  it("lines that change together get their order: forward from the old value, back from the end", () => {
    const { container, rerender } = render(<Stepper steps={steps} value={0} />);
    const order = () => [...container.querySelectorAll<HTMLElement>(".stepper-connector")].map((c) => c.style.getPropertyValue("--stepper-order"));
    expect(order()).toEqual(["0", "0", "0"]);
    rerender(<Stepper steps={steps} value={3} />);
    expect(order()).toEqual(["0", "1", "2"]);
    rerender(<Stepper steps={steps} value={1} />);
    expect(order()).toEqual(["0", "1", "0"]); // line 3 empties first, then line 2; line 1 stays
    rerender(<Stepper steps={steps} value={4} />);
    rerender(<Stepper steps={steps} value={0} />);
    expect(order()).toEqual(["2", "1", "0"]); // from past the end: the last line still goes first
  });

  it("only a tick that appears in a later render is marked to draw itself (none on the first render)", () => {
    const { container, rerender } = render(<Stepper steps={steps} value={2} />);
    const enter = () => [...container.querySelectorAll(".stepper-check")].map((c) => c.hasAttribute("data-enter"));
    expect(enter()).toEqual([false, false]);
    rerender(<Stepper steps={steps} value={3} />);
    expect(enter()).toEqual([false, false, true]);
    rerender(<Stepper steps={steps} value={3} label="다시 그림" />);
    expect(enter()).toEqual([false, false, false]);
  });
});
