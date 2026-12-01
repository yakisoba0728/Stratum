import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { Popover } from "./Popover.js";
import { installPopoverShim } from "./test-popover.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

function Settings() {
  return (
    <Popover
      title="알림 설정"
      trigger={<button>알림</button>}
      content={
        <>
          <label><input type="checkbox" data-autofocus /> 메일로 받기</label>
          <label><input type="checkbox" /> 앱 푸시</label>
        </>
      }
      footer={<Popover.Close><button>완료</button></Popover.Close>}
    />
  );
}

describe("Popover", () => {
  it("is a dialog named by its title, toggled by its trigger", async () => {
    render(<Settings />);
    const trigger = screen.getByRole("button", { name: "알림" });
    const panel = document.getElementById(trigger.getAttribute("popovertarget")!)!;
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("popover", "auto");
    expect(panel).toHaveAttribute("role", "dialog");
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBe(panel);
    expect(panel).toHaveAccessibleName("알림 설정");
  });

  it("without a title it is named by its aria-label, else by its trigger", async () => {
    const { rerender } = render(<Popover trigger={<button id="filter-btn">필터</button>} content={<p>상태별로 거릅니다.</p>} />);
    const trigger = screen.getByRole("button", { name: "필터" });
    const panel = document.getElementById(trigger.getAttribute("popovertarget")!)!;
    await userEvent.click(trigger);
    expect(panel).toHaveAttribute("aria-labelledby", "filter-btn");
    expect(panel).toHaveAccessibleName("필터");
    rerender(<Popover trigger={<button id="filter-btn">필터</button>} aria-label="목록 필터" content={<p>상태별로 거릅니다.</p>} />);
    expect(panel).not.toHaveAttribute("aria-labelledby");
    expect(panel).toHaveAccessibleName("목록 필터");
  });

  it("moves focus to the marked control on open, and back to the trigger on close", async () => {
    render(<Settings />);
    const trigger = screen.getByRole("button", { name: "알림" });
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("checkbox", { name: "메일로 받기" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "완료" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("the title row's close button closes it; without a marked control the panel takes focus", async () => {
    render(<Popover aria-label="도움말" trigger={(p) => <button {...p}>?</button>} content={<p>설명</p>} title="도움말" />);
    const trigger = screen.getByRole("button", { name: "?" });
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog")).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("a marked control inside a nested popover that is still closed doesn't keep focus out: the panel takes it", async () => {
    // A date picker in the content is the common case: its closed calendar marks today's day with data-autofocus.
    render(
      <Popover
        aria-label="기간"
        trigger={<button>기간</button>}
        content={<Popover aria-label="달력" trigger={<button>시작일</button>} content={<button data-autofocus>15</button>} />}
      />,
    );
    const trigger = screen.getByRole("button", { name: "기간" });
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "기간" })).toHaveFocus();
  });

  it("passes over that hidden mark to one the author put further on", async () => {
    render(
      <Popover
        aria-label="필터"
        trigger={<button>필터</button>}
        content={
          <>
            <Popover aria-label="도움말" trigger={<button>?</button>} content={<input aria-label="도움말 검색" data-autofocus />} />
            <input aria-label="이름" data-autofocus />
          </>
        }
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "필터" }));
    expect(screen.getByRole("textbox", { name: "이름" })).toHaveFocus();
  });

  it("passes a ref and an id to the panel without losing its trigger", async () => {
    const ref = createRef<HTMLDivElement>();
    render(<Popover ref={ref} id="share-panel" aria-label="공유" trigger={<button>공유</button>} content={<p>링크</p>} />);
    const trigger = screen.getByRole("button", { name: "공유" });
    expect(ref.current).toBe(document.getElementById("share-panel"));
    expect(trigger).toHaveAttribute("popovertarget", "share-panel");
    expect(trigger).toHaveAttribute("aria-controls", "share-panel");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(ref.current).toHaveFocus();
  });

  it("uncontrolled: defaultOpen shows it on mount, and onOpenChange reports the user's changes", async () => {
    const onOpenChange = vi.fn();
    render(<Popover defaultOpen onOpenChange={onOpenChange} aria-label="필터" trigger={<button>필터</button>} content={<p>기간</p>} />);
    const trigger = screen.getByRole("button", { name: "필터" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("controlled: follows `open`, reports requests, and puts back a change the parent refuses", async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<Popover open={false} onOpenChange={onOpenChange} aria-label="일정" trigger={<button>일정</button>} content={<p>내일</p>} />);
    const trigger = screen.getByRole("button", { name: "일정" });
    // The parent keeps it closed: the click is reported, then undone.
    await userEvent.click(trigger);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    onOpenChange.mockClear();
    rerender(<Popover open onOpenChange={onOpenChange} aria-label="일정" trigger={<button>일정</button>} content={<p>내일</p>} />);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    rerender(<Popover open={false} onOpenChange={onOpenChange} aria-label="일정" trigger={<button>일정</button>} content={<p>내일</p>} />);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    // Changes made through the prop are not echoed back.
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("controlled with state: the trigger opens and closes it through the parent", async () => {
    function Controlled() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Popover open={open} onOpenChange={setOpen} aria-label="알림" trigger={<button>알림</button>} content={<p>새 알림 없음</p>} />
          <output>{String(open)}</output>
        </>
      );
    }
    render(<Controlled />);
    const trigger = screen.getByRole("button", { name: "알림" });
    await userEvent.click(trigger);
    expect(screen.getByRole("status")).toHaveTextContent("true");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    act(() => screen.getByRole("dialog").hidePopover());
    expect(screen.getByRole("status")).toHaveTextContent("false");
  });

  it("side, align and arrow: placed beside its trigger, the arrow at the trigger's centre, the placement in data attributes", async () => {
    render(<Popover side="end" align="center" arrow trigger={<button>속성</button>} content={<p>너비와 여백</p>} />);
    const trigger = screen.getByRole("button", { name: "속성" });
    trigger.getBoundingClientRect = () => ({ left: 100, right: 140, top: 200, bottom: 232, width: 40, height: 32, x: 100, y: 200, toJSON() {} });
    const panel = document.getElementById(trigger.getAttribute("popovertarget")!)!;
    const tip = panel.querySelector<HTMLElement>(":scope > .popover-arrow")!;
    expect(panel).toHaveAttribute("data-arrow");
    expect(tip).toHaveAttribute("aria-hidden", "true");
    await userEvent.click(trigger);
    expect(panel.dataset.side).toBe("right");
    expect(panel.dataset.align).toBe("center");
    expect(parseFloat(panel.style.left)).toBeGreaterThan(140);
    expect(tip.style.top).not.toBe("");
  });

  it("without arrow, no arrow and no data-arrow", () => {
    render(<Popover trigger={<button>보기</button>} content={<p>목록</p>} />);
    const panel = document.getElementById(screen.getByRole("button").getAttribute("popovertarget")!)!;
    expect(panel).not.toHaveAttribute("data-arrow");
    expect(panel.querySelector(".popover-arrow")).toBeNull();
  });
});
