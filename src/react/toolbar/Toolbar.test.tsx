import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Toolbar, ToolbarGroup, ToolbarSeparator } from "./Toolbar.js";
import { Button, IconButton } from "../button/Button.js";
import { Toggle } from "../toggle/Toggle.js";
import { ToggleGroup } from "../toggle/ToggleGroup.js";

const Icon = () => <svg aria-hidden />;

function Editor({ dir, orientation, loop }: { dir?: "rtl"; orientation?: "vertical"; loop?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <div dir={dir}>
      <button>앞</button>
      <Toolbar aria-label="서식" orientation={orientation} loop={loop}>
        <ToolbarGroup aria-label="글자">
          <Toggle icon={<Icon />} label="굵게" />
          <Toggle icon={<Icon />} label="기울임" />
        </ToolbarGroup>
        <ToolbarSeparator />
        <ToggleGroup type="single" aria-label="정렬" defaultValue="center">
          <ToggleGroup.Item value="left" icon={<Icon />} label="왼쪽 정렬" />
          <ToggleGroup.Item value="center" icon={<Icon />} label="가운데 정렬" />
          <ToggleGroup.Item value="right" icon={<Icon />} label="오른쪽 정렬" disabled />
        </ToggleGroup>
        <Toolbar.Separator />
        <IconButton icon={<Icon />} label="링크" disabled={busy} />
        <Button variant="secondary" size="sm" onClick={() => setBusy((b) => !b)}>저장</Button>
      </Toolbar>
      <button>뒤</button>
    </div>
  );
}
const names = ["굵게", "기울임", "왼쪽 정렬", "가운데 정렬", "링크", "저장"];
const stops = () => names.map((n) => screen.getByRole("button", { name: n }).getAttribute("tabindex"));

describe("Toolbar", () => {
  it("a named toolbar with an orientation; groups and separators across it", () => {
    render(<Editor />);
    const bar = screen.getByRole("toolbar", { name: "서식" });
    expect(bar).toHaveAttribute("aria-orientation", "horizontal");
    expect(screen.getByRole("group", { name: "글자" })).toHaveClass("toolbar-group");
    for (const s of screen.getAllByRole("separator")) expect(s).toHaveAttribute("aria-orientation", "vertical");
  });

  it("has a Korean name by default; aria-labelledby replaces it", () => {
    render(<><Toolbar><Button>a</Button></Toolbar><h2 id="t">파일</h2><Toolbar aria-labelledby="t"><Button>b</Button></Toolbar></>);
    const [plain, labelled] = screen.getAllByRole("toolbar");
    expect(plain).toHaveAccessibleName("도구 모음");
    expect(labelled).toHaveAccessibleName("파일");
    expect(labelled).not.toHaveAttribute("aria-label");
  });

  it("one tab stop across buttons, toggles and a ToggleGroup's items; arrows move, wrap; Home/End", async () => {
    render(<Editor />);
    expect(stops()).toEqual(["0", "-1", "-1", "-1", "-1", "-1"]);
    await userEvent.click(screen.getByRole("button", { name: "앞" }));
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "굵게" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "뒤" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    for (const [key, name] of [
      ["{ArrowRight}", "기울임"], ["{ArrowRight}", "왼쪽 정렬"], ["{ArrowRight}", "가운데 정렬"],
      ["{ArrowRight}", "링크"], // the disabled item of the group is skipped
      ["{ArrowRight}", "저장"], ["{ArrowRight}", "굵게"], ["{ArrowLeft}", "저장"], ["{Home}", "굵게"], ["{End}", "저장"],
    ] as const) {
      await userEvent.keyboard(key);
      expect(screen.getByRole("button", { name })).toHaveFocus();
    }
    // Coming back lands on the control focused last.
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "앞" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "저장" })).toHaveFocus();
    expect(stops()).toEqual(["-1", "-1", "-1", "-1", "-1", "0"]);
  });

  it("Space presses a toggle and an item without moving focus or the stop", async () => {
    render(<Editor />);
    const left = screen.getByRole("button", { name: "왼쪽 정렬" });
    left.focus();
    await userEvent.keyboard(" ");
    expect(left).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "가운데 정렬" })).toHaveAttribute("aria-pressed", "false");
    expect(left).toHaveAttribute("tabindex", "0");
  });

  it("RTL mirrors ←/→", async () => {
    render(<Editor dir="rtl" />);
    screen.getByRole("button", { name: "굵게" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("button", { name: "기울임" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(screen.getByRole("button", { name: "저장" })).toHaveFocus();
  });

  it("vertical: ↑/↓ move, ←/→ do nothing; separators lie across", async () => {
    render(<Editor orientation="vertical" loop={false} />);
    expect(screen.getByRole("toolbar")).toHaveAttribute("aria-orientation", "vertical");
    for (const s of screen.getAllByRole("separator")) expect(s).toHaveAttribute("aria-orientation", "horizontal");
    const bold = screen.getByRole("button", { name: "굵게" });
    bold.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowUp}");
    expect(bold).toHaveFocus(); // no wrap with loop={false}
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "기울임" })).toHaveFocus();
  });

  it("a text field keeps its caret keys and Home/End; at its edge the arrow moves on", async () => {
    render(
      <Toolbar aria-label="검색">
        <Button>필터</Button>
        <input aria-label="검색어" defaultValue="결제" />
        <select aria-label="범위"><option>전체</option><option>제목</option></select>
        <Button>찾기</Button>
      </Toolbar>,
    );
    const input = screen.getByRole<HTMLInputElement>("textbox");
    // Reached by arrows from a button, like any control.
    screen.getByRole("button", { name: "필터" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(input).toHaveFocus();
    input.setSelectionRange(1, 1);
    await userEvent.keyboard("{ArrowRight}");
    expect(input).toHaveFocus(); // the caret moved to the end
    await userEvent.keyboard("{Home}");
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0);
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("button", { name: "필터" })).toHaveFocus(); // at the start: back to the previous control
    await userEvent.keyboard("{ArrowRight}");
    input.setSelectionRange(2, 2);
    await userEvent.keyboard("{ArrowRight}");
    const select = screen.getByRole("combobox", { name: "범위" });
    expect(select).toHaveFocus(); // at the end: on to the next
    // A select keeps every arrow.
    await userEvent.keyboard("{ArrowRight}");
    expect(select).toHaveFocus();
  });

  it("a control disabled or added later is taken out of or into the order without the toolbar rendering", async () => {
    function Live() {
      const [more, setMore] = useState(false);
      return (
        <Toolbar aria-label="파일">
          <Button onClick={() => setMore(true)}>더 보기</Button>
          {more && <Button>내보내기</Button>}
        </Toolbar>
      );
    }
    render(<Live />);
    await userEvent.click(screen.getByRole("button", { name: "더 보기" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "내보내기" })).toHaveAttribute("tabindex", "-1"));
  });

  it("controls inside a popup in the toolbar are not part of it", () => {
    render(
      <Toolbar aria-label="보기">
        <Button>정렬</Button>
        <div popover="manual"><button>이름</button></div>
        <Button>필터</Button>
      </Toolbar>,
    );
    expect(screen.getByRole("button", { name: "이름", hidden: true })).not.toHaveAttribute("tabindex");
    expect(screen.getByRole("button", { name: "필터" })).toHaveAttribute("tabindex", "-1");
  });

  it("a pointer press moves the stop even when the press doesn't focus (Safari doesn't focus clicked buttons)", () => {
    render(<Editor />);
    // pointerdown only: no focus event, as in WebKit.
    fireEvent.pointerDown(screen.getByRole("button", { name: "저장" }));
    expect(stops()).toEqual(["-1", "-1", "-1", "-1", "-1", "0"]);
    // A press on an icon inside the control counts for the control.
    fireEvent.pointerDown(screen.getByRole("button", { name: "링크" }).querySelector("svg")!);
    expect(screen.getByRole("button", { name: "링크" })).toHaveAttribute("tabindex", "0");
    // A click on a ToggleGroup item (no focus) makes it the stop as well.
    fireEvent.pointerDown(screen.getByRole("button", { name: "왼쪽 정렬" }));
    expect(screen.getByRole("button", { name: "왼쪽 정렬" })).toHaveAttribute("tabindex", "0");
  });

  it("the stop moves off a control that becomes disabled", async () => {
    render(<Editor />);
    const link = screen.getByRole("button", { name: "링크" });
    link.focus();
    expect(link).toHaveAttribute("tabindex", "0");
    // Straight on the DOM, so only the toolbar's observer can notice.
    (link as HTMLButtonElement).disabled = true;
    await waitFor(() => expect(screen.getByRole("button", { name: "굵게" })).toHaveAttribute("tabindex", "0"));
  });
});
