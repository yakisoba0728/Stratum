import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { useLayoutEffect, useRef, useState } from "react";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { Tour, type TourStep } from "./index.js";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); this.dataset.shownModal = ""; };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };
});
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

function App(props: Partial<Parameters<typeof Tour>[0]> & { steps?: TourStep[] }) {
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const steps: TourStep[] = props.steps ?? [
    { target: search, title: "검색", description: "주문 번호나 고객 이름으로 찾습니다." },
    { target: "#export", title: "내보내기", description: "지금 목록을 CSV로 받습니다.", side: "top" },
    { title: "준비 끝", description: "언제든 도움말에서 다시 볼 수 있습니다." },
  ];
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>둘러보기</button>
      <input ref={search} aria-label="주문 검색" />
      <button id="export" type="button">내보내기</button>
      <Tour steps={steps} open={open} onOpenChange={setOpen} {...props} />
    </>
  );
}

const dialog = () => screen.getByRole("dialog");

describe("Tour", () => {
  it("opens as a modal dialog named by the step's title, with the progress, and focuses 다음", async () => {
    render(<App />);
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "둘러보기" }));
    expect(dialog()).toHaveAccessibleName("검색");
    expect(dialog()).toHaveAccessibleDescription("주문 번호나 고객 이름으로 찾습니다.");
    expect(dialog()).toHaveAttribute("data-shown-modal");
    expect(dialog()).toHaveTextContent("1 / 3");
    expect(screen.getByText("3단계 중 1단계")).toHaveClass("sr-only");
    expect(screen.getByRole("button", { name: "다음" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "이전" })).toBeNull();
    expect(screen.getByRole("button", { name: "건너뛰기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "닫기" })).toBeInTheDocument();
  });

  it("is up with focus inside in the very commit that opens it (a key pressed right after the click reaches it)", async () => {
    const seen: string[] = [];
    // A parent's layout effect runs after its children's in the same commit: by then the dialog must be open, focused.
    function Probe() {
      const [open, setOpen] = useState(false);
      useLayoutEffect(() => {
        if (open) seen.push(`${!!document.querySelector("dialog.tour[open]")} ${document.activeElement?.textContent}`);
      }, [open]);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>둘러보기</button>
          <Tour steps={[{ title: "안내", description: "설명" }]} open={open} onOpenChange={setOpen} />
        </>
      );
    }
    render(<Probe />);
    await userEvent.click(screen.getByRole("button", { name: "둘러보기" }));
    expect(seen[0]).toBe("true 완료");
  });

  it("다음/이전 walk the steps (focus stays on the button); the last step says 완료 and finishing closes, focus back to the opener", async () => {
    const onFinish = vi.fn();
    const onStepChange = vi.fn();
    render(<App onFinish={onFinish} onStepChange={onStepChange} />);
    await userEvent.click(screen.getByRole("button", { name: "둘러보기" }));
    await userEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(dialog()).toHaveAccessibleName("내보내기");
    expect(dialog()).toHaveTextContent("2 / 3");
    expect(onStepChange).toHaveBeenLastCalledWith(1);
    expect(screen.getByRole("button", { name: "다음" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "이전" }));
    expect(dialog()).toHaveAccessibleName("검색");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(dialog()).toHaveAccessibleName("준비 끝");
    expect(screen.queryByRole("button", { name: "건너뛰기" })).toBeNull();
    // No target: a dialog in the middle.
    expect(document.querySelector(".tour-bubble")).toHaveAttribute("data-center");
    await userEvent.click(screen.getByRole("button", { name: "완료" }));
    expect(onFinish).toHaveBeenCalledTimes(1);
    await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "둘러보기" })).toHaveFocus();
  });

  it("Escape, 건너뛰기 and the close button close it; reopening starts over", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: "둘러보기" }));
    await userEvent.click(screen.getByRole("button", { name: "다음" }));
    await userEvent.keyboard("{Escape}");
    await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "둘러보기" }));
    expect(dialog()).toHaveAccessibleName("검색");
    await userEvent.click(screen.getByRole("button", { name: "건너뛰기" }));
    await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "둘러보기" }));
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("places the cut-out over the target with padding, and the bubble beside it", async () => {
    const orig = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      const r = this.getAttribute("aria-label") === "주문 검색" ? { x: 100, y: 50, w: 200, h: 40 } : { x: 0, y: 0, w: 0, h: 0 };
      return { x: r.x, y: r.y, left: r.x, top: r.y, width: r.w, height: r.h, right: r.x + r.w, bottom: r.y + r.h, toJSON() {} } as DOMRect;
    };
    try {
      render(<App padding={6} />);
      await userEvent.click(screen.getByRole("button", { name: "둘러보기" }));
      const d = dialog();
      expect(d.style.getPropertyValue("--tour-x")).toBe("94px");
      expect(d.style.getPropertyValue("--tour-y")).toBe("44px");
      expect(d.style.getPropertyValue("--tour-w")).toBe("212px");
      expect(d.style.getPropertyValue("--tour-h")).toBe("52px");
      const bubble = document.querySelector<HTMLElement>(".tour-bubble")!;
      expect(bubble).not.toHaveAttribute("data-center");
      expect(bubble.dataset.side).toBe("bottom");
    } finally {
      Element.prototype.getBoundingClientRect = orig;
    }
  });

  it("scrolls a target that is off screen into view", async () => {
    const spy = vi.fn();
    const orig = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = spy;
    const origRect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      const y = this.id === "export" ? 2000 : 10;
      return { x: 10, y, left: 10, top: y, width: 50, height: 20, right: 60, bottom: y + 20, toJSON() {} } as DOMRect;
    };
    try {
      render(<App />);
      await userEvent.click(screen.getByRole("button", { name: "둘러보기" }));
      expect(spy).not.toHaveBeenCalled();
      await userEvent.click(screen.getByRole("button", { name: "다음" }));
      expect(spy).toHaveBeenCalledWith({ block: "center", inline: "nearest", behavior: "auto" });
    } finally {
      Element.prototype.scrollIntoView = orig;
      Element.prototype.getBoundingClientRect = origRect;
    }
  });

  it("non-modal: shown without showModal, the page stays usable", async () => {
    render(<App modal={false} />);
    await userEvent.click(screen.getByRole("button", { name: "둘러보기" }));
    expect(dialog()).not.toHaveAttribute("data-shown-modal");
    expect(dialog()).not.toHaveAttribute("data-modal");
    await userEvent.type(screen.getByRole("textbox", { name: "주문 검색" }), "1042");
    expect(screen.getByRole("textbox", { name: "주문 검색" })).toHaveValue("1042");
    expect(dialog()).toBeInTheDocument();
  });

  it("controlled step: the parent decides", async () => {
    function C() {
      const [step, setStep] = useState(1);
      return <><Tour steps={[{ title: "가" }, { title: "나" }, { title: "다" }]} defaultOpen step={step} onStepChange={(s) => setStep(Math.min(s, 1))} /><output>{step}</output></>;
    }
    render(<C />);
    expect(await screen.findByRole("dialog")).toHaveAccessibleName("나");
    await userEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(dialog()).toHaveAccessibleName("나");
  });

  it("passes className and native props, forwards ref; English; renders nothing on the server", async () => {
    const ref = { current: null as HTMLDialogElement | null };
    render(
      <LocaleProvider locale="en">
        <Tour ref={ref} className="mine" data-x="1" defaultOpen steps={[{ title: "Search" }, { title: "Export" }]} />
      </LocaleProvider>,
    );
    const d = await screen.findByRole("dialog");
    expect(ref.current).toBe(d);
    expect(d).toHaveClass("tour", "mine");
    expect(d).toHaveAttribute("data-x", "1");
    expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Skip" })).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
    expect(renderToString(<Tour defaultOpen steps={[{ title: "가" }]} />)).toBe("");
  });
});
