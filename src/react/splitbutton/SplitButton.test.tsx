import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { createRef, useState } from "react";
import { SplitButton } from "./SplitButton.js";
import { Menu } from "../menu/index.js";
import { LocaleProvider } from "../locale/index.js";
import { installPopoverShim } from "../popover/test-popover.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const menuOf = (trigger: HTMLElement) => document.getElementById(trigger.getAttribute("popovertarget")!)!;

function Save({ onSave = () => {}, onDraft = () => {}, ...props }: { onSave?: () => void; onDraft?: () => void } & Partial<Parameters<typeof SplitButton>[0]>) {
  return (
    <SplitButton
      onClick={onSave}
      menu={
        <>
          <Menu.Item onSelect={onDraft}>임시 저장</Menu.Item>
          <Menu.Item>저장하고 닫기</Menu.Item>
        </>
      }
      {...props}
    >
      저장
    </SplitButton>
  );
}

describe("SplitButton", () => {
  it("two buttons in a group: the main action, and a menu button named after it", () => {
    render(<Save />);
    const group = screen.getByRole("group");
    expect(group).toHaveClass("btn-group", "split-btn");
    const main = screen.getByRole("button", { name: "저장" });
    const more = screen.getByRole("button", { name: "저장 옵션 더 보기" });
    expect(main).toHaveClass("btn", "split-btn-main");
    expect(more).toHaveClass("btn", "split-btn-menu");
    expect(more).toHaveAttribute("aria-haspopup", "menu");
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(menuOf(more)).toHaveAccessibleName("저장 옵션 더 보기");
  });

  it("the main button runs its action; the chevron opens the menu and a pick returns focus to it", () => {
    const onSave = vi.fn(), onDraft = vi.fn();
    render(<Save onSave={onSave} onDraft={onDraft} />);
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    const more = screen.getByRole("button", { name: "저장 옵션 더 보기" });
    fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toHaveTextContent("임시 저장");
    fireEvent.click(screen.getByRole("menuitem", { name: "임시 저장" }));
    expect(onDraft).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(more).toHaveFocus();
  });

  it("ArrowUp on the chevron opens the menu on its last row", () => {
    render(<Save />);
    const more = screen.getByRole("button", { name: "저장 옵션 더 보기" });
    more.focus();
    fireEvent.keyDown(more, { key: "ArrowUp" });
    expect(document.activeElement).toHaveTextContent("저장하고 닫기");
  });

  it("menuLabel is the whole name; English from LocaleProvider", () => {
    render(
      <>
        <Save menuLabel="저장 방식" />
        <LocaleProvider locale="en"><SplitButton menu={<Menu.Item>Draft</Menu.Item>}>Send</SplitButton></LocaleProvider>
      </>,
    );
    expect(screen.getByRole("button", { name: "저장 방식" })).not.toHaveAttribute("aria-labelledby");
    expect(screen.getByRole("button", { name: "Send More options" })).toBeInTheDocument();
  });

  it("variant and size reach both buttons; className and style go to the group; ref and native props to the main button", () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Save variant="secondary" size="sm" className="mine" style={{ marginTop: 4 }} ref={ref} type="submit" form="f" name="intent" value="save" />);
    const group = screen.getByRole("group");
    expect(group).toHaveClass("mine");
    expect(group.style.marginTop).toBe("4px");
    const main = screen.getByRole("button", { name: "저장" });
    expect(ref.current).toBe(main);
    expect(main).toHaveAttribute("type", "submit");
    expect(main).toHaveAttribute("form", "f");
    expect(main).toHaveAttribute("name", "intent");
    for (const b of screen.getAllByRole("button")) expect(b).toHaveClass("btn-secondary", "btn-sm");
  });

  it("disabled disables both; menuDisabled only the chevron", () => {
    const { rerender } = render(<Save disabled />);
    for (const b of screen.getAllByRole("button")) expect(b).toBeDisabled();
    rerender(<Save menuDisabled />);
    expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "저장 옵션 더 보기" })).toBeDisabled();
  });

  it("loading: a spinner in the main button, presses ignored; the chevron stays focusable but won't open", () => {
    const onSave = vi.fn();
    render(<Save onSave={onSave} loading />);
    const main = screen.getByRole("button", { name: "저장" });
    expect(main).toHaveAttribute("aria-busy", "true");
    expect(main.querySelector(".btn-spinner")).not.toBeNull();
    fireEvent.click(main);
    expect(onSave).not.toHaveBeenCalled();
    const more = screen.getByRole("button", { name: "저장 옵션 더 보기" });
    expect(more).toBeEnabled();
    expect(more).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(more);
    more.focus();
    fireEvent.keyDown(more, { key: "ArrowDown" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more).toHaveFocus();
  });

  it("controlled open", () => {
    function Controlled() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Save open={open} onOpenChange={setOpen} />
          <output>{String(open)}</output>
        </>
      );
    }
    render(<Controlled />);
    fireEvent.click(screen.getByRole("button", { name: "저장 옵션 더 보기" }));
    expect(screen.getByRole("status")).toHaveTextContent("true");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "저장 옵션 더 보기" }));
    expect(screen.getByRole("status")).toHaveTextContent("false");
  });
});
