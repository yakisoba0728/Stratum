import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CopyButton } from "./CopyButton.js";
import { copyText } from "./copy.js";

// fireEvent, not userEvent: userEvent.setup() puts its own clipboard stub on navigator.
const clipboard = (writeText: (t: string) => Promise<void>) =>
  Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn(writeText) }, configurable: true });

beforeEach(() => vi.stubGlobal("isSecureContext", true));
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "clipboard");
  Reflect.deleteProperty(document, "execCommand");
  vi.useRealTimers();
});

describe("CopyButton", () => {
  it("copies with the Clipboard API, shows the check, reads the result politely, and comes back", async () => {
    clipboard(async () => {});
    const onCopied = vi.fn();
    render(<CopyButton value="npm install @yakihyuk0728/stratum-ui" timeout={300} onCopied={onCopied} />);
    const b = screen.getByRole("button", { name: "복사" });
    expect(b).toHaveClass("copy-btn", "icon-btn");
    expect(b).toHaveAttribute("data-state", "idle");
    const live = screen.getByRole("status");
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live).toBeEmptyDOMElement();

    fireEvent.click(b);
    await waitFor(() => expect(b).toHaveAttribute("data-state", "copied"));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("npm install @yakihyuk0728/stratum-ui");
    expect(onCopied).toHaveBeenCalledWith("npm install @yakihyuk0728/stratum-ui");
    // The name never changes (the result is the live region's to say); the title follows it.
    expect(screen.getByRole("button", { name: "복사" })).toBe(b);
    expect(b).toHaveAttribute("title", "복사했습니다");
    await waitFor(() => expect(live).toHaveTextContent("복사했습니다"));
    await waitFor(() => expect(b).toHaveAttribute("data-state", "idle"));
    expect(b).toHaveAttribute("title", "복사");
  });

  it("reads the same result again on a second press", async () => {
    clipboard(async () => {});
    render(<CopyButton value="코드" />);
    const b = screen.getByRole("button"), live = screen.getByRole("status");
    fireEvent.click(b);
    await waitFor(() => expect(live).toHaveTextContent("복사했습니다"));
    fireEvent.click(b);
    // Emptied first, then written again: a change a screen reader announces.
    await waitFor(() => expect(live).toBeEmptyDOMElement());
    await waitFor(() => expect(live).toHaveTextContent("복사했습니다"));
  });

  it("calls a value function when pressed", async () => {
    clipboard(async () => {});
    let n = 0;
    render(<CopyButton value={() => `초대 링크 ${++n}`} />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith("초대 링크 1"));
  });

  it("falls back to the copy command and gives focus back", async () => {
    const exec = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", { value: exec, configurable: true });
    render(<CopyButton value="ABCD-1234" />);
    const b = screen.getByRole("button");
    b.focus();
    fireEvent.click(b);
    await waitFor(() => expect(b).toHaveAttribute("data-state", "copied"));
    expect(exec).toHaveBeenCalledWith("copy");
    expect(b).toHaveFocus();
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("when both ways are refused: the failure mark, the message read out and in the title, onCopyError", async () => {
    clipboard(() => Promise.reject(new Error("denied")));
    Object.defineProperty(document, "execCommand", { value: () => false, configurable: true });
    const onCopyError = vi.fn();
    render(<CopyButton value="x" onCopyError={onCopyError} failedLabel="복사하지 못했어요" />);
    const b = screen.getByRole("button");
    fireEvent.click(b);
    await waitFor(() => expect(b).toHaveAttribute("data-state", "failed"));
    expect(onCopyError).toHaveBeenCalledOnce();
    expect(b).toHaveAttribute("title", "복사하지 못했어요");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("복사하지 못했어요"));
  });

  it("a value function that throws is a failure", async () => {
    const onCopyError = vi.fn();
    render(<CopyButton value={() => { throw new Error("없음"); }} onCopyError={onCopyError} />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(onCopyError).toHaveBeenCalledOnce());
    expect(screen.getByRole("button")).toHaveAttribute("data-state", "failed");
  });

  it("showLabel is a Button whose labels share one cell; the name stays the label", async () => {
    clipboard(async () => {});
    render(<CopyButton value="x" showLabel label="링크 복사" copiedLabel="복사됨" />);
    const b = screen.getByRole("button", { name: "링크 복사" });
    expect(b).toHaveClass("copy-btn", "btn", "btn-secondary", "btn-sm");
    expect(b).not.toHaveAttribute("title");
    const labels = b.querySelector(".copy-btn-labels")!;
    expect(labels).toHaveAttribute("aria-hidden", "true");
    expect(labels.querySelector("[data-current]")).toHaveTextContent("링크 복사");
    fireEvent.click(b);
    await waitFor(() => expect(labels.querySelector("[data-current]")).toHaveTextContent("복사됨"));
    expect(screen.getByRole("button", { name: "링크 복사" })).toBe(b);
  });

  it("sizes and variants map to Button and IconButton classes; onClick can cancel the copy", () => {
    clipboard(async () => {});
    render(
      <>
        <CopyButton value="a" size="xs" />
        <CopyButton value="b" size="md" />
        <CopyButton value="c" showLabel size="md" variant="primary" />
        <CopyButton value="d" label="취소됨" onClick={(e) => e.preventDefault()} />
      </>,
    );
    const [xs, md, text, cancelled] = screen.getAllByRole("button");
    expect(xs).toHaveClass("icon-btn", "icon-btn-xs");
    expect(md).toHaveClass("icon-btn", "icon-btn-md");
    expect(text!.className).toBe("copy-btn btn");
    fireEvent.click(cancelled!);
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });

  it("disabled doesn't copy", () => {
    clipboard(async () => {});
    render(<CopyButton value="x" disabled />);
    fireEvent.click(screen.getByRole("button"));
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });

  it("clears its timers on unmount", async () => {
    vi.useFakeTimers();
    clipboard(async () => {});
    const { unmount } = render(<CopyButton value="x" />);
    await act(async () => { fireEvent.click(screen.getByRole("button")); });
    unmount();
    expect(() => vi.runAllTimers()).not.toThrow();
  });
});

describe("copyText", () => {
  it("puts the fallback textarea next to the given element (inside a modal it must not be inert)", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const near = host.appendChild(document.createElement("button"));
    let parent: Element | null = null;
    Object.defineProperty(document, "execCommand", { value: () => { parent = document.querySelector("textarea")!.parentElement; return true; }, configurable: true });
    expect(await copyText("x", near)).toBe(true);
    expect(parent).toBe(host);
    host.remove();
  });

  it("without the Clipboard API the copy command runs at once, inside the caller's gesture (not after an await)", async () => {
    const exec = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", { value: exec, configurable: true });
    const done = copyText("x");
    expect(exec).toHaveBeenCalledWith("copy");
    expect(await done).toBe(true);
  });

  it("when the permissions policy refuses clipboard-write it doesn't try the API: the copy command runs at once", async () => {
    clipboard(() => Promise.reject(new Error("blocked by permissions policy")));
    const exec = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", { value: exec, configurable: true });
    const allowsFeature = vi.fn((f: string) => f !== "clipboard-write");
    Object.defineProperty(document, "featurePolicy", { value: { allowsFeature }, configurable: true });
    try {
      const done = copyText("x");
      expect(exec).toHaveBeenCalledWith("copy");
      expect(await done).toBe(true);
      expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
      expect(allowsFeature).toHaveBeenCalledWith("clipboard-write");
    } finally {
      Reflect.deleteProperty(document, "featurePolicy");
    }
  });

  it("a policy that allows it (or none to ask) leaves the API first; a write it refuses later still falls back", async () => {
    clipboard(() => Promise.reject(new Error("denied")));
    const exec = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", { value: exec, configurable: true });
    Object.defineProperty(document, "featurePolicy", { value: { allowsFeature: () => true }, configurable: true });
    try {
      const done = copyText("x");
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith("x");
      expect(exec).not.toHaveBeenCalled();
      expect(await done).toBe(true);
      expect(exec).toHaveBeenCalledWith("copy");
    } finally {
      Reflect.deleteProperty(document, "featurePolicy");
    }
  });

  it("without a secure context it skips the Clipboard API", async () => {
    vi.stubGlobal("isSecureContext", false);
    clipboard(async () => {});
    Object.defineProperty(document, "execCommand", { value: () => true, configurable: true });
    expect(await copyText("x")).toBe(true);
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });
});
