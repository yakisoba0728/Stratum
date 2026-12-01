import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Tag, TagGroup } from "./Tag.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

describe("Tag", () => {
  it("static: a span chip with a tone; no role", () => {
    render(<Tag data-testid="t" tone="success">완료</Tag>);
    const t = screen.getByTestId("t");
    expect(t.tagName).toBe("SPAN");
    expect(t).toHaveClass("tag", "tag-success");
    expect(t).not.toHaveAttribute("role");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("removable: a named remove button calls onRemove", async () => {
    const onRemove = vi.fn();
    render(<><Tag onRemove={onRemove}>디자인</Tag><Tag onRemove={() => {}} removeLabel="필터 지우기" icon={<svg />}><b>굵게</b></Tag></>);
    await userEvent.click(screen.getByRole("button", { name: "디자인 삭제" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "필터 지우기" })).toBeInTheDocument();
    expect(document.querySelector(".tag-icon")).toHaveAttribute("aria-hidden", "true");
  });

  it("selectable: a toggle button (aria-pressed) with a tick when on; controlled and uncontrolled", async () => {
    const onSelectedChange = vi.fn();
    render(<><Tag defaultSelected={false} onSelectedChange={onSelectedChange}>무료 배송</Tag><Tag selected size="sm">신상품</Tag></>);
    const a = screen.getByRole("button", { name: "무료 배송" });
    expect(a).toHaveAttribute("aria-pressed", "false");
    expect(a).toHaveClass("tag", "tag-selectable");
    await userEvent.click(a);
    expect(a).toHaveAttribute("aria-pressed", "true");
    expect(a.querySelector(".tag-check")).not.toBeNull();
    expect(onSelectedChange).toHaveBeenCalledWith(true);
    const b = screen.getByRole("button", { name: "신상품" });
    expect(b).toHaveClass("tag-sm");
    await userEvent.click(b);
    expect(b).toHaveAttribute("aria-pressed", "true"); // controlled: stays
  });
});

const fruits = ["사과", "배", "포도", "귤"];

function Removable({ onRemove }: { onRemove?: (v: string) => void }) {
  const [tags, setTags] = useState(fruits);
  return (
    <TagGroup label="과일" onRemove={(v) => (onRemove?.(v), setTags((t) => t.filter((x) => x !== v)))}>
      {tags.map((t) => <TagGroup.Item key={t} value={t}>{t}</TagGroup.Item>)}
    </TagGroup>
  );
}

describe("Tag: selectable and removable", () => {
  it("a selectable tag ignores onRemove and warns in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Tag selected onRemove={() => {}}>신상품</Tag>);
    expect(screen.getByRole("button", { name: "신상품" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(warn.mock.calls[0]![0]).toContain("Tag: a selectable tag can't also be removable");
    warn.mockRestore();
  });
});

describe("TagGroup", () => {
  it("a grid of tag rows with one Tab stop; arrows, Home and End move", async () => {
    render(<><button>앞</button><TagGroup label="과일">{fruits.map((t) => <TagGroup.Item key={t} value={t}>{t}</TagGroup.Item>)}</TagGroup></>);
    const grid = screen.getByRole("grid", { name: "과일" });
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(screen.getAllByRole("gridcell")).toHaveLength(4);
    expect(grid).not.toHaveAttribute("aria-multiselectable");
    expect(rows[0]).not.toHaveAttribute("aria-selected"); // selection mode none
    await userEvent.click(screen.getByRole("button", { name: "앞" }));
    await userEvent.tab();
    expect(rows[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(rows[1]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(rows[2]).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(rows[3]).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}"); // no wrap
    expect(rows[3]).toHaveFocus();
    await userEvent.keyboard("{Home}{ArrowLeft}");
    expect(rows[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    // The Tab stop follows focus: Shift+Tab out and Tab back returns to the same tag.
    expect(rows.map((r) => r.tabIndex)).toEqual([-1, -1, 0, -1]);
    await userEvent.tab({ shift: true });
    await userEvent.tab();
    expect(rows[2]).toHaveFocus();
  });

  it("right to left: ← moves forward", async () => {
    render(<div dir="rtl" style={{ direction: "rtl" }}><TagGroup label="과일">{fruits.map((t) => <TagGroup.Item key={t} value={t}>{t}</TagGroup.Item>)}</TagGroup></div>);
    const rows = screen.getAllByRole("row");
    rows[0].focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(rows[1]).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(rows[0]).toHaveFocus();
  });

  it("single selection: Space, Enter or a click selects one (again deselects); disabled tags are skipped", async () => {
    const onValueChange = vi.fn();
    render(
      <TagGroup label="크기" selectionMode="single" onValueChange={onValueChange}>
        <TagGroup.Item value="s">S</TagGroup.Item>
        <TagGroup.Item value="m" disabled>M</TagGroup.Item>
        <TagGroup.Item value="l">L</TagGroup.Item>
      </TagGroup>,
    );
    const [s, m, l] = screen.getAllByRole("row");
    expect([s, m, l].map((r) => r.getAttribute("aria-selected"))).toEqual(["false", "false", "false"]);
    expect(m).toHaveAttribute("aria-disabled", "true");
    s.focus();
    await userEvent.keyboard(" ");
    expect(onValueChange).toHaveBeenLastCalledWith(["s"]);
    expect(s).toHaveAttribute("aria-selected", "true");
    expect(s.querySelector(".tag-check")).not.toBeNull();
    await userEvent.keyboard("{ArrowRight}");
    expect(l).toHaveFocus(); // M skipped
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(["l"]);
    expect(s).toHaveAttribute("aria-selected", "false");
    await userEvent.click(l);
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    await userEvent.click(m);
    expect(onValueChange).toHaveBeenCalledTimes(3);
  });

  it("multiple selection: aria-multiselectable, toggles each; the first selected is the Tab stop", async () => {
    const onValueChange = vi.fn();
    render(
      <TagGroup label="관심사" selectionMode="multiple" defaultValue={["b"]} onValueChange={onValueChange}>
        <TagGroup.Item value="a">사진</TagGroup.Item>
        <TagGroup.Item value="b">여행</TagGroup.Item>
        <TagGroup.Item value="c">음악</TagGroup.Item>
      </TagGroup>,
    );
    expect(screen.getByRole("grid")).toHaveAttribute("aria-multiselectable", "true");
    const rows = screen.getAllByRole("row");
    expect(rows.map((r) => r.tabIndex)).toEqual([-1, 0, -1]);
    await userEvent.click(rows[0]);
    await userEvent.click(rows[2]);
    expect(onValueChange).toHaveBeenLastCalledWith(["b", "a", "c"]);
    await userEvent.click(rows[1]);
    expect(onValueChange).toHaveBeenLastCalledWith(["a", "c"]);
    expect(rows.map((r) => r.getAttribute("aria-selected"))).toEqual(["true", "false", "true"]);
  });

  it("Delete and Backspace remove the focused tag; focus moves to the one taking its place; the removal is announced", async () => {
    const onRemove = vi.fn();
    render(<Removable onRemove={onRemove} />);
    const row = (name: string) => screen.getAllByRole("row").find((r) => r.dataset.value === name)!;
    row("배").focus();
    await userEvent.keyboard("{Delete}");
    expect(onRemove).toHaveBeenLastCalledWith("배");
    expect(screen.getAllByRole("row").map((r) => r.dataset.value)).toEqual(["사과", "포도", "귤"]);
    expect(row("포도")).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("배 삭제함");
    await userEvent.keyboard("{End}{Backspace}");
    expect(row("포도")).toHaveFocus(); // the last one went: focus to the new last
    await userEvent.keyboard("{Backspace}{Backspace}");
    // None left: the group itself holds focus and shows the empty text.
    expect(screen.getByRole("grid")).toHaveFocus();
    expect(screen.getByRole("grid")).toHaveTextContent("태그 없음");
  });

  it("remove buttons: named, not Tab stops, a click removes", async () => {
    render(<Removable />);
    const btn = screen.getByRole("button", { name: "포도 삭제" });
    expect(btn).toHaveAttribute("tabindex", "-1");
    await userEvent.click(btn);
    expect(screen.getAllByRole("row").map((r) => r.dataset.value)).toEqual(["사과", "배", "귤"]);
  });

  it("a parent that removes the tag later (after a server call): focus still moves on and the removal is announced", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    try {
      function Later() {
        const [items, setItems] = useState(["a", "b", "c"]);
        return (
          <>
            <TagGroup label="태그" onRemove={(v) => setTimeout(() => setItems((xs) => xs.filter((x) => x !== v)), 50)}>
              {items.map((i) => <TagGroup.Item key={i} value={i}>{i}</TagGroup.Item>)}
            </TagGroup>
            <input aria-label="메모" />
          </>
        );
      }
      render(<Later />);
      const row = (v: string) => screen.getAllByRole("row").find((r) => r.dataset.value === v)!;
      row("b").focus();
      fireEvent.keyDown(row("b"), { key: "Delete" });
      expect(row("b")).toHaveFocus(); // still there, until the parent removes it
      await act(() => vi.advanceTimersByTimeAsync(60));
      expect(screen.getAllByRole("row").map((r) => r.dataset.value)).toEqual(["a", "c"]);
      expect(row("c")).toHaveFocus();
      expect(screen.getByRole("status")).toHaveTextContent("b 삭제함");
      // Focus the user has moved meanwhile stays where it is.
      fireEvent.keyDown(row("c"), { key: "Delete" });
      screen.getByRole("textbox", { name: "메모" }).focus();
      await act(() => vi.advanceTimersByTimeAsync(60));
      expect(screen.getAllByRole("row").map((r) => r.dataset.value)).toEqual(["a"]);
      expect(screen.getByRole("textbox", { name: "메모" })).toHaveFocus();
      expect(screen.getByRole("status")).toHaveTextContent("c 삭제함");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a parent that keeps the tag keeps it (and focus)", async () => {
    render(<TagGroup label="고정" onRemove={() => {}}><TagGroup.Item value="a">고정됨</TagGroup.Item></TagGroup>);
    const r = screen.getByRole("row");
    r.focus();
    await userEvent.keyboard("{Delete}");
    expect(r).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("tones, sizes and textValue for the remove name", () => {
    render(
      <TagGroup aria-labelledby="h" size="sm" onRemove={() => {}}>
        <TagGroup.Item value="x" tone="danger" textValue="긴급"><b>긴급</b></TagGroup.Item>
      </TagGroup>,
    );
    const r = screen.getByRole("row");
    expect(r).toHaveClass("tag", "tag-danger", "tag-sm");
    expect(screen.getByRole("grid")).not.toHaveAttribute("aria-label");
    expect(screen.getByRole("button", { name: "긴급 삭제" })).toBeInTheDocument();
  });
});
