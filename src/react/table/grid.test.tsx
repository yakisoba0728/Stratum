// DataTable with keyboardNavigation="cell": the APG data grid keyboard model.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { DataTable, type Column, type RowId, type SortState } from "./DataTable.js";
import { SelectionBar } from "./SelectionBar.js";
import { Menu } from "../menu/Menu.js";
import { Select } from "../form/Select.js";
import { installPopoverShim } from "../popover/test-popover.js";

type Task = { id: string; title: string; hours: number };
const TASKS: Task[] = [
  { id: "a", title: "디자인 검토", hours: 3 },
  { id: "b", title: "결제 오류 확인", hours: 12 },
  { id: "c", title: "알림 문구 수정", hours: 1 },
  { id: "d", title: "배포 일정 공유", hours: 5 },
  { id: "e", title: "파일 정리", hours: 8 },
];
const columns: Column<Task>[] = [
  { key: "title", header: "할 일", sortable: true },
  { key: "hours", header: "시간", sortable: true, align: "end" },
  { key: "file", header: "파일", cell: (t) => <a href={`#${t.id}`}>{t.id}.pdf</a> },
  { key: "do", header: "작업", cell: (t) => <><button type="button">{t.id} 수정</button><button type="button">{t.id} 보관</button></> },
];
const id = (t: Task) => t.id;
type Props = Partial<ComponentProps<typeof DataTable<Task>>>;
const Grid = (p: Props) => <DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} keyboardNavigation="cell" {...p} />;

const rows = () => screen.getAllByRole("row");
/** The cell at row r (0 = header) and column c. */
const cell = (r: number, c: number) => rows()[r].children[c] as HTMLElement;
const stops = () => [...screen.getByRole("grid").querySelectorAll("[tabindex='0']")];
const focused = () => document.activeElement as HTMLElement;
/** Row and column of the focused cell (the cell holding focus, or whose widget holds it). */
const where = () => {
  const c = focused().closest(".data-table-cell")!, row = c.parentElement!;
  return [rows().indexOf(row as HTMLElement), [...row.children].indexOf(c)];
};
const press = (keys: string) => userEvent.keyboard(keys);

afterEach(() => document.documentElement.removeAttribute("dir"));

describe("DataTable keyboardNavigation=\"cell\"", () => {
  it("is a grid of rows, column headers and grid cells with counts and indices", () => {
    render(<Grid selectable />);
    const grid = screen.getByRole("grid", { name: "할 일" });
    expect(grid).toHaveAttribute("aria-rowcount", "6");
    expect(grid).toHaveAttribute("aria-colcount", "5");
    expect(rows().map((r) => r.getAttribute("aria-rowindex"))).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(within(rows()[0]).getAllByRole("columnheader").map((h) => h.getAttribute("aria-colindex"))).toEqual(["1", "2", "3", "4", "5"]);
    expect(within(rows()[1]).getAllByRole("gridcell").map((h) => h.getAttribute("aria-colindex"))).toEqual(["1", "2", "3", "4", "5"]);
    expect(rows()[1]).not.toHaveAttribute("tabindex");
    expect(rows()[1]).not.toHaveAttribute("aria-current");
    expect(grid.closest(".data-table")).toHaveAttribute("data-navigation", "cell");
  });

  it("is one Tab stop: the first row's first cell; widgets in cells leave the Tab order", async () => {
    render(<><button>앞</button><Grid /><button>뒤</button></>);
    expect(stops()).toEqual([cell(1, 0)]);
    // The scroller is out of the Tab order (Firefox would make a scroll container a stop of its own).
    expect(screen.getByRole("grid").closest(".data-table")).toHaveAttribute("tabindex", "-1");
    for (const w of screen.getByRole("grid").querySelectorAll("a, button")) expect(w).toHaveAttribute("tabindex", "-1");
    await userEvent.click(screen.getByRole("button", { name: "앞" }));
    await userEvent.tab();
    expect(focused()).toBe(cell(1, 0));
    await userEvent.tab();
    expect(focused()).toBe(screen.getByRole("button", { name: "뒤" }));
    await userEvent.tab({ shift: true });
    expect(focused()).toBe(cell(1, 0));
  });

  it("moves with arrows, Home/End, Ctrl+Home/End; the stop follows focus", async () => {
    render(<Grid selectable />);
    act(() => cell(1, 0).focus());
    await press("{ArrowRight}");
    expect(where()).toEqual([1, 1]);
    await press("{ArrowDown}{ArrowDown}");
    expect(where()).toEqual([3, 1]);
    await press("{End}");
    expect(where()).toEqual([3, 4]);
    await press("{ArrowRight}"); // no wrap
    expect(where()).toEqual([3, 4]);
    await press("{Home}{ArrowLeft}");
    expect(where()).toEqual([3, 0]);
    await press("{Control>}{End}{/Control}");
    expect(where()).toEqual([5, 4]);
    await press("{ArrowDown}");
    expect(where()).toEqual([5, 4]);
    await press("{Control>}{Home}{/Control}");
    expect(where()).toEqual([0, 0]);
    expect(focused()).toBe(cell(0, 0));
    await press("{ArrowUp}");
    expect(where()).toEqual([0, 0]);
    expect(stops()).toEqual([cell(0, 0)]);
    await press("{ArrowDown}{ArrowRight}");
    expect(stops()).toEqual([cell(1, 1)]);
  });

  it("mirrors ArrowLeft/ArrowRight right to left", async () => {
    render(<Grid style={{ direction: "rtl" }} />);
    act(() => cell(1, 0).focus());
    await press("{ArrowLeft}");
    expect(where()).toEqual([1, 1]);
    await press("{ArrowRight}");
    expect(where()).toEqual([1, 0]);
  });

  it("goes straight to a cell's only button, link or checkbox, which keeps Enter; arrows move on from it", async () => {
    const onRowAction = vi.fn();
    render(<Grid onRowAction={onRowAction} />);
    act(() => cell(1, 1).focus());
    await press("{ArrowRight}");
    const link = within(cell(1, 2)).getByRole("link");
    expect(focused()).toBe(link);
    expect(stops()).toEqual([link]);
    await press("{Enter}");
    expect(onRowAction).not.toHaveBeenCalled(); // the link's
    await press("{ArrowDown}");
    expect(focused()).toBe(within(cell(2, 2)).getByRole("link"));
    // A click beside the link focuses the link.
    act(() => cell(3, 2).focus());
    expect(focused()).toBe(within(cell(3, 2)).getByRole("link"));
  });

  it("enters a cell's widgets with Enter or F2, cycles them with Tab and leaves with Escape or F2", async () => {
    render(<Grid />);
    act(() => cell(2, 3).focus());
    expect(focused()).toBe(cell(2, 3)); // two widgets: the cell takes focus
    await press("{Enter}");
    expect(focused()).toHaveTextContent("b 수정");
    await press("{ArrowRight}"); // the widget's, not the grid's
    expect(focused()).toHaveTextContent("b 수정");
    await userEvent.tab();
    expect(focused()).toHaveTextContent("b 보관");
    await userEvent.tab();
    expect(focused()).toHaveTextContent("b 수정");
    await userEvent.tab({ shift: true });
    expect(focused()).toHaveTextContent("b 보관");
    expect(stops()).toEqual([cell(2, 3)]);
    await press("{Escape}");
    expect(focused()).toBe(cell(2, 3));
    await press("{F2}");
    expect(focused()).toHaveTextContent("b 수정");
    await press("{F2}");
    expect(focused()).toBe(cell(2, 3));
    await press("{ArrowUp}");
    expect(where()).toEqual([1, 3]);
  });

  it("acts on the row with Enter on a plain cell", async () => {
    const onRowAction = vi.fn();
    render(<Grid onRowAction={onRowAction} />);
    act(() => cell(3, 1).focus());
    await press("{Enter}");
    expect(onRowAction).toHaveBeenCalledWith(TASKS[2]);
  });

  it("sorts with Enter or Space on a sortable header and keeps focus there", async () => {
    const onSortChange = vi.fn();
    render(<Grid onSortChange={onSortChange} />);
    act(() => cell(1, 1).focus());
    await press("{ArrowUp}");
    expect(focused()).toBe(cell(0, 1));
    expect(within(cell(0, 1)).getByRole("button")).toHaveAttribute("tabindex", "-1");
    await press("{Enter}");
    expect(cell(0, 1)).toHaveAttribute("aria-sort", "ascending");
    expect(rows()[1]).toHaveTextContent("알림 문구 수정");
    await press(" ");
    expect(cell(0, 1)).toHaveAttribute("aria-sort", "descending");
    expect(onSortChange).toHaveBeenLastCalledWith({ key: "hours", direction: "descending" });
    expect(focused()).toBe(cell(0, 1));
    await press("{ArrowRight}{Enter} "); // a plain header: nothing
    expect(cell(0, 1)).toHaveAttribute("aria-sort", "descending");
  });

  it("selects with Space, ranges with Shift+Space and extends with Shift+↑/↓; Space on the header cell selects all", async () => {
    const onSelectedChange = vi.fn();
    render(<Grid onSelectedChange={onSelectedChange} />);
    const sel = () => rows().slice(1).map((r) => r.getAttribute("aria-selected"));
    act(() => cell(2, 0).focus());
    await press(" ");
    expect(sel()).toEqual(["false", "true", "false", "false", "false"]);
    await press("{Shift>}{ArrowDown}{ArrowDown}{/Shift}");
    expect(sel()).toEqual(["false", "true", "true", "true", "false"]);
    expect(where()).toEqual([4, 0]);
    await press("{Shift>}{ArrowUp}{/Shift}"); // shrinks back toward the anchor
    expect(sel()).toEqual(["false", "true", "true", "false", "false"]);
    await press("{ArrowDown}{ArrowDown}{ArrowRight}{Shift>} {/Shift}"); // Space works from any cell of the row
    expect(sel()).toEqual(["false", "true", "true", "true", "true"]);
    await press("{Control>}{Home}{/Control} ");
    expect(sel().every((s) => s === "true")).toBe(true);
    await press(" ");
    expect(sel().every((s) => s === "false")).toBe(true);
    expect(focused()).toBe(cell(0, 0));
  });

  it("moves by the rows in view with PageDown/PageUp", async () => {
    const box = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const h = this.classList.contains("data-table-row") || this.classList.contains("data-table-head") ? 40 : 0;
      return { top: 0, bottom: h, left: 0, right: 0, width: 0, height: h, x: 0, y: 0, toJSON() {} } as DOMRect;
    });
    const clientHeight = vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("data-table") ? 120 : 0; // the header and two rows
    });
    try {
      const many = Array.from({ length: 12 }, (_, i) => ({ id: `t${i}`, title: `할 일 ${i}`, hours: i }));
      render(<Grid rows={many} />);
      act(() => cell(1, 1).focus());
      await press("{PageDown}");
      expect(where()).toEqual([3, 1]);
      await press("{PageDown}{PageDown}{PageDown}{PageDown}{PageDown}{PageDown}");
      expect(where()).toEqual([12, 1]);
      await press("{PageUp}");
      expect(where()).toEqual([10, 1]);
      await press("{Control>}{Home}{/Control}{PageDown}");
      expect(where()).toEqual([2, 0]);
      await press("{PageUp}{PageUp}"); // stops at the first row
      expect(where()).toEqual([1, 0]);
    } finally {
      box.mockRestore();
      clientHeight.mockRestore();
    }
  });

  it("doesn't render rows again while moving between cells", async () => {
    const titles = vi.fn((t: Task) => t.title);
    render(<Grid columns={[{ ...columns[0], cell: titles }, ...columns.slice(1)]} />);
    act(() => cell(1, 0).focus());
    titles.mockClear();
    await press("{ArrowDown}{ArrowDown}{ArrowRight}{End}{Home}{ArrowUp}{Control>}{End}{/Control}{PageUp}");
    expect(titles).not.toHaveBeenCalled();
  });

  it("keeps focus on the same cell when the rows are sorted under it", async () => {
    const view = (sort: SortState | null) => <Grid sort={sort} />;
    const { rerender } = render(view(null));
    act(() => cell(2, 1).focus()); // 결제 오류 확인, 12 hours
    rerender(view({ key: "hours", direction: "ascending" }));
    expect(rows()[5]).toHaveTextContent("결제 오류 확인");
    expect(focused()).toBe(cell(5, 1));
    expect(stops()).toEqual([cell(5, 1)]);
    await press("{ArrowUp}");
    expect(focused()).toBe(cell(4, 1)); // carries on from its new place
  });

  it("hands focus to the same column of the next row when its row leaves, else the one before, else the header", () => {
    const { rerender } = render(<Grid selectable />);
    act(() => cell(2, 3).focus()); // b
    rerender(<Grid selectable rows={TASKS.filter((t) => t.id !== "b")} />);
    expect(focused()).toBe(within(cell(2, 3)).getByRole("link"));
    expect(cell(2, 3)).toHaveTextContent("c.pdf");
    act(() => cell(4, 1).focus()); // e, the last
    expect(cell(4, 1)).toHaveTextContent("파일 정리");
    rerender(<Grid selectable rows={TASKS.filter((t) => t.id !== "b" && t.id !== "e")} />);
    expect(focused()).toBe(cell(3, 1));
    expect(cell(3, 1)).toHaveTextContent("배포 일정 공유");
    rerender(<Grid selectable rows={[]} />);
    expect(focused()).toBe(cell(0, 1));
    expect(stops()).toEqual([cell(0, 1)]);
  });

  it("keeps the stop at the same place when its row goes while focus is elsewhere", async () => {
    const { rerender } = render(<><Grid /><button>밖</button></>);
    act(() => cell(3, 1).focus()); // c
    await userEvent.click(screen.getByRole("button", { name: "밖" }));
    rerender(<><Grid rows={TASKS.filter((t) => t.id !== "c")} /><button>밖</button></>);
    expect(focused()).toBe(screen.getByRole("button", { name: "밖" }));
    expect(stops()).toEqual([cell(3, 1)]);
    expect(rows()[3]).toHaveTextContent("배포 일정 공유");
  });

  it("moves focus to the column's header while loading, and stays there after", () => {
    const { rerender } = render(<Grid />);
    act(() => cell(2, 1).focus());
    rerender(<Grid loading />);
    expect(focused()).toBe(cell(0, 1));
    expect(screen.getByRole("grid")).not.toHaveAttribute("aria-rowcount");
    rerender(<Grid />);
    expect(focused()).toBe(cell(0, 1));
    expect(stops()).toEqual([cell(0, 1)]);
  });

  it("a closing selection bar hands focus back to the active cell", async () => {
    function Card() {
      const [sel, setSel] = useState<ReadonlySet<RowId>>(new Set());
      return (
        <div className="data-table-card">
          <Grid selected={sel} onSelectedChange={setSel} />
          <SelectionBar count={sel.size} onClear={() => setSel(new Set())} />
        </div>
      );
    }
    render(<Card />);
    act(() => cell(3, 0).focus());
    await press(" ");
    await userEvent.click(screen.getByRole("button", { name: "선택 해제" }));
    await act(() => Promise.resolve());
    expect(focused()).toBe(cell(3, 0));
  });

  it("a click on a sort button or selection checkbox works and leaves focus on its cell, so arrows go on", async () => {
    render(<Grid selectable />);
    await userEvent.click(within(cell(0, 2)).getByRole("button"));
    expect(cell(0, 2)).toHaveAttribute("aria-sort", "ascending");
    expect(focused()).toBe(cell(0, 2));
    await userEvent.click(within(cell(2, 0)).getByRole("checkbox"));
    expect(rows()[2]).toHaveAttribute("aria-selected", "true");
    expect(focused()).toBe(cell(2, 0));
    await press("{ArrowRight}");
    expect(where()).toEqual([2, 1]);
  });

  it("renders on the server with every cell at tabindex=-1 (the stop is set once mounted)", () => {
    const html = renderToString(<Grid selectable />);
    expect(html).toContain('role="grid"');
    expect(html).toContain('data-navigation="cell"');
    expect(html).not.toContain('tabindex="0"');
  });

  it("leaves row navigation as it was by default", () => {
    render(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} selectable />);
    expect(rows()[1]).toHaveAttribute("tabindex", "0");
    expect(rows()[0]).not.toHaveAttribute("aria-rowindex");
    expect(screen.getByRole("grid")).not.toHaveAttribute("aria-rowcount");
    expect(cell(1, 1)).not.toHaveAttribute("tabindex");
    expect(within(cell(1, 3)).getByRole("link")).not.toHaveAttribute("tabindex");
    expect(screen.getByRole("grid").closest(".data-table")).not.toHaveAttribute("data-navigation");
    expect(screen.getByRole("grid").closest(".data-table")).not.toHaveAttribute("tabindex");
  });
});

describe("DataTable keyboardNavigation=\"cell\" with popup widgets in cells", () => {
  beforeAll(installPopoverShim);
  const withMenu: Column<Task>[] = [
    { key: "title", header: "할 일" },
    { key: "more", header: "동작", cell: (t) => (
      <Menu trigger={<button type="button" aria-label={`${t.title} 동작`}>⋯</button>}>
        <Menu.Item>편집</Menu.Item>
        <Menu.Item>보관</Menu.Item>
      </Menu>
    ) },
  ];
  const withSelect: Column<Task>[] = [
    { key: "title", header: "할 일" },
    { key: "state", header: "상태", cell: () => (
      <Select aria-label="상태" options={[{ value: "todo", label: "할 일" }, { value: "done", label: "완료" }]} defaultValue="todo" />
    ) },
  ];

  it("a cell whose only widget is a Menu trigger lends it focus: the menu's rows aren't the cell's widgets", async () => {
    render(<Grid columns={withMenu} />);
    const trigger = within(cell(1, 1)).getByRole("button", { name: "디자인 검토 동작" });
    act(() => cell(1, 1).focus()); // as a click beside the trigger would
    expect(focused()).toBe(trigger);
    await press("{ArrowLeft}{ArrowDown}{ArrowRight}"); // (↑/↓ on a menu button open its menu)
    expect(focused()).toBe(within(cell(2, 1)).getByRole("button", { name: "결제 오류 확인 동작" }));
    expect(stops()).toEqual([focused()]);
    expect(within(cell(1, 1)).getAllByRole("menuitem", { hidden: true })[0]).toHaveAttribute("tabindex", "-1");
  });

  it("leaves the keys of an open Menu in a cell to it: Escape isn't cancelled (the browser closes the menu), nor Tab", () => {
    render(<Grid columns={withMenu} />);
    const trigger = within(cell(1, 1)).getByRole("button", { name: "디자인 검토 동작" });
    act(() => trigger.click());
    const item = within(cell(1, 1)).getAllByRole("menuitem")[0];
    act(() => item.focus());
    expect(fireEvent.keyDown(item, { key: "Escape" })).toBe(true);
    expect(focused()).toBe(item);
    expect(fireEvent.keyDown(item, { key: "Tab" })).toBe(true);
    expect(stops()).toEqual([trigger]);
  });

  it("a Select in a cell: its hidden form input isn't a widget, and Escape on it open isn't cancelled", async () => {
    render(<Grid columns={withSelect} />);
    act(() => cell(1, 1).focus());
    expect(focused()).toBe(cell(1, 1)); // a combobox isn't a simple widget: the cell takes focus
    await press("{Enter}");
    const button = within(cell(1, 1)).getByRole("combobox", { name: "상태" });
    expect(focused()).toBe(button);
    await userEvent.tab(); // the only widget: Tab stays on it, never on the aria-hidden input
    expect(focused()).toBe(button);
    await press("{ArrowDown}"); // opens the list
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(fireEvent.keyDown(button, { key: "Escape" })).toBe(true);
    expect(focused()).toBe(button);
    act(() => within(cell(1, 1)).getByRole("listbox", { hidden: true }).hidePopover());
    await press("{Escape}"); // closed: Escape goes back to the cell as before
    expect(focused()).toBe(cell(1, 1));
  });
});
