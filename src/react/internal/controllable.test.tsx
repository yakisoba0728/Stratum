import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { useControllable } from "./controllable.js";

let set: (v: string) => void = () => {};
function Probe({ value, onChange }: { value?: string; onChange?: (v: string) => void }) {
  const [v, setV] = useControllable(value, "처음", onChange);
  set = setV;
  return <output>{v}</output>;
}

describe("useControllable", () => {
  it("uncontrolled keeps its own state; controlled follows the prop; onChange fires either way", () => {
    const onChange = vi.fn();
    const { rerender } = render(<Probe onChange={onChange} />);
    expect(screen.getByRole("status")).toHaveTextContent("처음");
    act(() => set("둘째"));
    expect(screen.getByRole("status")).toHaveTextContent("둘째");
    expect(onChange).toHaveBeenLastCalledWith("둘째");

    rerender(<Probe value="고정" onChange={onChange} />);
    act(() => set("무시"));
    expect(screen.getByRole("status")).toHaveTextContent("고정");
    expect(onChange).toHaveBeenLastCalledWith("무시");
  });

  it("turning uncontrolled keeps the last controlled value instead of the stale initial one", () => {
    const { rerender } = render(<Probe value="가" />);
    rerender(<Probe value="나" />);
    rerender(<Probe value={undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent("나");
    act(() => set("다"));
    expect(screen.getByRole("status")).toHaveTextContent("다");
  });

  it("stores function values as values, not updaters", () => {
    const fn = () => "x";
    let seen: unknown;
    function FnProbe({ value }: { value?: () => string }) {
      const [v] = useControllable<() => string>(value, () => "init");
      seen = v;
      return null;
    }
    const { rerender } = render(<FnProbe value={fn} />);
    rerender(<FnProbe />);
    expect(seen).toBe(fn);
  });
});
