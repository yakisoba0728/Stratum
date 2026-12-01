import { describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { DataTable, type Column, type RowId, type SortState } from "./DataTable.js";
import { SelectionBar } from "./SelectionBar.js";
import { drop, merge } from "./rows.js";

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
];
const bodyRows = () => screen.getAllByRole("row").slice(1);
const id = (t: Task) => t.id;

describe("DataTable", () => {
  it("renders headers and cells, with end alignment and a plain table role when nothing is interactive", () => {
    render(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} />);
    const table = screen.getByRole("table", { name: "할 일" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["할 일", "시간"]);
    expect(within(table).getAllByRole("cell")[1]).toHaveClass("data-table-end");
    expect(bodyRows()).toHaveLength(5);
  });

  it("sorts uncontrolled: ascending first, then descending, with aria-sort", async () => {
    render(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} />);
    const hours = screen.getByRole("button", { name: "시간" });
    await userEvent.click(hours);
    expect(hours.closest("[role=columnheader]")).toHaveAttribute("aria-sort", "ascending");
    expect(bodyRows().map((r) => r.textContent)).toEqual(["알림 문구 수정1", "디자인 검토3", "배포 일정 공유5", "파일 정리8", "결제 오류 확인12"]);
    await userEvent.click(hours);
    expect(hours.closest("[role=columnheader]")).toHaveAttribute("aria-sort", "descending");
    expect(bodyRows()[0]).toHaveTextContent("결제 오류 확인");
    await userEvent.click(screen.getByRole("button", { name: "할 일" }));
    expect(hours.closest("[role=columnheader]")).not.toHaveAttribute("aria-sort");
    expect(bodyRows().map((r) => r.textContent?.replace(/\d+$/, ""))).toEqual(["결제 오류 확인", "디자인 검토", "배포 일정 공유", "알림 문구 수정", "파일 정리"]);
  });

  it("collates text in `locale`, else the page's lang", () => {
    const cities = [{ id: "1", name: "Zürich" }, { id: "2", name: "Örebro" }, { id: "3", name: "Oslo" }];
    const cols: Column<(typeof cities)[number]>[] = [{ key: "name", header: "도시", sortable: true }];
    const order = () => bodyRows().map((r) => r.textContent);
    const asc = { key: "name", direction: "ascending" } as const;
    const { rerender } = render(<DataTable aria-label="도시" columns={cols} rows={cities} getRowId={(c) => c.id} sort={asc} locale="de" />);
    expect(order()).toEqual(["Örebro", "Oslo", "Zürich"]);
    rerender(<DataTable aria-label="도시" columns={cols} rows={cities} getRowId={(c) => c.id} sort={asc} locale="sv" />);
    expect(order()).toEqual(["Oslo", "Zürich", "Örebro"]);
    document.documentElement.lang = "sv";
    rerender(<DataTable aria-label="도시" columns={[...cols]} rows={cities} getRowId={(c) => c.id} sort={asc} />);
    expect(order()).toEqual(["Oslo", "Zürich", "Örebro"]);
    document.documentElement.lang = "not a tag!";
    rerender(<DataTable aria-label="도시" columns={[...cols]} rows={[...cities]} getRowId={(c) => c.id} sort={asc} />);
    expect(order()).toHaveLength(3);
    document.documentElement.lang = "";
  });

  it("sorts controlled: reports the change and follows the prop; uses a column comparator", async () => {
    const onSortChange = vi.fn();
    const cols: Column<Task>[] = [{ ...columns[0], sort: (a, b) => a.title.length - b.title.length }, columns[1]];
    const { rerender } = render(<DataTable aria-label="할 일" columns={cols} rows={TASKS} getRowId={id} sort={null} onSortChange={onSortChange} />);
    await userEvent.click(screen.getByRole("button", { name: "할 일" }));
    expect(onSortChange).toHaveBeenCalledWith({ key: "title", direction: "ascending" });
    expect(bodyRows()[0]).toHaveTextContent("디자인 검토"); // unchanged until the prop changes
    const sort: SortState = { key: "title", direction: "ascending" };
    rerender(<DataTable aria-label="할 일" columns={cols} rows={TASKS} getRowId={id} sort={sort} onSortChange={onSortChange} />);
    expect(bodyRows()[0]).toHaveTextContent("파일 정리");
  });

  it("selects with clicks, shift-click ranges, and a tri-state select-all", async () => {
    const onSelectedChange = vi.fn();
    render(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} onSelectedChange={onSelectedChange} />);
    expect(screen.getByRole("grid")).toHaveAttribute("aria-multiselectable", "true");
    const all = screen.getByRole("checkbox", { name: "모두 선택" }) as HTMLInputElement;
    await userEvent.click(screen.getByRole("checkbox", { name: "결제 오류 확인 선택" }));
    expect(bodyRows()[1]).toHaveAttribute("aria-selected", "true");
    expect(all.indeterminate).toBe(true);
    const user = userEvent.setup();
    await user.keyboard("{Shift>}");
    await user.click(screen.getByRole("checkbox", { name: "파일 정리 선택" }));
    await user.keyboard("{/Shift}");
    expect(bodyRows().map((r) => r.getAttribute("aria-selected"))).toEqual(["false", "true", "true", "true", "true"]);
    expect([...onSelectedChange.mock.lastCall![0]]).toEqual(["b", "c", "d", "e"]);
    await userEvent.click(all);
    expect(all.checked).toBe(true);
    expect(all.indeterminate).toBe(false);
    await userEvent.click(all);
    expect(bodyRows().every((r) => r.getAttribute("aria-selected") === "false")).toBe(true);
  });

  it("controlled selection only changes through the prop", async () => {
    function Harness() {
      const [sel, setSel] = useState<ReadonlySet<RowId>>(new Set(["c"]));
      return (
        <>
          <DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} selected={sel} onSelectedChange={(s) => setSel(new Set([...s].filter((x) => x !== "a")))} />
          <SelectionBar count={sel.size} data-testid="bar" />
        </>
      );
    }
    render(<Harness />);
    expect(bodyRows()[2]).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("checkbox", { name: "디자인 검토 선택" })); // the parent refuses "a"
    expect(bodyRows()[0]).toHaveAttribute("aria-selected", "false");
    await userEvent.click(screen.getByRole("checkbox", { name: "배포 일정 공유 선택" }));
    expect(screen.getByTestId("bar")).toHaveTextContent("2개 선택됨");
    expect(screen.getByTestId("bar")).toHaveAttribute("data-state", "open");
  });

  it("moves the current row with arrows, selects with Space and acts with Enter or a click", async () => {
    const onRowAction = vi.fn();
    render(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} selectable onRowAction={onRowAction} />);
    const rows = bodyRows();
    expect(rows.map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1]);
    act(() => rows[0].focus());
    expect(rows[0]).toHaveAttribute("aria-current", "true");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(document.activeElement).toBe(bodyRows()[2]);
    expect(bodyRows()[2]).toHaveAttribute("aria-current", "true");
    expect(bodyRows()[2].tabIndex).toBe(0);
    await userEvent.keyboard(" ");
    expect(bodyRows()[2]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    expect(onRowAction).toHaveBeenLastCalledWith(TASKS[2]);
    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(bodyRows()[4]);
    await userEvent.keyboard("{ArrowDown}{Home}{ArrowUp}");
    expect(document.activeElement).toBe(bodyRows()[0]);
    await userEvent.click(within(bodyRows()[3]).getByText("배포 일정 공유"));
    expect(onRowAction).toHaveBeenLastCalledWith(TASKS[3]);
    // A checkbox click selects without acting on the row.
    onRowAction.mockClear();
    await userEvent.click(screen.getByRole("checkbox", { name: "파일 정리 선택" }));
    expect(onRowAction).not.toHaveBeenCalled();
  });

  it("drops removed rows right away without animation support and keeps the rest in order", () => {
    const { rerender } = render(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} />);
    rerender(<DataTable aria-label="할 일" columns={columns} rows={TASKS.filter((t) => t.id !== "b" && t.id !== "d")} getRowId={id} />);
    expect(bodyRows().map((r) => r.textContent?.replace(/\d+$/, ""))).toEqual(["디자인 검토", "알림 문구 수정", "파일 정리"]);
    rerender(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} />);
    expect(bodyRows()).toHaveLength(5);
  });

  it("shows the empty node only when there are no rows and not loading", () => {
    const { rerender, container } = render(<DataTable aria-label="할 일" columns={columns} rows={[]} getRowId={id} empty="할 일이 없습니다" />);
    const empty = container.querySelector(".data-table-empty")!;
    expect(empty).toHaveAttribute("data-state", "open");
    expect(screen.getByText("할 일이 없습니다")).toBeVisible();
    rerender(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} empty="할 일이 없습니다" />);
    expect(container.querySelector(".data-table-empty")).toHaveAttribute("data-state", "closed");
    expect(container.querySelector(".data-table-empty")).toHaveAttribute("aria-hidden", "true");
  });

  it("shows skeleton rows while loading, marks the grid busy and disables select-all", () => {
    const { container } = render(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} selectable loading loadingRows={4} />);
    expect(screen.getByRole("grid")).toHaveAttribute("aria-busy", "true");
    expect(screen.getAllByRole("row")).toHaveLength(1);
    expect(container.querySelectorAll(".data-table-skel")).toHaveLength(4);
    expect(container.querySelector(".data-table-skeleton")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("checkbox", { name: "모두 선택" })).toBeDisabled();
    // The empty state's status region stays mounted (closed), so a load that ends empty is announced.
    expect(container.querySelector(".data-table-empty")).toHaveAttribute("data-state", "closed");
  });

  it("announces the empty state: a status region whose content mounts afresh each time it opens", () => {
    const { rerender, container } = render(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} empty={<b>할 일이 없습니다</b>} />);
    const region = container.querySelector(".data-table-empty")!;
    expect(region).toHaveAttribute("role", "status");
    const closedNode = region.querySelector("b");
    rerender(<DataTable aria-label="할 일" columns={columns} rows={[]} getRowId={id} empty={<b>할 일이 없습니다</b>} />);
    expect(screen.getByRole("status")).toHaveTextContent("할 일이 없습니다");
    expect(region.querySelector("b")).not.toBe(closedNode); // inserted anew, so screen readers read it
    const openNode = region.querySelector("b");
    rerender(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} empty={<b>할 일이 없습니다</b>} />);
    expect(region.querySelector("b")).toBe(openNode); // kept while it fades out
  });

  it("re-sorts only when the sort, rows or the sorted column's comparator change, not for a new columns array", () => {
    const byHours = vi.fn((a: Task, b: Task) => a.hours - b.hours);
    const cols: Column<Task>[] = [columns[0], { ...columns[1], sort: byHours }];
    const sort: SortState = { key: "hours", direction: "ascending" };
    const { rerender } = render(<DataTable aria-label="할 일" columns={cols} rows={TASKS} getRowId={id} sort={sort} />);
    expect(bodyRows()[0]).toHaveTextContent("알림 문구 수정");
    byHours.mockClear();
    rerender(<DataTable aria-label="할 일" columns={[...cols]} rows={TASKS} getRowId={id} sort={{ ...sort }} />);
    expect(byHours).not.toHaveBeenCalled();
    rerender(<DataTable aria-label="할 일" columns={cols} rows={[...TASKS]} getRowId={id} sort={sort} />);
    expect(byHours).toHaveBeenCalled();
  });

  it("hands focus to the next row when the focused row leaves, else the one before, else the grid", () => {
    const view = (rows: Task[]) => <DataTable aria-label="할 일" columns={columns} rows={rows} getRowId={id} selectable />;
    const { rerender } = render(view(TASKS));
    const rowOf = (title: string) => screen.getByText(title).closest("[role=row]") as HTMLElement;
    act(() => rowOf("결제 오류 확인").focus());
    rerender(view(TASKS.filter((t) => t.id !== "b")));
    expect(document.activeElement).toBe(rowOf("알림 문구 수정"));
    expect(rowOf("알림 문구 수정")).toHaveAttribute("aria-current", "true");
    expect(rowOf("알림 문구 수정").tabIndex).toBe(0);
    // A control inside the row counts too; the last row hands back to the one before it.
    act(() => within(rowOf("파일 정리")).getByRole("checkbox").focus());
    rerender(view(TASKS.filter((t) => t.id !== "b" && t.id !== "e")));
    expect(document.activeElement).toBe(rowOf("배포 일정 공유"));
    rerender(view([]));
    expect(document.activeElement).toBe(screen.getByRole("grid"));
    expect(screen.getByRole("grid")).toHaveAttribute("tabindex", "-1");
    act(() => (document.activeElement as HTMLElement).blur());
    expect(screen.getByRole("grid")).not.toHaveAttribute("tabindex"); // never a Tab stop
  });

  it("row navigation: loading parks focus on the grid, then hands it back to the row that had it", () => {
    const view = (loading: boolean) => <DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} onRowAction={() => {}} loading={loading} />;
    const { rerender } = render(view(false));
    const rowOf = (title: string) => screen.getByText(title).closest("[role=row]") as HTMLElement;
    act(() => rowOf("결제 오류 확인").focus());
    rerender(view(true));
    expect(document.activeElement).toBe(screen.getByRole("grid"));
    rerender(view(false));
    expect(document.activeElement).toBe(rowOf("결제 오류 확인"));
    expect(rowOf("결제 오류 확인")).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("grid")).not.toHaveAttribute("tabindex");
  });

  it("row navigation: a focused row (or a control in it) that a sort moves keeps focus", () => {
    // Chrome drops focus to <body> when a focused element is re-inserted; jsdom doesn't, so do it here.
    let moved = 0, blurred = 0;
    const move = <F extends (...a: never[]) => unknown>(f: F) =>
      function (this: Node, node: Node, ...rest: unknown[]) {
        const a = document.activeElement as HTMLElement | null;
        moved++;
        if (node.isConnected && a && node.contains(a)) {
          blurred++;
          a.blur();
        }
        return (f as unknown as (...a: unknown[]) => unknown).call(this, node, ...rest);
      };
    const { insertBefore, appendChild } = Node.prototype;
    vi.spyOn(Node.prototype, "insertBefore").mockImplementation(move(insertBefore) as typeof insertBefore);
    vi.spyOn(Node.prototype, "appendChild").mockImplementation(move(appendChild) as typeof appendChild);
    try {
      const cols: Column<Task>[] = [...columns, { key: "id", header: "고정", cell: (t) => <button type="button">{t.id} 고정</button> }];
      const view = (sort: SortState) => <DataTable aria-label="할 일" columns={cols} rows={TASKS} getRowId={id} onRowAction={() => {}} sort={sort} />;
      const { rerender } = render(view({ key: "hours", direction: "ascending" }));
      const rowOf = (title: string) => screen.getByText(title).closest("[role=row]") as HTMLElement;
      act(() => rowOf("디자인 검토").focus());
      rerender(view({ key: "hours", direction: "descending" }));
      expect(document.activeElement).toBe(rowOf("디자인 검토"));
      act(() => screen.getByRole("button", { name: "e 고정" }).focus());
      rerender(view({ key: "title", direction: "ascending" }));
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "e 고정" }));
      expect([moved > 0, blurred]).toEqual([true, 2]);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("makes the scroller a named Tab stop only when nothing inside takes focus and it overflows", () => {
    const plain: Column<Task>[] = columns.map((c) => ({ ...c, sortable: false }));
    const { container } = render(<DataTable aria-label="할 일" columns={plain} rows={TASKS} getRowId={id} />);
    expect(container.querySelector(".data-table")).not.toHaveAttribute("tabindex"); // jsdom lays nothing out: no overflow
    const desc = Object.getOwnPropertyDescriptor(Element.prototype, "scrollHeight")!;
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get() { return this.classList.contains("data-table") ? 500 : 0; } });
    try {
      render(<DataTable aria-label="할 일" columns={plain} rows={TASKS} getRowId={id} data-testid="tall" />);
      const tall = screen.getByTestId("tall");
      expect(tall).toHaveAttribute("tabindex", "0");
      expect(tall).toHaveAttribute("role", "group");
      expect(tall).toHaveAccessibleName("할 일");
      // Sort buttons are something to Tab to: no extra stop.
      render(<DataTable aria-label="할 일" columns={columns} rows={TASKS} getRowId={id} data-testid="sortable" />);
      expect(screen.getByTestId("sortable")).not.toHaveAttribute("tabindex");
    } finally {
      delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight; // back to Element's
      expect(Object.getOwnPropertyDescriptor(Element.prototype, "scrollHeight")).toEqual(desc);
    }
  });

  it("uncontrolled selection drops ids of rows that leave, and keeps ones that haven't arrived", () => {
    const onSelectedChange = vi.fn();
    const view = (rows: Task[]) => <DataTable aria-label="할 일" columns={columns} rows={rows} getRowId={id} defaultSelected={["a", "b", "z"]} onSelectedChange={onSelectedChange} />;
    const { rerender } = render(view(TASKS));
    expect(onSelectedChange).not.toHaveBeenCalled();
    rerender(view(TASKS.filter((t) => t.id !== "b")));
    expect([...onSelectedChange.mock.lastCall![0]]).toEqual(["a", "z"]);
    rerender(view(TASKS));
    expect(bodyRows()[1]).toHaveAttribute("aria-selected", "false"); // it came back unselected
    expect(bodyRows()[0]).toHaveAttribute("aria-selected", "true");
  });

  it("builds the column template and pins sticky columns at cumulative leading offsets", () => {
    const cols: Column<Task>[] = [{ key: "id", header: "id", sticky: true, width: 80 }, { key: "title", header: "할 일", sticky: true }, { key: "hours", header: "시간", width: "minmax(90px, 1fr)" }];
    const { container } = render(<DataTable aria-label="할 일" columns={cols} rows={TASKS} getRowId={id} selectable density="compact" />);
    const root = container.querySelector(".data-table") as HTMLElement;
    expect(root.style.getPropertyValue("--data-table-cols")).toBe("var(--data-table-check) 80px 160px minmax(90px, 1fr)");
    expect(root).toHaveAttribute("data-density", "compact");
    const [check, idHead, titleHead, hoursHead] = within(screen.getAllByRole("row")[0]).getAllByRole("columnheader");
    expect(check).toHaveClass("data-table-sticky");
    expect(idHead.style.getPropertyValue("--data-table-pin")).toBe("calc(var(--data-table-check))");
    expect(titleHead.style.getPropertyValue("--data-table-pin")).toBe("calc(var(--data-table-check) + 80px)");
    expect(idHead.style.left).toBe(""); // inset-inline-start in CSS, so right to left pins to the right
    expect(titleHead).toHaveClass("data-table-edge");
    expect(hoursHead).not.toHaveClass("data-table-sticky");
  });
});

describe("SelectionBar", () => {
  it("is inert while closed, keeps the last count while leaving and clears", async () => {
    const onClear = vi.fn();
    const { rerender } = render(<SelectionBar count={0} onClear={onClear} data-testid="bar"><button>삭제</button></SelectionBar>);
    const bar = screen.getByTestId("bar");
    expect(bar).toHaveAttribute("data-state", "closed");
    expect(bar).toHaveAttribute("inert");
    rerender(<SelectionBar count={3} onClear={onClear} data-testid="bar"><button>삭제</button></SelectionBar>);
    expect(screen.getByRole("region", { name: "선택한 항목" })).toHaveTextContent("3개 선택됨");
    expect(bar).not.toHaveAttribute("inert");
    await userEvent.click(screen.getByRole("button", { name: "선택 해제" }));
    expect(onClear).toHaveBeenCalled();
    rerender(<SelectionBar count={0} onClear={onClear} data-testid="bar"><button>삭제</button></SelectionBar>);
    expect(bar).toHaveAttribute("data-state", "closed");
    expect(bar).toHaveTextContent("3개 선택됨");
  });

  function Card({ undo = false }: { undo?: boolean }) {
    const [rows, setRows] = useState(TASKS);
    const [sel, setSel] = useState<ReadonlySet<RowId>>(new Set());
    const [done, setDone] = useState(false);
    return (
      <div className="data-table-card">
        <DataTable aria-label="할 일" columns={columns} rows={rows} getRowId={id} selected={sel} onSelectedChange={setSel} />
        <SelectionBar count={sel.size}>
          <button onClick={() => { setRows((r) => r.filter((t) => !sel.has(t.id))); setSel(new Set()); setDone(true); }}>삭제</button>
        </SelectionBar>
        {undo && done && <button ref={(el) => el?.focus()}>실행 취소</button>}
      </div>
    );
  }

  it("hands focus to the table's current row when an action inside clears the selection", async () => {
    render(<Card />);
    await userEvent.click(screen.getByRole("checkbox", { name: "디자인 검토 선택" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "알림 문구 수정 선택" }));
    await userEvent.click(screen.getByRole("button", { name: "삭제" }));
    await act(() => Promise.resolve());
    // "알림 문구 수정" was current and is gone: the roving stop, now the first row, takes focus.
    expect(document.activeElement).toBe(bodyRows()[0]);
    expect(bodyRows()[0]).toHaveTextContent("결제 오류 확인");
  });

  it("leaves focus alone when the app already moved it", async () => {
    render(<Card undo />);
    await userEvent.click(screen.getByRole("checkbox", { name: "디자인 검토 선택" }));
    await userEvent.click(screen.getByRole("button", { name: "삭제" }));
    await act(() => Promise.resolve());
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "실행 취소" }));
  });
});

describe("table rows bookkeeping", () => {
  const it_ = (id: string, leaving = false) => ({ id, row: id, leaving });
  it("merge keeps leavers after the row they followed", () => {
    const out = merge([it_("a"), it_("b"), it_("c"), it_("d")], [it_("c"), it_("a")]);
    expect(out.map((i) => `${i.id}${i.leaving ? "-" : ""}`)).toEqual(["c", "d-", "a", "b-"]);
    expect(merge([it_("x"), it_("a")], [it_("a")]).map((i) => i.id)).toEqual(["x", "a"]);
  });
  it("drop returns the same list when there is nothing to drop", () => {
    const list = [it_("a"), it_("b", true)];
    expect(drop(list, new Set(["a"]))).toBe(list); // "a" isn't leaving
    expect(drop(list, new Set())).toBe(list);
    expect(drop(list, new Set(["b"])).map((i) => i.id)).toEqual(["a"]);
  });
});
