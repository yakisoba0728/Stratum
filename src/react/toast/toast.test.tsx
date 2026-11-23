import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Toaster } from "./Toaster.js";
import { registerModal } from "../internal/layers.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { getItems, isPaused, remaining, setPaused, toast } from "./store.js";

const live = () => getItems().filter((it) => !it.leaving).map((it) => it.message);

// Shows the host popover, so its buttons can take focus.
beforeAll(installPopoverShim);
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  act(() => {
    toast.dismiss();
    vi.advanceTimersByTime(2000);
  });
  vi.useRealTimers();
});

describe("toast clocks", () => {
  it("runs a clock per toast: an older one leaves alone, 8s with an action", () => {
    toast("저장했습니다.");
    vi.advanceTimersByTime(1000);
    toast("파일 3개를 옮겼습니다.", { action: { label: "실행 취소", onClick: () => {} } });
    vi.advanceTimersByTime(4000);
    expect(live()).toEqual(["파일 3개를 옮겼습니다."]);
    vi.advanceTimersByTime(3999);
    expect(live()).toEqual(["파일 3개를 옮겼습니다."]);
    vi.advanceTimersByTime(1);
    expect(live()).toEqual([]);
  });

  it("clears every toast when the newest one runs out", () => {
    toast("초대를 보냈습니다.", { action: { label: "취소", onClick: () => {} } });
    vi.advanceTimersByTime(1000);
    toast("저장했습니다.");
    vi.advanceTimersByTime(5000);
    expect(live()).toEqual([]);
    // Back to front, a beat apart.
    expect(getItems().map((it) => it.leaving!.delay)).toEqual([0, 28]);
    vi.advanceTimersByTime(1000);
    expect(getItems()).toEqual([]);
  });

  it("the newest running out takes only the toasts with a clock: loading and Infinity ones stay", () => {
    toast("저장했습니다.");
    toast("파일을 올리는 중…", { tone: "loading" });
    toast("회의가 곧 시작합니다.", { duration: Infinity });
    vi.advanceTimersByTime(1000);
    toast("초대를 보냈습니다.");
    vi.advanceTimersByTime(5000);
    expect(live()).toEqual(["파일을 올리는 중…", "회의가 곧 시작합니다."]);
    // Dismissing everything on purpose still clears them.
    toast.dismiss();
    expect(live()).toEqual([]);
  });

  it("pausing keeps the time left and resuming continues from it", () => {
    toast("저장했습니다.");
    vi.advanceTimersByTime(2000);
    setPaused(true);
    vi.advanceTimersByTime(10_000);
    expect(live()).toHaveLength(1);
    expect(remaining(getItems()[0])).toBe(3000);
    setPaused(false);
    vi.advanceTimersByTime(2999);
    expect(live()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(live()).toHaveLength(0);
    expect(isPaused()).toBe(false);
  });

  it("a toast added while paused waits for resume; duration Infinity never expires", () => {
    setPaused(true);
    toast("결제에 실패했습니다.", { tone: "danger" });
    toast("고정 알림", { duration: Infinity });
    vi.advanceTimersByTime(60_000);
    expect(live()).toHaveLength(2);
    setPaused(false);
    vi.advanceTimersByTime(4999);
    expect(live()).toHaveLength(2);
    vi.advanceTimersByTime(60_000);
    expect(live()).toEqual(["고정 알림"]);
  });

  it("promise: loading has no clock, then turns into its result in place and starts one", async () => {
    let fail!: (e: Error) => void;
    const ok = toast.promise(new Promise((r) => setTimeout(() => r(3), 1000)), { loading: "파일 3개를 올리는 중…", success: (n) => `파일 ${n}개를 올렸습니다.`, error: "실패" });
    toast.promise(new Promise((_, rej) => (fail = rej)), { loading: "결제를 처리하는 중…", success: "완료", error: (e) => `결제에 실패했습니다: ${(e as Error).message}` });
    expect(getItems().map((it) => it.tone)).toEqual(["loading", "loading"]);
    expect(remaining(getItems()[0])).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1000);
    const first = getItems().find((it) => it.id === ok.id)!;
    expect([first.tone, first.message, first.rev]).toEqual(["success", "파일 3개를 올렸습니다.", 1]);
    fail(new Error("한도 초과"));
    await vi.advanceTimersByTimeAsync(0);
    expect(getItems()[1]).toMatchObject({ tone: "danger", message: "결제에 실패했습니다: 한도 초과" });
    // The newest result's clock clears both.
    await vi.advanceTimersByTimeAsync(5000);
    expect(live()).toEqual([]);
  });

  it("update on a dismissed toast shows the result as a new one", () => {
    const t = toast("올리는 중…", { tone: "loading" });
    t.dismiss();
    t.update("올렸습니다.", { tone: "success" });
    expect(live()).toEqual(["올렸습니다."]);
  });
});

describe("Toaster", () => {
  it("renders cards with roles, runs the action and closes", () => {
    const onClick = vi.fn();
    render(<Toaster />);
    // jsdom has no popover support and treats the closed popover host as hidden.
    const all = { hidden: true };
    act(() => {
      toast("결제에 실패했습니다.", { tone: "danger" });
      toast("파일을 옮겼습니다.", { action: { label: "실행 취소", onClick } });
    });
    // A labelled region, not a live region itself: each card is one (no live regions nested in another).
    const host = document.querySelector(".toaster")!;
    expect(host).toMatchObject({ role: "region", ariaLabel: "알림" });
    expect(host).not.toHaveAttribute("aria-live");
    expect(screen.getByRole("status", all)).toHaveTextContent("파일을 옮겼습니다.");
    expect(screen.getByRole("alert", all)).toHaveTextContent("결제에 실패했습니다.");
    fireEvent.click(screen.getByRole("button", { name: "실행 취소", ...all }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(live()).toEqual(["결제에 실패했습니다."]);
    fireEvent.click(screen.getAllByRole("button", { name: "닫기", ...all })[0]);
    expect(live()).toEqual([]);
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("alert", all)).toBeNull();
  });

  it("pointer over a card pauses every clock, leaving resumes", () => {
    render(<Toaster />);
    act(() => void toast("저장했습니다."));
    const card = document.querySelector(".toast")!;
    fireEvent.pointerEnter(card);
    expect(isPaused()).toBe(true);
    fireEvent.pointerLeave(document.querySelector(".toaster")!);
    expect(isPaused()).toBe(false);
  });

  it("moving into a modal brings announced cards back non-live; new and updated ones are live", () => {
    render(<Toaster />);
    let pay!: ReturnType<typeof toast>;
    act(() => void (pay = toast("결제에 실패했습니다.", { tone: "danger" })));
    const all = { hidden: true };
    expect(screen.getByRole("alert", all)).toHaveTextContent("결제에 실패했습니다.");
    const modal = document.body.appendChild(document.createElement("dialog"));
    let unregister!: () => void;
    act(() => void (unregister = registerModal(modal)));
    const moved = modal.querySelector(".toast")!;
    expect(moved).toHaveAttribute("role", "status");
    expect(moved).toHaveAttribute("aria-live", "off");
    act(() => void toast("링크를 복사했습니다."));
    expect(modal.querySelectorAll(".toast")[1]).toHaveAttribute("role", "status");
    expect(modal.querySelectorAll(".toast")[1]).not.toHaveAttribute("aria-live");
    act(() => pay.update("다시 시도해도 실패했습니다.", { tone: "danger" }));
    expect(modal.querySelector(".toast")).toHaveAttribute("role", "alert");
    expect(modal.querySelector(".toast")).not.toHaveAttribute("aria-live");
    // And back out: nothing read out twice.
    act(() => unregister());
    for (const c of document.querySelectorAll(".toast")) expect(c).toHaveAttribute("aria-live", "off");
    modal.remove();
  });

  it("a keyboard dismissal moves focus to the next card's close button, then back where it came from", () => {
    render(<><button>새로 고침</button><Toaster /></>);
    act(() => {
      toast("저장했습니다.");
      toast("초대를 보냈습니다.");
    });
    const origin = screen.getByRole("button", { name: "새로 고침" });
    origin.focus();
    const closes = () => screen.getAllByRole("button", { name: "닫기", hidden: true });
    act(() => closes()[0].focus());
    const second = closes()[1];
    fireEvent.click(closes()[0], { detail: 0 });
    expect(second).toHaveFocus();
    fireEvent.click(second, { detail: 0 });
    expect(origin).toHaveFocus();
  });

  it("a pointer dismissal doesn't move focus to another card", () => {
    render(<><button>새로 고침</button><Toaster /></>);
    act(() => {
      toast("저장했습니다.");
      toast("초대를 보냈습니다.");
    });
    const [first, second] = screen.getAllByRole("button", { name: "닫기", hidden: true });
    fireEvent.click(first, { detail: 1 });
    expect(second).not.toHaveFocus();
  });
});
