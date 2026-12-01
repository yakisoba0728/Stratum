import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { useState } from "react";
import { Toggle } from "./Toggle.js";
import { ToggleGroup, ToggleGroupItem } from "./ToggleGroup.js";

const Bold = () => <svg data-testid="bold" aria-hidden />;

describe("Toggle", () => {
  it("is a pressed button (aria-pressed) that flips on click, Space and Enter", async () => {
    const onPressedChange = vi.fn();
    render(<Toggle onPressedChange={onPressedChange}>알림 고정</Toggle>);
    const b = screen.getByRole("button", { name: "알림 고정" });
    expect(b).toHaveAttribute("aria-pressed", "false");
    expect(b).toHaveAttribute("type", "button");
    expect(b.className).toBe("toggle");
    await userEvent.click(b);
    expect(b).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard(" ");
    expect(b).toHaveAttribute("aria-pressed", "false");
    await userEvent.keyboard("{Enter}");
    expect(b).toHaveAttribute("aria-pressed", "true");
    expect(onPressedChange.mock.calls).toEqual([[true], [false], [true]]);
  });

  it("controlled: follows `pressed` and only asks", async () => {
    const onPressedChange = vi.fn();
    const { rerender } = render(<Toggle pressed={false} onPressedChange={onPressedChange}>음소거</Toggle>);
    const b = screen.getByRole("button");
    await userEvent.click(b);
    expect(onPressedChange).toHaveBeenCalledWith(true);
    expect(b).toHaveAttribute("aria-pressed", "false");
    rerender(<Toggle pressed onPressedChange={onPressedChange}>음소거</Toggle>);
    expect(b).toHaveAttribute("aria-pressed", "true");
  });

  it("icon-only: the label names it (and is its title), it is square; sizes like Button/IconButton", () => {
    render(
      <>
        <Toggle icon={<Bold />} label="굵게" defaultPressed />
        <Toggle icon={<Bold />} label="굵게 크게" size="md" />
        <Toggle size="sm" icon={<Bold />}>필터</Toggle>
        <Toggle size="xs">작게</Toggle>
      </>,
    );
    const icon = screen.getByRole("button", { name: "굵게" });
    expect(icon).toHaveAttribute("title", "굵게");
    expect(icon).toHaveAttribute("aria-pressed", "true");
    expect(icon.className).toBe("toggle toggle-sm toggle-icon");
    expect(screen.getByRole("button", { name: "굵게 크게" }).className).toBe("toggle toggle-icon");
    const text = screen.getByRole("button", { name: "필터" });
    expect(text.className).toBe("toggle toggle-sm");
    expect(text).not.toHaveAttribute("aria-label");
    expect(screen.getByRole("button", { name: "작게" }).className).toBe("toggle toggle-xs");
  });

  it("onClick can cancel; disabled doesn't flip", async () => {
    render(<><Toggle onClick={(e) => e.preventDefault()}>취소</Toggle><Toggle disabled>꺼짐</Toggle></>);
    await userEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(screen.getByRole("button", { name: "취소" })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(screen.getByRole("button", { name: "꺼짐" }));
    expect(screen.getByRole("button", { name: "꺼짐" })).toHaveAttribute("aria-pressed", "false");
  });
});

const Align = (props: Partial<Parameters<typeof ToggleGroup>[0]> & { onValueChange?: (v: string | null) => void; deselectable?: boolean; value?: string | null; defaultValue?: string | null }) => (
  <ToggleGroup type="single" aria-label="정렬" {...(props as object)}>
    <ToggleGroup.Item value="left">왼쪽</ToggleGroup.Item>
    <ToggleGroup.Item value="center">가운데</ToggleGroup.Item>
    <ToggleGroup.Item value="right" disabled>오른쪽</ToggleGroup.Item>
    <ToggleGroup.Item value="justify">양쪽</ToggleGroup.Item>
  </ToggleGroup>
);

describe("ToggleGroup single", () => {
  it("a named group of pressed buttons; pressing one releases the other, pressing it again lets go", async () => {
    const onValueChange = vi.fn();
    render(<Align onValueChange={onValueChange} />);
    const group = screen.getByRole("group", { name: "정렬" });
    expect(group).toHaveAttribute("data-type", "single");
    const [left, center] = [screen.getByRole("button", { name: "왼쪽" }), screen.getByRole("button", { name: "가운데" })];
    await userEvent.click(left);
    expect(left).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(center);
    expect(left).toHaveAttribute("aria-pressed", "false");
    expect(center).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(center);
    expect(center).toHaveAttribute("aria-pressed", "false");
    expect(onValueChange.mock.calls).toEqual([["left"], ["center"], [null]]);
  });

  it("deselectable={false} keeps one pressed", async () => {
    const onValueChange = vi.fn();
    render(<Align defaultValue="center" deselectable={false} onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("button", { name: "가운데" }));
    expect(screen.getByRole("button", { name: "가운데" })).toHaveAttribute("aria-pressed", "true");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("controlled: follows value and only asks", async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Align value="left" onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("button", { name: "양쪽" }));
    expect(onValueChange).toHaveBeenCalledWith("justify");
    expect(screen.getByRole("button", { name: "왼쪽" })).toHaveAttribute("aria-pressed", "true");
    rerender(<Align value={null} onValueChange={onValueChange} />);
    expect(screen.getByRole("button", { name: "왼쪽" })).toHaveAttribute("aria-pressed", "false");
  });

  it("one tab stop on the pressed item; arrows move focus (not the value) over enabled items, wrapping; Home/End", async () => {
    render(<><button>앞</button><Align defaultValue="center" /><button>뒤</button></>);
    const [left, center, right, justify] = ["왼쪽", "가운데", "오른쪽", "양쪽"].map((n) => screen.getByRole("button", { name: n }));
    expect([left, center, right, justify].map((b) => b!.tabIndex)).toEqual([-1, 0, -1, -1]);
    await userEvent.click(screen.getByRole("button", { name: "앞" }));
    await userEvent.tab();
    expect(center).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(justify).toHaveFocus(); // the disabled one is skipped
    expect(center).toHaveAttribute("aria-pressed", "true");
    await userEvent.keyboard("{ArrowRight}");
    expect(left).toHaveFocus(); // wraps
    await userEvent.keyboard("{ArrowLeft}");
    expect(justify).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(left).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(justify).toHaveFocus();
    await userEvent.keyboard(" ");
    expect(justify).toHaveAttribute("aria-pressed", "true");
    // The item focused last keeps the stop: Tab out and Shift+Tab back.
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "뒤" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(justify).toHaveFocus();
    expect([left, center, right, justify].map((b) => b!.tabIndex)).toEqual([-1, -1, -1, 0]);
  });

  it("a click moves the stop even without focus (Safari doesn't focus clicked buttons)", () => {
    render(<ToggleGroup type="multiple" aria-label="서식" defaultValue={["a"]}>
      <ToggleGroup.Item value="a">A</ToggleGroup.Item>
      <ToggleGroup.Item value="b">B</ToggleGroup.Item>
      <ToggleGroup.Item value="c">C</ToggleGroup.Item>
    </ToggleGroup>);
    // fireEvent.click: a click with no focus event, as in WebKit. Unpressing C still leaves it the stop.
    fireEvent.click(screen.getByRole("button", { name: "C" }));
    fireEvent.click(screen.getByRole("button", { name: "C" }));
    expect(screen.getAllByRole("button").map((b) => b.tabIndex)).toEqual([-1, -1, 0]);
  });

  it("with nothing pressed the first enabled item is the stop, also in the server's HTML", () => {
    const html = renderToString(<Align />);
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html).toMatch(/tabindex="0"[^>]*>왼쪽|>왼쪽<\/button>/);
    render(<Align />);
    expect(screen.getByRole("button", { name: "왼쪽" })).toHaveAttribute("tabindex", "0");
  });

  it("loop={false} stops at the ends; vertical uses ↑/↓ and ignores ←/→", async () => {
    render(<Align loop={false} orientation="vertical" defaultValue="left" />);
    const left = screen.getByRole("button", { name: "왼쪽" });
    left.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(left).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(left).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "가운데" })).toHaveFocus();
    expect(screen.getByRole("group")).toHaveAttribute("data-orientation", "vertical");
  });

  it("RTL: ← moves toward the end", async () => {
    render(<div dir="rtl"><Align defaultValue="left" /></div>);
    screen.getByRole("button", { name: "왼쪽" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("button", { name: "가운데" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "왼쪽" })).toHaveFocus();
  });

  it("RTL from the group's own dir prop", async () => {
    render(
      <ToggleGroup type="single" aria-label="정렬" dir="rtl" defaultValue="center">
        <ToggleGroup.Item value="left">왼쪽</ToggleGroup.Item>
        <ToggleGroup.Item value="center">가운데</ToggleGroup.Item>
        <ToggleGroup.Item value="right">오른쪽</ToggleGroup.Item>
      </ToggleGroup>,
    );
    expect(screen.getByRole("group")).toHaveAttribute("dir", "rtl");
    // From the middle, so wrapping can't pass for mirroring: ← goes on to the next item (the end), → back to the first.
    screen.getByRole("button", { name: "가운데" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("button", { name: "오른쪽" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(screen.getByRole("button", { name: "왼쪽" })).toHaveFocus();
  });

  it("the group draws the pressed background once mounted (data-thumb), and hides it with nothing pressed", async () => {
    render(<Align defaultValue="left" />);
    const group = screen.getByRole("group");
    expect(group).toHaveAttribute("data-thumb");
    expect(group).not.toHaveAttribute("data-empty");
    expect(group.style.getPropertyValue("--toggle-w")).toBe("0px"); // jsdom has no layout
    await userEvent.click(screen.getByRole("button", { name: "왼쪽" }));
    expect(group).toHaveAttribute("data-empty");
    // The server's HTML has no thumb: the pressed item paints its own background until then.
    expect(renderToString(<Align defaultValue="left" />)).not.toContain("data-thumb");
  });

  it("disabled group disables every item", () => {
    render(<Align disabled />);
    for (const b of screen.getAllByRole("button")) expect(b).toBeDisabled();
  });
});

describe("ToggleGroup multiple", () => {
  const Format = (props: { name?: string; defaultValue?: string[]; value?: string[]; onValueChange?: (v: string[]) => void }) => (
    <ToggleGroup type="multiple" aria-label="서식" size="xs" {...props}>
      <ToggleGroupItem value="bold" icon={<Bold />} label="굵게" />
      <ToggleGroupItem value="italic" icon={<Bold />} label="기울임" />
      <ToggleGroupItem value="underline" icon={<Bold />} label="밑줄" />
    </ToggleGroup>
  );

  it("presses any number of items; values keep the order they were pressed in", async () => {
    const onValueChange = vi.fn();
    render(<Format onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("button", { name: "밑줄" }));
    await userEvent.click(screen.getByRole("button", { name: "굵게" }));
    await userEvent.click(screen.getByRole("button", { name: "밑줄" }));
    expect(onValueChange.mock.calls).toEqual([[["underline"]], [["underline", "bold"]], [["bold"]]]);
    expect(screen.getByRole("button", { name: "굵게" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "굵게" })).toHaveClass("toggle", "toggle-xs", "toggle-icon");
    // No gliding background in multiple mode: each pressed item paints its own.
    expect(screen.getByRole("group")).not.toHaveAttribute("data-thumb");
  });

  it("the first pressed item is the stop", () => {
    render(<Format defaultValue={["italic", "underline"]} />);
    expect(screen.getAllByRole("button").map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
  });

  it("with a name, submits a hidden input per value, and a form reset brings the default back", async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    const { container } = render(
      <form onSubmit={onSubmit}>
        <Format name="style" defaultValue={["bold"]} />
        <button type="reset">되돌리기</button>
      </form>,
    );
    const form = container.querySelector("form")!;
    await userEvent.click(screen.getByRole("button", { name: "기울임" }));
    expect(new FormData(form).getAll("style")).toEqual(["bold", "italic"]);
    await userEvent.click(screen.getByRole("button", { name: "되돌리기" }));
    await waitFor(() => expect(new FormData(form).getAll("style")).toEqual(["bold"]));
    expect(screen.getByRole("button", { name: "기울임" })).toHaveAttribute("aria-pressed", "false");
  });

  it("a controlled group goes back on a form reset to the value it mounted with, through onValueChange; `form` ties it from outside", async () => {
    function Controlled() {
      const [v, setV] = useState<string | null>("left");
      return (
        <ToggleGroup type="single" name="align" form="f2" value={v} onValueChange={setV} aria-label="정렬">
          <ToggleGroup.Item value="left">왼쪽</ToggleGroup.Item>
          <ToggleGroup.Item value="right">오른쪽</ToggleGroup.Item>
        </ToggleGroup>
      );
    }
    render(<><form id="f2" data-testid="f2" /><Controlled /></>);
    const form = screen.getByTestId<HTMLFormElement>("f2");
    await userEvent.click(screen.getByRole("button", { name: "오른쪽" }));
    expect(new FormData(form).getAll("align")).toEqual(["right"]);
    act(() => form.reset());
    await waitFor(() => expect(new FormData(form).getAll("align")).toEqual(["left"]));
    expect(screen.getByRole("button", { name: "왼쪽" })).toHaveAttribute("aria-pressed", "true");
  });

  it("disabled: the hidden inputs are disabled too, so nothing is submitted", () => {
    render(
      <form data-testid="f">
        <ToggleGroup type="single" name="align" defaultValue="left" disabled aria-label="정렬">
          <ToggleGroup.Item value="left">왼쪽</ToggleGroup.Item>
        </ToggleGroup>
      </form>,
    );
    expect(document.querySelector("input[type=hidden][name=align]")).toBeDisabled();
    expect(new FormData(screen.getByTestId<HTMLFormElement>("f")).get("align")).toBeNull();
  });

  it("single with a name submits one value, or none", async () => {
    const { container } = render(<form><Align name="align" defaultValue="center" /></form>);
    const form = container.querySelector("form")!;
    expect(new FormData(form).getAll("align")).toEqual(["center"]);
    await userEvent.click(screen.getByRole("button", { name: "가운데" }));
    expect(new FormData(form).getAll("align")).toEqual([]);
  });
});

describe("ToggleGroup.Item", () => {
  it("must be inside a ToggleGroup", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<ToggleGroup.Item value="a">A</ToggleGroup.Item>)).toThrow(/inside <ToggleGroup>/);
    error.mockRestore();
  });

  it("keeps the stop sensible when items come and go", async () => {
    function Dynamic() {
      const [items, setItems] = useState(["a", "b", "c"]);
      return (
        <>
          <ToggleGroup type="single" aria-label="보기">
            {items.map((v) => <ToggleGroup.Item key={v} value={v}>{v}</ToggleGroup.Item>)}
          </ToggleGroup>
          <button onClick={() => setItems(["b", "c"])}>첫째 빼기</button>
        </>
      );
    }
    render(<Dynamic />);
    expect(screen.getByRole("button", { name: "a" })).toHaveAttribute("tabindex", "0");
    await userEvent.click(screen.getByRole("button", { name: "첫째 빼기" }));
    expect(screen.getByRole("button", { name: "b" })).toHaveAttribute("tabindex", "0");
  });
});
