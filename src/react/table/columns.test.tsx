// DataTable phase 1: manual (server) sorting, column visibility with its menu, and column resizing.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { DataTable, type Column, type ColumnSizes, type ColumnVisibility, type SortState } from "./DataTable.js";
import { DataTableColumnsMenu } from "./ColumnsMenu.js";
import { installPopoverShim } from "../popover/test-popover.js";

type Bill = { id: string; customer: string; amount: number; status: string };
const BILLS: Bill[] = [
  { id: "INV-3", customer: "한빛 스튜디오", amount: 42000, status: "대기" },
  { id: "INV-1", customer: "그린팜", amount: 9900, status: "결제 완료" },
  { id: "INV-2", customer: "카페 소금", amount: 128000, status: "환불" },
];
const columns: Column<Bill>[] = [
  { key: "id", header: "결제 번호", sticky: true, width: 120, resizable: true, minWidth: 96, maxWidth: 240 },
  { key: "customer", header: "고객", sortable: true, resizable: true },
  { key: "amount", header: "금액", sortable: true, align: "end", width: 128 },
  { key: "status", header: "상태", hideable: false },
];
const id = (b: Bill) => b.id;
const bodyText = () => screen.getAllByRole("row").slice(1).map((r) => r.firstElementChild!.textContent);
const headers = () => within(screen.getAllByRole("row")[0]).getAllByRole("columnheader").map((h) => h.textContent);
const root = (c: HTMLElement) => c.querySelector<HTMLElement>(".data-table")!;

/** jsdom has no layout: every table cell measures `w` px wide. */
function cellsAre(w: number) {
  return vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const width = this.classList.contains("data-table-cell") ? w : 0;
    return { x: 0, y: 0, top: 0, left: 0, right: width, bottom: 0, width, height: 0, toJSON() {} } as DOMRect;
  });
}
afterEach(() => vi.restoreAllMocks());

describe("DataTable manualSort", () => {
  it("keeps the rows in the order given, reports the header click and marks aria-sort", async () => {
    const onSortChange = vi.fn();
    render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} manualSort onSortChange={onSortChange} />);
    await userEvent.click(screen.getByRole("button", { name: "금액" }));
    expect(onSortChange).toHaveBeenLastCalledWith({ key: "amount", direction: "ascending" });
    expect(screen.getByRole("columnheader", { name: "금액" })).toHaveAttribute("aria-sort", "ascending");
    expect(bodyText()).toEqual(["INV-3", "INV-1", "INV-2"]);
  });

  it("controlled: the app sorts (a server page) and the table shows that order", async () => {
    function Paged() {
      const [sort, setSort] = useState<SortState | null>(null);
      // A "server": sorts all rows and returns the first page of two.
      const page = sort ? [...BILLS].sort((a, b) => (sort.direction === "ascending" ? 1 : -1) * (a.amount - b.amount)).slice(0, 2) : BILLS.slice(0, 2);
      return <DataTable aria-label="결제" columns={columns} rows={page} getRowId={id} manualSort sort={sort} onSortChange={setSort} />;
    }
    render(<Paged />);
    expect(bodyText()).toEqual(["INV-3", "INV-1"]);
    await userEvent.click(screen.getByRole("button", { name: "금액" }));
    expect(bodyText()).toEqual(["INV-1", "INV-3"]);
    await userEvent.click(screen.getByRole("button", { name: "금액" }));
    expect(bodyText()).toEqual(["INV-2", "INV-3"]); // the page after a descending sort: no re-sort of what came
  });

  it("without manualSort the table still sorts the rows itself", async () => {
    render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} defaultSort={{ key: "amount", direction: "ascending" }} />);
    expect(bodyText()).toEqual(["INV-1", "INV-3", "INV-2"]);
  });
});

describe("DataTable column visibility", () => {
  beforeAll(installPopoverShim);

  it("hides columns set to false, from the header, the rows, the tracks and the pins", () => {
    const { container, rerender } = render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} columnVisibility={{ customer: false }} />);
    expect(headers()).toEqual(["결제 번호", "금액", "상태"]);
    expect(screen.getAllByRole("row")[1].children).toHaveLength(3);
    expect(root(container).style.getPropertyValue("--data-table-cols")).toBe("var(--data-table-w0, 120px) 128px minmax(120px, 1fr)");
    rerender(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} columnVisibility={{ customer: true }} />);
    expect(headers()).toEqual(["결제 번호", "고객", "금액", "상태"]);
  });

  it("sorting by a hidden column still orders the rows", () => {
    render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} columnVisibility={{ amount: false }} sort={{ key: "amount", direction: "descending" }} />);
    expect(bodyText()).toEqual(["INV-2", "INV-3", "INV-1"]);
  });

  function Toolbar({ initial = {} as ColumnVisibility, onChange = (_: ColumnVisibility) => {} }) {
    const [vis, setVis] = useState<ColumnVisibility>(initial);
    const set = (v: ColumnVisibility) => (setVis(v), onChange(v));
    return (
      <>
        <DataTable.ColumnsMenu columns={columns} columnVisibility={vis} onColumnVisibilityChange={set} heading="표시할 열" />
        <DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} columnVisibility={vis} />
      </>
    );
  }

  it("DataTable.ColumnsMenu: a checkbox row per column; toggling hides and shows, and the menu stays open", async () => {
    const onChange = vi.fn();
    render(<Toolbar onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "열 표시" }));
    const menu = screen.getByRole("menu");
    expect(within(menu).getAllByRole("menuitemcheckbox").map((m) => [m.textContent, m.getAttribute("aria-checked")])).toEqual([
      ["결제 번호", "true"], ["고객", "true"], ["금액", "true"], ["상태", "true"],
    ]);
    expect(within(menu).getByText("표시할 열")).toBeInTheDocument();
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "고객" }));
    expect(onChange).toHaveBeenLastCalledWith({ customer: false });
    expect(headers()).toEqual(["결제 번호", "금액", "상태"]);
    expect(within(menu).getByRole("menuitemcheckbox", { name: "고객" })).toHaveAttribute("aria-checked", "false");
    await userEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "고객" }));
    expect(headers()).toEqual(["결제 번호", "고객", "금액", "상태"]);
  });

  it("a column with hideable: false and the last one showing can't be hidden", async () => {
    render(<Toolbar initial={{ id: false, customer: false, amount: false }} />);
    await userEvent.click(screen.getByRole("button", { name: "열 표시" }));
    expect(screen.getByRole("menuitemcheckbox", { name: "상태" })).toBeDisabled();
    await userEvent.click(screen.getByRole("menuitemcheckbox", { name: "금액" }));
    expect(screen.getByRole("menuitemcheckbox", { name: "결제 번호" })).not.toBeDisabled();
  });

  it("the menu takes a trigger, a label and the Menu props", async () => {
    render(<DataTableColumnsMenu columns={columns} columnVisibility={undefined} onColumnVisibilityChange={() => {}} label="열" align="start" />);
    expect(screen.getByRole("button", { name: "열" })).toBeInTheDocument();
    const { container } = render(<DataTableColumnsMenu columns={columns} columnVisibility={{}} onColumnVisibilityChange={() => {}} trigger={<button>보기 설정</button>} />);
    expect(within(container).getByRole("button", { name: "보기 설정" })).toHaveAttribute("aria-haspopup", "menu");
  });
});

describe("DataTable column resizing", () => {
  const sep = (name: string) => screen.getByRole("separator", { name: `${name} 열 너비` });

  it("renders a focusable separator on resizable headers only, with its limits and width", () => {
    const { container } = render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} />);
    expect(screen.getAllByRole("separator")).toHaveLength(2);
    const s = sep("결제 번호");
    expect(s).toHaveAttribute("aria-orientation", "vertical");
    expect(s).toHaveAttribute("aria-valuemin", "96");
    expect(s).toHaveAttribute("aria-valuemax", "240");
    expect(s).toHaveAttribute("aria-valuenow", "120");
    expect(s).toHaveAttribute("tabindex", "0");
    expect(sep("고객")).toHaveAttribute("aria-valuemin", "80");
    expect(sep("고객")).toHaveAttribute("aria-valuemax", "960");
    // A resizable column's track and the pins after it go through its variable, so nothing else changes by default.
    expect(root(container).style.getPropertyValue("--data-table-cols")).toBe("var(--data-table-w0, 120px) var(--data-table-w1, minmax(120px, 1fr)) 128px minmax(120px, 1fr)");
  });

  it("existing tables keep their template: no resizable column, no variables", () => {
    const plain = columns.map(({ resizable: _, ...c }) => c);
    const { container } = render(<DataTable aria-label="결제" columns={plain} rows={BILLS} getRowId={id} />);
    expect(root(container).style.getPropertyValue("--data-table-cols")).toBe("120px minmax(120px, 1fr) 128px minmax(120px, 1fr)");
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("keyboard: → widens by 8px (Shift 32px), ← narrows, Home/End go to the limits; the key coming up commits once", () => {
    cellsAre(120);
    const onColumnSizeChange = vi.fn();
    const { container } = render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} onColumnSizeChange={onColumnSizeChange} />);
    const s = sep("결제 번호"), r = root(container);
    fireEvent.keyDown(s, { key: "ArrowRight" });
    fireEvent.keyDown(s, { key: "ArrowRight" });
    expect(r.style.getPropertyValue("--data-table-w0")).toBe("136px");
    expect(s).toHaveAttribute("aria-valuenow", "136");
    expect(s).toHaveAttribute("aria-valuetext", "136px");
    expect(onColumnSizeChange).not.toHaveBeenCalled();
    fireEvent.keyUp(s, { key: "ArrowRight" });
    expect(onColumnSizeChange).toHaveBeenCalledTimes(1);
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ id: 136 }, "id");
    fireEvent.keyDown(s, { key: "ArrowLeft", shiftKey: true });
    fireEvent.keyUp(s, { key: "ArrowLeft" });
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ id: 104 }, "id");
    fireEvent.keyDown(s, { key: "Home" });
    fireEvent.keyUp(s, { key: "Home" });
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ id: 96 }, "id");
    fireEvent.keyDown(s, { key: "End" });
    fireEvent.blur(s); // focus leaving mid-press commits too
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ id: 240 }, "id");
    expect(r.style.getPropertyValue("--data-table-w0")).toBe("240px");
    expect(s).toHaveAttribute("aria-valuenow", "240");
    // The pinned column's width feeds the next pins' offsets through the same variable.
    expect(r.style.getPropertyValue("--data-table-cols")).toMatch(/^var\(--data-table-w0, 120px\) /);
  });

  it("right to left: ← widens and → narrows", () => {
    cellsAre(120);
    const onColumnSizeChange = vi.fn();
    render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} style={{ direction: "rtl" }} onColumnSizeChange={onColumnSizeChange} />);
    const s = sep("결제 번호");
    fireEvent.keyDown(s, { key: "ArrowLeft" });
    fireEvent.keyUp(s, { key: "ArrowLeft" });
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ id: 128 }, "id");
    fireEvent.keyDown(s, { key: "ArrowRight" });
    fireEvent.keyDown(s, { key: "ArrowRight" });
    fireEvent.keyUp(s, { key: "ArrowRight" });
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ id: 112 }, "id");
  });

  it("pointer: a drag writes only the variable (no render) and commits once on release; mirrored right to left", () => {
    cellsAre(160);
    const onColumnSizeChange = vi.fn();
    let renders = 0;
    const Cell = ({ b }: { b: Bill }) => (renders++, <>{b.customer}</>);
    const cols = columns.map((c) => (c.key === "customer" ? { ...c, cell: (b: Bill) => <Cell b={b} /> } : c));
    const { container, rerender } = render(<DataTable aria-label="결제" columns={cols} rows={BILLS} getRowId={id} onColumnSizeChange={onColumnSizeChange} />);
    const s = sep("고객"), r = root(container);
    const before = renders;
    fireEvent.pointerDown(s, { button: 0, clientX: 300, pointerId: 1 });
    expect(r).toHaveAttribute("data-resizing");
    fireEvent.pointerMove(s, { clientX: 340, pointerId: 1 });
    fireEvent.pointerMove(s, { clientX: 360, pointerId: 1 });
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("220px");
    expect(s).toHaveAttribute("aria-valuenow", "220");
    expect(renders).toBe(before);
    expect(onColumnSizeChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(s, { pointerId: 1 });
    expect(r).not.toHaveAttribute("data-resizing");
    expect(onColumnSizeChange).toHaveBeenCalledTimes(1);
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ customer: 220 }, "customer");
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("220px");
    // Right to left, moving left widens.
    rerender(<DataTable aria-label="결제" columns={cols} rows={BILLS} getRowId={id} onColumnSizeChange={onColumnSizeChange} style={{ direction: "rtl" }} />);
    fireEvent.pointerDown(s, { button: 0, clientX: 300, pointerId: 2 });
    fireEvent.pointerMove(s, { clientX: 250, pointerId: 2 });
    fireEvent.pointerUp(s, { pointerId: 2 });
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ customer: 210 }, "customer");
  });

  it("Escape during a drag puts the width back; a click without a move commits nothing", () => {
    cellsAre(160);
    const onColumnSizeChange = vi.fn();
    const { container } = render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} onColumnSizeChange={onColumnSizeChange} />);
    const s = sep("고객"), r = root(container);
    fireEvent.pointerDown(s, { button: 0, clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(s, { clientX: 400, pointerId: 1 });
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("260px");
    fireEvent.keyDown(s, { key: "Escape" });
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("");
    expect(r).not.toHaveAttribute("data-resizing");
    fireEvent.pointerUp(s, { pointerId: 1 });
    fireEvent.pointerDown(s, { button: 0, clientX: 300, pointerId: 3 });
    fireEvent.pointerUp(s, { pointerId: 3 });
    expect(onColumnSizeChange).not.toHaveBeenCalled();
  });

  it("controlled columnSizes: the table shows what the app keeps", () => {
    cellsAre(160);
    function App({ keep }: { keep: boolean }) {
      const [sizes, setSizes] = useState<ColumnSizes>({ customer: 200 });
      return <DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} columnSizes={sizes} onColumnSizeChange={(s) => keep && setSizes(s)} />;
    }
    const { container, rerender } = render(<App keep={false} />);
    const r = root(container), s = sep("고객");
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("200px");
    expect(s).toHaveAttribute("aria-valuenow", "200");
    fireEvent.pointerDown(s, { button: 0, clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(s, { clientX: 340, pointerId: 1 });
    act(() => void fireEvent.pointerUp(s, { pointerId: 1 }));
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("200px"); // refused: back to the app's width
    rerender(<App keep />);
    fireEvent.pointerDown(s, { button: 0, clientX: 300, pointerId: 2 });
    fireEvent.pointerMove(s, { clientX: 340, pointerId: 2 });
    act(() => void fireEvent.pointerUp(s, { pointerId: 2 }));
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("200px"); // jsdom measures 160 + 40
    expect(s).toHaveAttribute("aria-valuenow", "200");
  });

  it("controlled columnSizes without an entry: a refused drag, key or double-click gives the column its own track back", () => {
    cellsAre(160);
    const { container } = render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} columnSizes={{}} onColumnSizeChange={() => {}} />);
    const r = root(container), s = sep("고객");
    fireEvent.pointerDown(s, { button: 0, clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(s, { clientX: 340, pointerId: 1 });
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("200px");
    act(() => void fireEvent.pointerUp(s, { pointerId: 1 }));
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("");
    expect(s).toHaveAttribute("aria-valuenow", "160");
    fireEvent.keyDown(s, { key: "End" });
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("960px");
    act(() => void fireEvent.keyUp(s, { key: "End" }));
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("");
    expect(s).toHaveAttribute("aria-valuenow", "160");
    act(() => void fireEvent.doubleClick(s));
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("");
  });

  it("a render during a drag or a held key leaves the width being changed alone", () => {
    cellsAre(160);
    const { container, rerender } = render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} columnSizes={{ customer: 200 }} />);
    const r = root(container), s = sep("고객");
    fireEvent.pointerDown(s, { button: 0, clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(s, { clientX: 380, pointerId: 1 });
    rerender(<DataTable aria-label="결제" columns={columns} rows={[...BILLS]} getRowId={id} columnSizes={{ customer: 200 }} />);
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("240px"); // 160 + 80, the drag's
    act(() => void fireEvent.pointerUp(s, { pointerId: 1 }));
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("200px"); // refused
    fireEvent.keyDown(s, { key: "End" });
    rerender(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} columnSizes={{ customer: 200 }} />);
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("960px");
    act(() => void fireEvent.keyUp(s, { key: "End" }));
    expect(r.style.getPropertyValue("--data-table-w1")).toBe("200px");
  });

  it("defaultColumnSizes and sizes are clamped to the column's limits", () => {
    const { container } = render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} defaultColumnSizes={{ id: 900, customer: 40 }} />);
    expect(root(container).style.getPropertyValue("--data-table-w0")).toBe("240px");
    expect(root(container).style.getPropertyValue("--data-table-w1")).toBe("80px");
  });

  it("a double-click fits the column to its widest cell, within its limits", () => {
    cellsAre(150);
    const onColumnSizeChange = vi.fn();
    render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} onColumnSizeChange={onColumnSizeChange} />);
    fireEvent.doubleClick(sep("고객"));
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ customer: 150 }, "customer");
    fireEvent.doubleClick(sep("결제 번호"));
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ customer: 150, id: 150 }, "id");
  });

  it("the handle is named by `label` (or `resizeLabel`) and doesn't sort its column when clicked", async () => {
    const onSortChange = vi.fn();
    const cols: Column<Bill>[] = [{ key: "customer", header: <b>고객</b>, label: "고객명", sortable: true, resizable: true }];
    render(<DataTable aria-label="결제" columns={cols} rows={BILLS} getRowId={id} onSortChange={onSortChange} resizeLabel={(n) => `${n} 너비 조절`} />);
    const s = screen.getByRole("separator", { name: "고객명 너비 조절" });
    await userEvent.click(s);
    expect(onSortChange).not.toHaveBeenCalled();
  });

  it("cell navigation: Enter on a sortable header sorts, F2 enters its handle; arrows resize there and Escape goes back", async () => {
    cellsAre(120);
    const onSortChange = vi.fn(), onColumnSizeChange = vi.fn();
    render(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} keyboardNavigation="cell" onSortChange={onSortChange} onColumnSizeChange={onColumnSizeChange} />);
    const s = sep("고객");
    expect(s).toHaveAttribute("tabindex", "-1"); // one Tab stop: the grid's
    const head = s.parentElement!;
    act(() => head.focus());
    await userEvent.keyboard("{Enter}");
    expect(onSortChange).toHaveBeenLastCalledWith({ key: "customer", direction: "ascending" });
    expect(document.activeElement).toBe(head);
    await userEvent.keyboard("{F2}");
    expect(document.activeElement).toBe(s);
    await userEvent.keyboard("{ArrowRight}");
    expect(onColumnSizeChange).toHaveBeenLastCalledWith({ customer: 128 }, "customer");
    expect(document.activeElement).toBe(s); // the arrow resized; it didn't move to the next cell
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(head);
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(screen.getByRole("columnheader", { name: "금액" }));
    // A header that doesn't sort enters its handle with Enter as well.
    act(() => sep("결제 번호").parentElement!.focus());
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(sep("결제 번호"));
  });

  it("renders on the server with sizes given and none measured", () => {
    const html = renderToString(<DataTable aria-label="결제" columns={columns} rows={BILLS} getRowId={id} defaultColumnSizes={{ customer: 210 }} columnVisibility={{ status: false }} manualSort />);
    expect(html).toContain("--data-table-w1:210px");
    expect(html).toContain('aria-valuenow="210"');
    expect(html).not.toContain("상태");
  });
});
