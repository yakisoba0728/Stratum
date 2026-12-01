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

  it("update on a dismissed toast shows the result as a new one, and the handle follows it", () => {
    const t = toast("올리는 중…", { tone: "loading" });
    const first = t.id;
    t.dismiss();
    t.update("올렸습니다.", { tone: "success" });
    expect(live()).toEqual(["올렸습니다."]);
    expect(t.id).not.toBe(first);
    t.update("올리고 공유했습니다.");
    expect(live()).toEqual(["올리고 공유했습니다."]);
    t.dismiss();
    expect(live()).toEqual([]);
  });

  it("a toast without a tone is neutral; update keeps the tone unless it is given one", () => {
    const tones = () => getItems().filter((it) => !it.leaving).map((it) => it.tone);
    const plain = toast("김하늘 님이 댓글을 남겼습니다.");
    const warn = toast("저장 공간이 거의 찼습니다.", { tone: "warning" });
    expect(tones()).toEqual(["neutral", "warning"]);
    warn.update("저장 공간이 95% 찼습니다.");
    plain.update("김하늘 님이 댓글을 고쳤습니다.");
    expect(tones()).toEqual(["neutral", "warning"]);
    plain.update("댓글에 답했습니다.", { tone: "success" });
    expect(tones()).toEqual(["success", "warning"]);
    // A toast already gone comes back as a new one with the default tone.
    plain.dismiss();
    plain.update("다시 열었습니다.");
    expect(tones()).toEqual(["warning", "neutral"]);
  });

  it("update without a tone turns a loading toast neutral, and its clock starts", () => {
    const t = toast("내보내는 중…", { tone: "loading" });
    expect(getItems()[0]!.tone).toBe("loading");
    expect(remaining(getItems()[0]!)).toBeUndefined();
    t.update("내보냈습니다.");
    expect(getItems()[0]!.tone).toBe("neutral");
    expect(remaining(getItems()[0]!)).toBe(5000);
    vi.advanceTimersByTime(5000);
    expect(live()).toEqual([]);
  });

  it("pause reasons hold together: the tab coming back doesn't resume a hovered stack, and no toasts clears only the hover", () => {
    toast("파일을 옮겼습니다.");
    setPaused(true, "hidden");
    setPaused(true);
    setPaused(false, "hidden");
    expect(isPaused()).toBe(true);
    vi.advanceTimersByTime(10000);
    expect(live()).toEqual(["파일을 옮겼습니다."]);
    setPaused(false);
    expect(isPaused()).toBe(false);
    vi.advanceTimersByTime(5000);
    expect(live()).toEqual([]);
    setPaused(true, "hidden");
    setPaused(true);
    toast.dismiss();
    expect(isPaused()).toBe(true); // still hidden
    setPaused(false, "hidden");
    expect(isPaused()).toBe(false);
  });

  it("promise: a loading toast dismissed early still shows its result, and the returned handle controls it", async () => {
    let done!: (v: number) => void;
    const t = toast.promise(new Promise<number>((r) => (done = r)), { loading: "백업하는 중…", success: "백업했습니다.", error: "실패" });
    t.dismiss();
    done(1);
    await vi.advanceTimersByTimeAsync(0);
    expect(live()).toEqual(["백업했습니다."]);
    t.dismiss();
    expect(live()).toEqual([]);
  });
});

describe("Toaster", () => {
  it("reads messages out through its own live regions (danger assertively), runs the action and closes", () => {
    const onClick = vi.fn();
    render(<Toaster />);
    // jsdom has no popover support and treats the closed popover host as hidden.
    const all = { hidden: true };
    // A labelled region, not a live region itself; its two live regions are there, empty, before any toast.
    const host = document.querySelector(".toaster")!;
    expect(host).toMatchObject({ role: "region", ariaLabel: "알림" });
    expect(host).not.toHaveAttribute("aria-live");
    const status = screen.getByRole("status", all), alert = screen.getByRole("alert", all);
    expect([status.textContent, alert.textContent]).toEqual(["", ""]);
    act(() => {
      toast("결제에 실패했습니다.", { tone: "danger" });
      toast("파일을 옮겼습니다.", { action: { label: "실행 취소", onClick } });
    });
    // Cards are not live regions (that would read each one twice).
    for (const c of document.querySelectorAll(".toast")) {
      expect(c).not.toHaveAttribute("role");
      expect(c).not.toHaveAttribute("aria-live");
    }
    // Written in a moment after the cards appear.
    expect(status).toHaveTextContent("");
    act(() => void vi.advanceTimersByTime(100));
    expect(status).toHaveTextContent("파일을 옮겼습니다.");
    expect(alert).toHaveTextContent("결제에 실패했습니다.");
    fireEvent.click(screen.getByRole("button", { name: "실행 취소", ...all }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(live()).toEqual(["결제에 실패했습니다."]);
    fireEvent.click(screen.getAllByRole("button", { name: "닫기", ...all })[0]);
    expect(live()).toEqual([]);
    // Cleared after a while, so reading the page later doesn't meet stale messages.
    act(() => void vi.advanceTimersByTime(5000));
    expect([status.textContent, alert.textContent]).toEqual(["", ""]);
  });

  it("a loading toast that fails is read out assertively; one that succeeds politely", async () => {
    render(<Toaster />);
    const all = { hidden: true };
    let fail!: (e: Error) => void;
    act(() => void toast.promise(new Promise((_, rej) => (fail = rej)), { loading: "결제를 처리하는 중…", success: "완료", error: "결제에 실패했습니다." }));
    act(() => void vi.advanceTimersByTime(100));
    expect(screen.getByRole("status", all)).toHaveTextContent("결제를 처리하는 중…");
    await act(async () => {
      fail(new Error("x"));
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(screen.getByRole("alert", all)).toHaveTextContent("결제에 실패했습니다.");
    expect(screen.getByRole("status", all)).not.toHaveTextContent("결제에 실패했습니다.");
  });

  it("a neutral toast has no icon; a warning has Alert's triangle and is read out politely", () => {
    render(<Toaster />);
    const all = { hidden: true };
    act(() => {
      toast("김하늘 님이 댓글을 남겼습니다.");
      toast("저장 공간이 90% 찼습니다.", { tone: "warning" });
    });
    const [plain, warn] = document.querySelectorAll<HTMLElement>(".toast");
    expect(plain).toHaveAttribute("data-tone", "neutral");
    expect(plain.querySelector(".toast-icon")).toBeNull();
    expect(warn).toHaveAttribute("data-tone", "warning");
    // The same triangle as Alert's warning.
    expect(warn.querySelector(".toast-icon path")).toHaveAttribute("d", "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3");
    act(() => void vi.advanceTimersByTime(100));
    expect(screen.getByRole("status", all)).toHaveTextContent("저장 공간이 90% 찼습니다.");
    expect(screen.getByRole("alert", all)).toHaveTextContent("");
    // Turning into a success brings an icon in; back to neutral takes it away.
    act(() => toast.dismiss());
    act(() => void vi.advanceTimersByTime(1000));
    let h!: ReturnType<typeof toast>;
    act(() => void (h = toast("파일 3개를 골랐습니다.")));
    expect(document.querySelector(".toast .toast-icon")).toBeNull();
    act(() => h.update("올렸습니다.", { tone: "success" }));
    expect(document.querySelector(".toast .toast-icon .toast-tick")).not.toBeNull();
    act(() => h.update("목록을 새로 고쳤습니다.", { tone: "neutral" }));
    expect(document.querySelector(".toast .toast-icon")).toBeNull();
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

  it("moving into a modal doesn't repeat announced toasts; new and updated ones are read out there", () => {
    render(<Toaster />);
    let pay!: ReturnType<typeof toast>;
    act(() => void (pay = toast("결제에 실패했습니다.", { tone: "danger" })));
    act(() => void vi.advanceTimersByTime(100));
    const regions = (root: ParentNode) => [...root.querySelectorAll(".toaster-live")].map((r) => r.textContent);
    expect(regions(document)).toEqual(["", "결제에 실패했습니다."]);
    const modal = document.body.appendChild(document.createElement("dialog"));
    let unregister!: () => void;
    act(() => void (unregister = registerModal(modal)));
    act(() => void vi.advanceTimersByTime(100));
    expect(regions(modal)).toEqual(["", ""]);
    act(() => void toast("링크를 복사했습니다."));
    act(() => pay.update("다시 시도해도 실패했습니다.", { tone: "danger" }));
    act(() => void vi.advanceTimersByTime(100));
    expect(regions(modal)).toEqual(["링크를 복사했습니다.", "다시 시도해도 실패했습니다."]);
    // And back out: nothing read out twice.
    act(() => unregister());
    act(() => void vi.advanceTimersByTime(100));
    expect(regions(document)).toEqual(["", ""]);
    modal.remove();
  });

  it("Alt+T focuses the newest toast's action and stops every clock; any layout, and it can be turned off", () => {
    const { rerender } = render(<><button>새로 고침</button><Toaster /></>);
    const origin = screen.getByRole("button", { name: "새로 고침" });
    origin.focus();
    // Nothing to reach: the keys go through.
    expect(fireEvent.keyDown(document, { key: "t", code: "KeyT", altKey: true })).toBe(true);
    act(() => {
      toast("저장했습니다.");
      toast("파일 3개를 휴지통으로 옮겼습니다.", { action: { label: "실행 취소", onClick: () => {} } });
    });
    expect(document.querySelector(".toaster")).toHaveAttribute("aria-keyshortcuts", "Alt+T");
    // Without Alt, or with another modifier too, it isn't the hotkey.
    fireEvent.keyDown(document, { key: "t", code: "KeyT" });
    fireEvent.keyDown(document, { key: "t", code: "KeyT", altKey: true, ctrlKey: true });
    expect(origin).toHaveFocus();
    // ⌥T on a Mac types "†": matched by the physical key.
    expect(fireEvent.keyDown(document, { key: "†", code: "KeyT", altKey: true })).toBe(false);
    expect(screen.getByRole("button", { name: "실행 취소", hidden: true })).toHaveFocus();
    expect(isPaused()).toBe(true);
    act(() => void vi.advanceTimersByTime(20_000));
    expect(live()).toHaveLength(2);
    // Another layout's letter on that key (Colemak "f" on the T key) is not it.
    act(() => origin.focus());
    fireEvent.keyDown(document, { key: "f", code: "KeyT", altKey: true });
    expect(origin).toHaveFocus();
    rerender(<><button>새로 고침</button><Toaster hotkey={false} /></>);
    fireEvent.keyDown(document, { key: "t", code: "KeyT", altKey: true });
    expect(origin).toHaveFocus();
    expect(document.querySelector(".toaster")).not.toHaveAttribute("aria-keyshortcuts");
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

  it("a press released off the card leaves nothing behind: a later hover doesn't drag it", () => {
    render(<Toaster />);
    act(() => void toast("저장했습니다."));
    const card = document.querySelector<HTMLElement>(".toast")!;
    const before = card.style.translate;
    for (let i = 0; i < 3; i++) {
      fireEvent.pointerDown(card, { button: 0, buttons: 1, clientX: 100, clientY: 100 });
      fireEvent.pointerMove(document.body, { clientX: 100, clientY: 160, buttons: 1 });
      fireEvent.pointerUp(document.body, { clientX: 100, clientY: 160 });
    }
    fireEvent.pointerMove(card, { clientX: 140, clientY: 100, buttons: 0 });
    expect(card.style.translate).toBe(before);
    expect(card).not.toHaveAttribute("data-dragging");
    // A press whose release was lost entirely ends at the first move without a button.
    fireEvent.pointerDown(card, { button: 0, buttons: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(card, { clientX: 150, clientY: 100, buttons: 0 });
    fireEvent.pointerMove(card, { clientX: 160, clientY: 100, buttons: 1 });
    expect(card.style.translate).toBe(before);
  });

  it("a sideways drag still follows the pointer and a far one dismisses", () => {
    render(<Toaster />);
    act(() => void toast("저장했습니다."));
    const card = document.querySelector<HTMLElement>(".toast")!;
    fireEvent.pointerDown(card, { button: 0, buttons: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(card, { clientX: 140, clientY: 100, buttons: 1 });
    expect(card).toHaveAttribute("data-dragging");
    expect(card.style.translate).toMatch(/^40px/);
    fireEvent.pointerMove(card, { clientX: 220, clientY: 100, buttons: 1 });
    act(() => void fireEvent.pointerUp(card, { clientX: 220, clientY: 100 }));
    expect(live()).toEqual([]);
  });

  it("unmounting while hovered lets go of the pause, so the next Toaster's toasts still run out", () => {
    const { unmount } = render(<Toaster />);
    act(() => void toast("파일을 옮겼습니다."));
    fireEvent.pointerEnter(document.querySelector(".toast")!);
    expect(isPaused()).toBe(true);
    unmount();
    expect(isPaused()).toBe(false);
    render(<Toaster />);
    act(() => void vi.advanceTimersByTime(20000));
    expect(live()).toEqual([]);
  });

  it("focus lost with its card (dismissed or updated in code, no blur) lets go of the pause", () => {
    render(<Toaster />);
    const action = { label: "실행 취소", onClick: () => {} };
    let h!: ReturnType<typeof toast>;
    act(() => {
      toast("저장했습니다.");
      h = toast("파일을 옮겼습니다.", { action });
    });
    const focusAction = () => fireEvent.keyDown(document, { key: "t", code: "KeyT", altKey: true });
    focusAction();
    expect(screen.getByRole("button", { name: "실행 취소", hidden: true })).toHaveFocus();
    expect(isPaused()).toBe(true);
    // The update drops the action: the focused button goes away and focus with it.
    act(() => h.update("파일을 옮겼습니다.", { action: undefined }));
    expect(document.activeElement).toBe(document.body);
    expect(isPaused()).toBe(false);
    // Dismissed in code while its button has focus: once the card is gone, the other toast's clock runs again.
    act(() => h.update("파일을 옮겼습니다.", { action }));
    focusAction();
    expect(isPaused()).toBe(true);
    act(() => h.dismiss());
    act(() => void vi.advanceTimersByTime(1000));
    expect(live()).toEqual(["저장했습니다."]);
    expect(isPaused()).toBe(false);
    act(() => void vi.advanceTimersByTime(5000));
    expect(live()).toEqual([]);
  });

  it("re-measures a card when its message wraps differently (the window got narrower)", () => {
    const observed = new Set<Element>();
    let notify = () => {};
    class RO {
      constructor(cb: ResizeObserverCallback) { notify = () => cb([...observed].map((target) => ({ target }) as ResizeObserverEntry), this as unknown as ResizeObserver); }
      observe(el: Element) { observed.add(el); }
      unobserve(el: Element) { observed.delete(el); }
      disconnect() { observed.clear(); }
    }
    vi.stubGlobal("ResizeObserver", RO);
    let lines = 1;
    const spy = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("toast-body") ? 24 * lines + 24 : 0;
    });
    try {
      render(<Toaster />);
      act(() => void toast("파일 3개를 휴지통으로 옮겼습니다. 30일 뒤에 영구히 지워집니다."));
      const card = document.querySelector<HTMLElement>(".toast")!, host = document.querySelector<HTMLElement>(".toaster")!;
      expect(observed.has(card.querySelector(".toast-body")!)).toBe(true);
      expect(card.style.height).toBe("48px");
      // Narrower: the message takes two lines; the card and the host grow with it instead of clipping its first line.
      lines = 2;
      act(() => notify());
      expect(card.style.height).toBe("72px");
      expect(host.style.height).toBe("72px");
      act(() => toast.dismiss());
      act(() => void vi.advanceTimersByTime(1000));
      expect(observed.size).toBe(0);
    } finally {
      spy.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("a hidden tab holds every clock; coming back resumes from where each was", () => {
    let state: DocumentVisibilityState = "visible";
    const spy = vi.spyOn(document, "visibilityState", "get").mockImplementation(() => state);
    try {
      render(<Toaster />);
      act(() => void toast("실행 취소할 수 있습니다.", { action: { label: "실행 취소", onClick: () => {} } }));
      act(() => void vi.advanceTimersByTime(3000));
      state = "hidden";
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
      expect(isPaused()).toBe(true);
      act(() => void vi.advanceTimersByTime(60000));
      expect(live()).toEqual(["실행 취소할 수 있습니다."]);
      state = "visible";
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
      expect(isPaused()).toBe(false);
      act(() => void vi.advanceTimersByTime(4999));
      expect(live()).toEqual(["실행 취소할 수 있습니다."]);
      act(() => void vi.advanceTimersByTime(1));
      expect(live()).toEqual([]);
    } finally {
      spy.mockRestore();
    }
  });
});
