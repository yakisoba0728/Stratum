import { createRef, useState, type Ref } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { mergeRefs, setRef, useMergedRefs } from "./refs.js";

describe("setRef", () => {
  it("sets object refs and calls callback refs, passing back a React 19 cleanup", () => {
    const obj = createRef<string>();
    expect(setRef(obj, "a")).toBeUndefined();
    expect(obj.current).toBe("a");
    const cleanup = () => {};
    expect(setRef(() => cleanup, "a")).toBe(cleanup);
    expect(setRef(() => {}, "a")).toBeUndefined();
    expect(setRef(undefined, "a")).toBeUndefined();
  });
});

describe("mergeRefs", () => {
  it("sets every ref, and its cleanup runs each ref's cleanup or sets it to null", () => {
    const obj = createRef<string>();
    const plain = vi.fn();
    const cleanup = vi.fn();
    const withCleanup = vi.fn(() => cleanup);
    const merged = mergeRefs<string>(obj, plain, withCleanup, undefined);
    const detach = merged("node");
    expect(obj.current).toBe("node");
    expect(plain).toHaveBeenCalledWith("node");
    expect(withCleanup).toHaveBeenCalledWith("node");

    detach();
    expect(obj.current).toBeNull();
    expect(plain).toHaveBeenLastCalledWith(null);
    expect(cleanup).toHaveBeenCalledTimes(1);
    // A ref that returned a cleanup is not also called with null (React 19 semantics).
    expect(withCleanup).toHaveBeenCalledTimes(1);
  });

  it("on a host element, React runs the user's ref cleanup on unmount", () => {
    const cleanup = vi.fn();
    const user = vi.fn((_: HTMLDivElement | null) => cleanup);
    const inner = createRef<HTMLDivElement>();
    const { unmount } = render(<div ref={mergeRefs<HTMLDivElement>(inner, user)} />);
    expect(user).toHaveBeenCalledTimes(1);
    expect(inner.current).toBeInstanceOf(HTMLDivElement);
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(user).not.toHaveBeenCalledWith(null);
    expect(inner.current).toBeNull();
  });
});

describe("useMergedRefs", () => {
  function Box({ refs, extra }: { refs: Ref<HTMLDivElement>[]; extra?: number }) {
    const ref = useMergedRefs(...refs);
    return <div ref={ref} data-extra={extra} />;
  }

  it("keeps one callback across re-renders, so refs aren't detached and reattached", () => {
    const user = vi.fn();
    const inner = createRef<HTMLDivElement>();
    const refs = [inner, user];
    let bump = () => {};
    function Host() {
      const [n, setN] = useState(0);
      bump = () => setN((v) => v + 1);
      return <Box refs={refs} extra={n} />;
    }
    render(<Host />);
    expect(user).toHaveBeenCalledTimes(1);
    act(() => bump());
    act(() => bump());
    expect(user).toHaveBeenCalledTimes(1);
    expect(user).not.toHaveBeenCalledWith(null);
    expect(inner.current).toBeInstanceOf(HTMLDivElement);
  });

  it("reattaches when a ref changes, running the old ref's cleanup first", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = render(<Box refs={[first]} />);
    rerender(<Box refs={[second]} />);
    expect(first).toHaveBeenLastCalledWith(null);
    expect(second).toHaveBeenCalledWith(expect.any(HTMLDivElement));
    unmount();
    expect(second).toHaveBeenLastCalledWith(null);
  });
});
