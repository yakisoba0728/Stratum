import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { useState } from "react";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { Sortable, arrayMove, moveBetween, type SortableMove } from "./index.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));
afterEach(() => void delete document.documentElement.dataset.motion);

const said = (text: string) =>
  waitFor(() => expect([...document.querySelectorAll("[aria-live=assertive]")].map((el) => el.textContent)).toContain(text));
const item = (name: string) => screen.getByText(name).closest<HTMLElement>("[role=listitem]")!;
const order = () => screen.getAllByRole("listitem").map((el) => el.textContent);

function Tasks(props: { onReorder?: (from: number, to: number) => void; onValueChange?: (v: string[]) => void; orientation?: "vertical" | "horizontal" }) {
  return (
    <Sortable label="할 일" defaultValue={["a", "b", "c"]} {...props}>
      <Sortable.Item value="a">기획</Sortable.Item>
      <Sortable.Item value="b">디자인</Sortable.Item>
      <Sortable.Item value="c">개발</Sortable.Item>
    </Sortable>
  );
}

describe("Sortable", () => {
  it("is a named list of focusable list items described by the keyboard instructions", () => {
    render(<Tasks />);
    const list = screen.getByRole("list", { name: "할 일" });
    expect(list).toHaveAttribute("data-orientation", "vertical");
    expect(order()).toEqual(["기획", "디자인", "개발"]);
    expect(item("기획")).toHaveAttribute("tabindex", "0");
    expect(item("기획")).toHaveAccessibleDescription("Space나 Enter로 들고 화살표로 옮긴 뒤 Space로 놓습니다. Esc는 취소합니다.");
    // The instructions and the live region sit beside the list, which owns list items only.
    expect([...list.children].every((c) => c.getAttribute("role") === "listitem")).toBe(true);
  });

  it("keyboard: Space picks up, ↓ moves, Space drops; each step is announced and the order changes", async () => {
    const onReorder = vi.fn();
    const onValueChange = vi.fn();
    render(<Tasks onReorder={onReorder} onValueChange={onValueChange} />);
    act(() => item("기획").focus());
    await userEvent.keyboard(" ");
    expect(item("기획")).toHaveAttribute("data-dragging");
    expect(document.querySelector(".sortable-placeholder")).not.toBeNull();
    await said("기획 들어 올림. 3개 중 1번째.");
    await userEvent.keyboard("{ArrowDown}");
    await said("3개 중 2번째.");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await said("3개 중 3번째.");
    await userEvent.keyboard(" ");
    expect(onReorder).toHaveBeenCalledWith(0, 2);
    expect(onValueChange).toHaveBeenCalledWith(["b", "c", "a"]);
    expect(order()).toEqual(["디자인", "개발", "기획"]);
    expect(item("기획")).not.toHaveAttribute("data-dragging");
    expect(item("기획")).toHaveFocus();
    expect(document.querySelector(".sortable-placeholder")).toBeNull();
    await said("기획: 1번째에서 3번째로 옮김.");
  });

  it("Escape (or Tab away) puts it back, announced; Home/End jump", async () => {
    const onReorder = vi.fn();
    render(<Tasks onReorder={onReorder} />);
    act(() => item("개발").focus());
    await userEvent.keyboard("{Enter}{Home}");
    await said("3개 중 1번째.");
    await userEvent.keyboard("{Escape}");
    expect(onReorder).not.toHaveBeenCalled();
    expect(order()).toEqual(["기획", "디자인", "개발"]);
    await said("옮기기 취소함. 개발은(는) 3번째 그대로.");
    expect(item("개발")).toHaveFocus();
    await userEvent.keyboard("{Enter}{Home}");
    await userEvent.tab();
    expect(onReorder).not.toHaveBeenCalled();
    expect(item("개발")).not.toHaveAttribute("data-dragging");
  });

  it("horizontal: ←/→ move (mirrored right to left), ↑/↓ do nothing", async () => {
    const onReorder = vi.fn();
    render(<div dir="rtl" style={{ direction: "rtl" }}><Tasks orientation="horizontal" onReorder={onReorder} /></div>);
    act(() => item("기획").focus());
    await userEvent.keyboard(" {ArrowDown}{ArrowLeft} ");
    expect(onReorder).toHaveBeenCalledWith(0, 1);
  });

  it("a grip: the item is dragged by it only, it is the Tab stop and is named after the item", async () => {
    const onReorder = vi.fn();
    render(
      <Sortable label="단계" onReorder={onReorder}>
        <Sortable.Item value="a"><Sortable.Handle />접수 <button type="button">편집</button></Sortable.Item>
        <Sortable.Item value="b"><Sortable.Handle />검토</Sortable.Item>
      </Sortable>,
    );
    expect(item("검토")).not.toHaveAttribute("tabindex");
    const grip = screen.getByRole("button", { name: "접수 편집 옮기기" });
    expect(grip).toHaveAccessibleDescription(/Space나 Enter로 들고/);
    // A key on the item's own button is not a pick-up.
    act(() => screen.getByRole("button", { name: "편집" }).focus());
    await userEvent.keyboard(" ");
    expect(item("검토")).not.toHaveAttribute("data-dragging");
    act(() => grip.focus());
    await userEvent.keyboard(" {ArrowDown} ");
    expect(onReorder).toHaveBeenCalledWith(0, 1);
    expect(grip).toHaveFocus();
  });

  it("a disabled item (or list) can't be picked up but keeps its place", async () => {
    const onReorder = vi.fn();
    const { rerender } = render(
      <Sortable label="목록" onReorder={onReorder}>
        <Sortable.Item value="a">하나</Sortable.Item>
        <Sortable.Item value="b" disabled>둘</Sortable.Item>
      </Sortable>,
    );
    expect(item("둘")).toHaveAttribute("aria-disabled", "true");
    expect(item("둘")).not.toHaveAttribute("tabindex");
    act(() => item("둘").focus());
    await userEvent.keyboard(" ");
    expect(item("둘")).not.toHaveAttribute("data-dragging");
    rerender(
      <Sortable label="목록" onReorder={onReorder} disabled>
        <Sortable.Item value="a">하나</Sortable.Item>
        <Sortable.Item value="b">둘</Sortable.Item>
      </Sortable>,
    );
    expect(screen.getByRole("list")).toHaveAttribute("aria-disabled", "true");
    act(() => item("하나").focus());
    await userEvent.keyboard(" ");
    expect(item("하나")).not.toHaveAttribute("data-dragging");
    expect(onReorder).not.toHaveBeenCalled();
  });

  it("a group trades items between lists: → moves a row into the next list; onMove reports both ends", async () => {
    function Board() {
      const [lists, setLists] = useState<Record<string, string[]>>({ todo: ["기획", "디자인"], done: ["배포"] });
      const [last, setLast] = useState<SortableMove | null>(null);
      return (
        <Sortable.Group onMove={(m) => { setLast(m); setLists((l) => moveBetween(l, m)); }}>
          {Object.entries(lists).map(([key, items]) => (
            <Sortable key={key} listId={key} label={key === "todo" ? "할 일" : "완료"}>
              {items.map((t) => <Sortable.Item key={t} value={t}>{t}</Sortable.Item>)}
            </Sortable>
          ))}
          <output>{last ? `${last.value}:${last.from.list}${last.from.index}>${last.to.list}${last.to.index}` : ""}</output>
        </Sortable.Group>
      );
    }
    render(<Board />);
    act(() => item("디자인").focus());
    await userEvent.keyboard(" {ArrowRight}");
    // Into the other list at the same position (clamped to its end).
    await said("완료, 2개 중 2번째.");
    await userEvent.keyboard("{ArrowUp}");
    await said("완료, 2개 중 1번째.");
    await userEvent.keyboard("{ArrowDown} ");
    expect(document.querySelector("output")).toHaveTextContent("디자인:todo1>done1");
    const [todo, done] = screen.getAllByRole("list");
    expect(todo!.textContent).toBe("기획");
    expect(done!.textContent).toBe("배포디자인");
    await waitFor(() => expect(item("디자인")).toHaveFocus());
  });

  it("pointer: a press past a few pixels picks the item up, the others step aside, and the drop reorders", async () => {
    const onReorder = vi.fn();
    render(<Tasks onReorder={onReorder} />);
    const list = screen.getByRole("list");
    const rects: Record<string, [number, number]> = { 기획: [0, 40], 디자인: [48, 40], 개발: [96, 40] };
    const orig = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
      const name = this.getAttribute("role") === "listitem" ? this.textContent! : null;
      const [y, h] = name && rects[name] ? rects[name] : this === list ? [0, 136] : [0, 0];
      return { x: 0, y, top: y, left: 0, right: 200, bottom: y + h, width: 200, height: h, toJSON() {} } as DOMRect;
    };
    try {
      const a = item("기획");
      fireEvent.pointerDown(a, { button: 0, pointerId: 1, pointerType: "mouse", clientX: 20, clientY: 20 });
      fireEvent.pointerMove(window, { pointerId: 1, clientX: 20, clientY: 22 });
      expect(a).not.toHaveAttribute("data-dragging");
      fireEvent.pointerMove(window, { pointerId: 1, clientX: 20, clientY: 30 });
      expect(a).toHaveAttribute("data-dragging");
      expect(a.style.position).toBe("fixed");
      fireEvent.pointerMove(window, { pointerId: 1, clientX: 20, clientY: 75 });
      // 디자인 steps up into the slot it left.
      expect(item("디자인").style.translate).toBe("0px -48px");
      expect(item("개발").style.translate).toBe("");
      fireEvent.pointerUp(window, { pointerId: 1, clientX: 20, clientY: 75 });
      expect(onReorder).toHaveBeenCalledWith(0, 1);
      expect(order()).toEqual(["디자인", "기획", "개발"]);
      expect(a.style.position).toBe("");
      expect(item("디자인").style.translate).toBe("");
    } finally {
      Element.prototype.getBoundingClientRect = orig;
    }
  });

  it("arrayMove and moveBetween", () => {
    expect(arrayMove(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(arrayMove(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    const lists = { x: ["a", "b"], y: ["c"] };
    const out = moveBetween(lists, { from: { list: "x", index: 0 }, to: { list: "y", index: 1 } });
    expect(out).toEqual({ x: ["b"], y: ["c", "a"] });
    expect(lists.x).toEqual(["a", "b"]);
  });

  it("passes className and native props, forwards ref; English; renders on the server", async () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <LocaleProvider locale="en">
        <Sortable ref={ref} aria-label="Steps" className="mine" data-x="1" onReorder={() => {}}>
          <Sortable.Item value="a" className="it">One</Sortable.Item>
          <Sortable.Item value="b">Two</Sortable.Item>
        </Sortable>
      </LocaleProvider>,
    );
    const list = screen.getByRole("list", { name: "Steps" });
    expect(ref.current).toBe(list);
    expect(list).toHaveClass("sortable", "mine");
    expect(list).toHaveAttribute("data-x", "1");
    expect(item("One")).toHaveClass("sortable-item", "it");
    act(() => item("One").focus());
    await userEvent.keyboard(" ");
    await said("Picked up One. Position 1 of 2.");
    await userEvent.keyboard("{Escape}");
    expect(renderToString(<Tasks />)).toContain('role="listitem"');
  });
});
